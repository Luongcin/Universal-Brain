#!/usr/bin/env python3
"""Guarded LoRA fine-tuning for an approved Universal Brain instruction corpus.

The adapter is not a standalone model. Training is response-only: system/user
prompt tokens are masked from the loss. Validation split is grouped by source
record so paraphrases of one knowledge item cannot leak across splits.
"""
from __future__ import annotations

import argparse
import hashlib
import inspect
import json
from pathlib import Path
from typing import Any


def split_record_ids(rows: list[dict[str, Any]]) -> tuple[list[int], list[int]]:
    ids = sorted({str(row.get("metadata", {}).get("record_id", "")) for row in rows})
    if len(ids) < 5:
        return list(range(len(rows))), []
    validation_ids = {
        record_id for record_id in ids
        if int(hashlib.sha256(record_id.encode("utf-8")).hexdigest()[:8], 16) % 10 == 0
    }
    if not validation_ids:
        validation_ids = {ids[-1]}
    if len(validation_ids) == len(ids):
        validation_ids = {ids[-1]}
    train = [i for i, row in enumerate(rows) if str(row.get("metadata", {}).get("record_id", "")) not in validation_ids]
    valid = [i for i, row in enumerate(rows) if str(row.get("metadata", {}).get("record_id", "")) in validation_ids]
    return train, valid


def common_prefix_length(left: list[int], right: list[int]) -> int:
    """Return the token prefix shared by separately tokenized prompt/full text."""
    count = 0
    for a, b in zip(left, right):
        if a != b:
            break
        count += 1
    return count


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-model", required=True, help="Local path or approved model ID")
    parser.add_argument("--dataset", required=True, type=Path, help="Prepared JSONL from distill_dataset.py")
    parser.add_argument("--output", required=True, type=Path, help="Adapter output directory")
    parser.add_argument("--epochs", type=float, default=1.0)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--gradient-accumulation", type=int, default=8)
    parser.add_argument("--learning-rate", type=float, default=2e-4)
    parser.add_argument("--max-length", type=int, default=1024)
    parser.add_argument("--local-files-only", action="store_true")
    args = parser.parse_args()

    if not args.dataset.is_file() or args.dataset.stat().st_size == 0:
        parser.error("Dataset is missing or empty; no model training is possible.")
    if args.epochs <= 0 or args.batch_size <= 0 or args.gradient_accumulation <= 0:
        parser.error("Training counts must be positive.")
    if args.max_length < 128:
        parser.error("--max-length must be at least 128.")

    try:
        import torch
        from datasets import Dataset
        from peft import LoraConfig, TaskType, get_peft_model
        from transformers import (
            AutoModelForCausalLM,
            AutoTokenizer,
            Trainer,
            TrainingArguments,
        )
    except ImportError as exc:
        raise SystemExit(
            "Missing optional training dependencies. Install training/requirements.txt first."
        ) from exc

    rows = []
    with args.dataset.open(encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise SystemExit(f"Invalid JSON at line {line_number}: {exc.msg}.") from exc
            messages = row.get("messages") if isinstance(row, dict) else None
            metadata = row.get("metadata") if isinstance(row, dict) else None
            valid_messages = (
                isinstance(messages, list)
                and len(messages) >= 3
                and all(isinstance(message, dict) for message in messages)
                and messages[-1].get("role") == "assistant"
                and bool(str(messages[-1].get("content", "")).strip())
            )
            if not valid_messages or not isinstance(metadata, dict) or not str(metadata.get("record_id", "")).strip():
                raise SystemExit(f"Invalid training example at line {line_number}.")
            rows.append(row)
    if not rows:
        raise SystemExit("Dataset contains no usable examples.")

    tokenizer = AutoTokenizer.from_pretrained(
        args.base_model, use_fast=True, local_files_only=args.local_files_only
    )
    if tokenizer.pad_token is None:
        if tokenizer.eos_token is None:
            raise SystemExit("Tokenizer has neither a pad token nor an EOS token.")
        tokenizer.pad_token = tokenizer.eos_token

    def encode(row):
        messages = row["messages"]
        assistant = messages[-1]
        prompt_messages = messages[:-1]
        if tokenizer.chat_template:
            prompt_ids = tokenizer.apply_chat_template(
                prompt_messages, tokenize=True, add_generation_prompt=True
            )
            full_ids = tokenizer.apply_chat_template(
                messages, tokenize=True, add_generation_prompt=False
            )
        else:
            prompt = "\\n".join(
                str(m.get("role", "user")).upper() + ": " + str(m.get("content", ""))
                for m in prompt_messages
            ) + "\\nASSISTANT: "
            full = prompt + str(assistant["content"]) + (tokenizer.eos_token or "")
            prompt_ids = tokenizer(prompt, add_special_tokens=False)["input_ids"]
            full_ids = tokenizer(full, add_special_tokens=False)["input_ids"]
        full_ids = list(full_ids[:args.max_length])
        prefix_len = min(common_prefix_length(list(prompt_ids), full_ids), len(full_ids))
        labels = list(full_ids)
        labels[:prefix_len] = [-100] * prefix_len
        if not any(token != -100 for token in labels):
            raise ValueError("Assistant response was truncated or tokenized away; increase --max-length.")
        return {
            "input_ids": full_ids,
            "attention_mask": [1] * len(full_ids),
            "labels": labels,
        }

    encoded = [encode(row) for row in rows]
    train_idx, eval_idx = split_record_ids(rows)
    train_data = Dataset.from_list([encoded[i] for i in train_idx])
    eval_data = Dataset.from_list([encoded[i] for i in eval_idx]) if eval_idx else None

    def collate(features):
        max_len = max(len(item["input_ids"]) for item in features)
        pad_id = tokenizer.pad_token_id
        return {
            "input_ids": torch.tensor(
                [item["input_ids"] + [pad_id] * (max_len - len(item["input_ids"])) for item in features],
                dtype=torch.long,
            ),
            "attention_mask": torch.tensor(
                [item["attention_mask"] + [0] * (max_len - len(item["attention_mask"])) for item in features],
                dtype=torch.long,
            ),
            "labels": torch.tensor(
                [item["labels"] + [-100] * (max_len - len(item["labels"])) for item in features],
                dtype=torch.long,
            ),
        }

    model = AutoModelForCausalLM.from_pretrained(
        args.base_model,
        torch_dtype="auto",
        local_files_only=args.local_files_only,
    )
    lora = LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        r=8,
        lora_alpha=16,
        lora_dropout=0.05,
        target_modules="all-linear",
    )
    model = get_peft_model(model, lora)
    model.print_trainable_parameters()

    training_parameters = inspect.signature(TrainingArguments).parameters
    evaluation_key = "eval_strategy" if "eval_strategy" in training_parameters else "evaluation_strategy"
    training_options = {
        "output_dir": str(args.output / "checkpoints"),
        "num_train_epochs": args.epochs,
        "per_device_train_batch_size": args.batch_size,
        "gradient_accumulation_steps": args.gradient_accumulation,
        "learning_rate": args.learning_rate,
        "logging_steps": 10,
        "save_strategy": "epoch",
        "report_to": [],
        "remove_unused_columns": False,
        "fp16": torch.cuda.is_available() and not torch.cuda.is_bf16_supported(),
        "bf16": torch.cuda.is_available() and torch.cuda.is_bf16_supported(),
    }
    training_options[evaluation_key] = "epoch" if eval_data is not None else "no"
    trainer = Trainer(
        model=model,
        args=TrainingArguments(**training_options),
        train_dataset=train_data,
        eval_dataset=eval_data,
        data_collator=collate,
    )
    trainer.train()
    args.output.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(args.output / "adapter")
    tokenizer.save_pretrained(args.output / "tokenizer")
    (args.output / "training-manifest.json").write_text(
        json.dumps({
            "base_model": args.base_model,
            "adapter_type": "LoRA",
            "trained_from_scratch": False,
            "examples_total": len(rows),
            "training_examples": len(train_idx),
            "validation_examples": len(eval_idx),
            "validation_grouped_by_record_id": True,
            "assistant_response_only_loss": True,
            "prompt_masking": "longest-common-token-prefix",
            "epochs": args.epochs,
            "note": "Adapter weights only; base model and its license are still required.",
        }, ensure_ascii=False, indent=2) + "\\n",
        encoding="utf-8",
    )
    print("LoRA adapter saved. This is not an independently trained foundation model.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

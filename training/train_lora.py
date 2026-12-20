#!/usr/bin/env python3
"""Optional LoRA fine-tuning scaffold for an existing, licensed causal LM.

This does not train a foundation model from scratch. It saves an adapter that
must be used with the same base model and its license / model card.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-model", required=True, help="Local path or approved model ID")
    parser.add_argument("--dataset", required=True, type=Path, help="Prepared JSONL from prepare_dataset.py")
    parser.add_argument("--output", required=True, type=Path, help="Adapter output directory")
    parser.add_argument("--epochs", type=float, default=1.0)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--gradient-accumulation", type=int, default=8)
    parser.add_argument("--learning-rate", type=float, default=2e-4)
    parser.add_argument("--max-length", type=int, default=1024)
    parser.add_argument("--local-files-only", action="store_true")
    args = parser.parse_args()

    if not args.dataset.is_file():
        parser.error("Dataset file does not exist.")
    if args.dataset.stat().st_size == 0:
        parser.error("Dataset is empty. No model training is possible without approved examples.")
    if args.epochs <= 0 or args.batch_size <= 0 or args.gradient_accumulation <= 0:
        parser.error("Training counts must be positive.")
    if args.max_length < 128:
        parser.error("--max-length must be at least 128.")

    try:
        import torch
        from datasets import load_dataset
        from peft import LoraConfig, TaskType, get_peft_model
        from transformers import (
            AutoModelForCausalLM,
            AutoTokenizer,
            DataCollatorForLanguageModeling,
            Trainer,
            TrainingArguments,
        )
    except ImportError as exc:
        raise SystemExit(
            "Missing optional training dependencies. Install training/requirements.txt first."
        ) from exc

    dataset = load_dataset("json", data_files=str(args.dataset), split="train")
    if len(dataset) == 0:
        raise SystemExit("Prepared dataset has zero eligible examples; stop without training.")

    tokenizer = AutoTokenizer.from_pretrained(
        args.base_model, use_fast=True, local_files_only=args.local_files_only
    )
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    def format_record(row):
        messages = row.get("messages", [])
        if hasattr(tokenizer, "apply_chat_template") and tokenizer.chat_template:
            text = tokenizer.apply_chat_template(
                messages, tokenize=False, add_generation_prompt=False
            )
        else:
            text = "\n".join(
                str(message.get("role", "user")).upper() + ": " + str(message.get("content", ""))
                for message in messages
            )
        encoded = tokenizer(
            text, truncation=True, max_length=args.max_length, padding=False
        )
        encoded["labels"] = list(encoded["input_ids"])
        return encoded

    tokenized = dataset.map(format_record, remove_columns=dataset.column_names)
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

    training_args = TrainingArguments(
        output_dir=str(args.output / "checkpoints"),
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        gradient_accumulation_steps=args.gradient_accumulation,
        learning_rate=args.learning_rate,
        logging_steps=10,
        save_strategy="epoch",
        report_to=[],
        remove_unused_columns=False,
    )
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=tokenized,
        data_collator=DataCollatorForLanguageModeling(tokenizer, mlm=False),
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
            "examples": len(dataset),
            "epochs": args.epochs,
            "note": "Adapter weights only; base model and its license are still required.",
        }, indent=2) + "\n",
        encoding="utf-8",
    )
    print("LoRA adapter saved. This is not an independently trained foundation model.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

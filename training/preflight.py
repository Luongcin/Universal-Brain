#!/usr/bin/env python3
"""Audit whether Universal Brain has enough approved data and hardware to train."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from distill_dataset import build
from prepare_dataset import load_records


def accelerator_status() -> dict[str, Any]:
    try:
        import torch
    except ImportError:
        return {"torch_installed": False, "cuda": False, "mps": False, "device": "unavailable"}
    cuda = bool(torch.cuda.is_available())
    mps = bool(hasattr(torch.backends, "mps") and torch.backends.mps.is_available())
    device = "cuda" if cuda else "mps" if mps else "cpu"
    name = None
    if cuda:
        try:
            name = torch.cuda.get_device_name(0)
        except Exception:
            name = "CUDA device detected"
    return {"torch_installed": True, "cuda": cuda, "mps": mps, "device": device, "device_name": name}


def audit(input_path: Path, base_model: str | None) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    records = load_records(input_path)
    examples, manifest = build(records)
    model_path = Path(base_model).expanduser() if base_model else None
    model_local = bool(model_path and model_path.is_dir())
    accelerator = accelerator_status()
    blockers = []
    if not examples:
        blockers.append("no-approved-training-examples")
    if not base_model:
        blockers.append("base-model-not-selected")
    elif not model_local:
        blockers.append("base-model-not-present-locally-license-and-download-not-verified")
    if accelerator["device"] == "cpu":
        blockers.append("no-supported-gpu-or-apple-mps-accelerator-detected")
    report = {
        "input_records": len(records),
        "approved_records": manifest["approved_records"],
        "training_examples": len(examples),
        "rejected_records": manifest["rejected_records"],
        "rejection_reasons": manifest["rejected"],
        "base_model": base_model,
        "base_model_local": model_local,
        "accelerator": accelerator,
        "ready_to_train": not blockers,
        "blockers": blockers,
        "adapter_is_not_standalone_model": True,
        "warning": "A successful preflight does not prove data truth, model quality, or license compatibility; review these separately.",
    }
    return examples, report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Universal Brain JSON backup")
    parser.add_argument("--output", required=True, type=Path, help="Output instruction JSONL")
    parser.add_argument("--base-model", help="Local directory of an already approved base model")
    parser.add_argument("--report", type=Path, help="Optional report JSON path")
    args = parser.parse_args()

    if not args.input.is_file():
        parser.error(f"Input backup does not exist: {args.input}")
    examples, report = audit(args.input, args.base_model)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as stream:
        for example in examples:
            stream.write(json.dumps(example, ensure_ascii=False) + "\n")
    report_path = args.report or args.output.with_suffix(".preflight.json")
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "ready_to_train": report["ready_to_train"],
        "approved_records": report["approved_records"],
        "training_examples": report["training_examples"],
        "device": report["accelerator"]["device"],
        "blockers": report["blockers"],
        "dataset": str(args.output),
        "report": str(report_path),
    }, ensure_ascii=False))
    return 0 if report["ready_to_train"] else 2


if __name__ == "__main__":
    raise SystemExit(main())

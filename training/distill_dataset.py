#!/usr/bin/env python3
"""Create a conservative, teacher-free instruction corpus from approved UB knowledge.

This script does not call an LLM and does not invent facts. It reformats only
human-approved knowledge fields into several task styles. Every example retains
record and source provenance. Unverified seed material is rejected.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from prepare_dataset import eligibility, load_records

SYSTEM = (
    "Bạn là mô hình được huấn luyện trên tri thức đã qua rà soát. "
    "Chỉ sử dụng thông tin trong ngữ cảnh được cung cấp; phân biệt dữ kiện "
    "với suy luận; nêu giới hạn khi có; không bịa nguồn hoặc chi tiết."
)


def clean(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def make_example(record: dict[str, Any], question: str, answer: str, task: str) -> dict[str, Any]:
    refs = [
        {"title": clean(ref.get("title")), "url": clean(ref.get("url"))}
        for ref in record.get("sourceRefs", [])
        if isinstance(ref, dict)
    ]
    return {
        "messages": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": question},
            {"role": "assistant", "content": answer},
        ],
        "metadata": {
            "record_id": clean(record.get("id")),
            "domain": clean(record.get("domain")),
            "task": task,
            "source_refs": refs,
            "human_reviewer": clean(record.get("humanVerification", {}).get("reviewer")),
            "reviewed_at": record.get("humanVerification", {}).get("reviewedAt"),
        },
    }


def examples_for(record: dict[str, Any]) -> list[dict[str, Any]]:
    title = clean(record.get("title"))
    content = clean(record.get("content"))
    limitations = clean(record.get("limitations"))
    scope = clean(record.get("scope"))
    rows = [
        make_example(record, f"Giải thích khái niệm: {title}", content, "explain"),
        make_example(record, f"Tóm tắt kiến thức về {title}, giữ nguyên các giới hạn quan trọng.", content, "summarize"),
    ]
    if scope or limitations:
        answer = "\n".join(part for part in [
            "Phạm vi áp dụng: " + scope if scope else "",
            "Giới hạn: " + limitations if limitations else "",
        ] if part)
        rows.append(make_example(record, f"Kiến thức “{title}” áp dụng trong phạm vi nào và có giới hạn gì?", answer, "scope-and-limitations"))
    for item in record.get("examples", []) if isinstance(record.get("examples"), list) else []:
        example = clean(item)
        if example:
            rows.append(make_example(record, f"Nêu một ví dụ minh họa cho “{title}”.", example, "example"))
    for item in record.get("learningQuestions", []) if isinstance(record.get("learningQuestions"), list) else []:
        if not isinstance(item, dict):
            continue
        q, a = clean(item.get("question")), clean(item.get("expectedAnswer"))
        if q and a:
            rows.append(make_example(record, q, a, "review-question"))
    return rows


def build(records: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    output: list[dict[str, Any]] = []
    rejected: list[dict[str, Any]] = []
    seen: set[str] = set()
    accepted_records = 0
    duplicate_count = 0
    for index, record in enumerate(records):
        ok, reasons = eligibility(record)
        if not ok:
            rejected.append({"index": index, "id": record.get("id"), "reasons": reasons})
            continue
        accepted_records += 1
        for example in examples_for(record):
            canonical = json.dumps(example["messages"], ensure_ascii=False, sort_keys=True)
            digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
            if digest in seen:
                duplicate_count += 1
                continue
            seen.add(digest)
            example["metadata"]["example_id"] = digest[:20]
            output.append(example)
    manifest = {
        "format": "universal-brain-distilled-instructions-v1",
        "input_records": len(records),
        "approved_records": accepted_records,
        "examples": len(output),
        "duplicates_removed": duplicate_count,
        "rejected_records": len(rejected),
        "rejected": rejected,
        "generation": "deterministic-template-only; no external teacher/API used",
        "warning": (
            "Examples are reformatted from approved records, not independently fact-checked. "
            "Human approval is a provenance gate, not a guarantee of truth. "
            "Do not train on unverified seed records."
        ),
    }
    return output, manifest


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--manifest", type=Path)
    args = parser.parse_args()
    examples, manifest = build(load_records(args.input))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as stream:
        for item in examples:
            stream.write(json.dumps(item, ensure_ascii=False) + "\n")
    manifest_path = args.manifest or args.output.with_suffix(".manifest.json")
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "input_records": manifest["input_records"],
        "approved_records": manifest["approved_records"],
        "examples": manifest["examples"],
        "rejected_records": manifest["rejected_records"],
        "dataset": str(args.output),
        "manifest": str(manifest_path),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

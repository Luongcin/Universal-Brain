#!/usr/bin/env python3
"""Build a conservative JSONL instruction dataset from explicitly approved knowledge.

Only records with source-level human verification are eligible. Merely having a
URL, an imported seed entry, or confidence='verified' is not sufficient.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def load_records(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    records = data if isinstance(data, list) else data.get("records", [])
    if not isinstance(records, list):
        raise ValueError("Input must be a JSON array or an object containing records[].")
    return [row for row in records if isinstance(row, dict)]


def eligibility(record: dict[str, Any]) -> tuple[bool, list[str]]:
    reasons: list[str] = []
    if record.get("type") != "knowledge":
        reasons.append("not-knowledge")
    if record.get("confidence") != "verified":
        reasons.append("confidence-not-verified")
    if record.get("verificationState") != "verified":
        reasons.append("verification-state-not-verified")

    approval = record.get("humanVerification")
    if not isinstance(approval, dict):
        reasons.append("missing-human-verification")
    else:
        if approval.get("decision") != "approve":
            reasons.append("human-review-not-approved")
        if not str(approval.get("reviewer", "")).strip():
            reasons.append("missing-reviewer")
        if not approval.get("reviewedAt"):
            reasons.append("missing-review-date")
        if not str(approval.get("scope", "")).strip():
            reasons.append("missing-review-scope")

    refs = record.get("sourceRefs")
    valid_refs = []
    if not isinstance(refs, list) or not refs:
        reasons.append("missing-source-references")
    else:
        all_refs_verified = True
        for source in refs:
            if not isinstance(source, dict):
                all_refs_verified = False
                continue
            url = str(source.get("url", "")).strip()
            title = str(source.get("title", "")).strip()
            is_https = url.startswith("https://") and len(url) > 8
            if (is_https and title and source.get("reviewStatus") == "content-verified"
                    and source.get("verifiedAt")):
                valid_refs.append({"title": title, "url": url})
            else:
                all_refs_verified = False
        if not valid_refs or not all_refs_verified:
            reasons.append("no-content-verified-https-source")
            valid_refs = []

    if not str(record.get("title", "")).strip():
        reasons.append("missing-title")
    if not str(record.get("content", "")).strip():
        reasons.append("missing-content")
    return not reasons, reasons


def make_example(record: dict[str, Any]) -> dict[str, Any]:
    refs = [
        {"title": str(item.get("title", "")).strip(), "url": str(item.get("url", "")).strip()}
        for item in record.get("sourceRefs", [])
        if isinstance(item, dict)
        and str(item.get("url", "")).startswith("https://")
        and str(item.get("title", "")).strip()
        and item.get("reviewStatus") == "content-verified"
        and item.get("verifiedAt")
    ]
    limitations = str(record.get("limitations", "")).strip()
    answer = str(record["content"]).strip()
    if limitations:
        answer += "\n\nGiới hạn: " + limitations
    return {
        "messages": [
            {
                "role": "system",
                "content": (
                    "Trả lời dựa trên tri thức đã được người rà soát và đối chiếu nguồn. "
                    "Phân biệt dữ kiện với suy luận; nêu giới hạn khi có. Không bịa nguồn."
                ),
            },
            {
                "role": "user",
                "content": "Giải thích khái niệm: " + str(record["title"]).strip(),
            },
            {"role": "assistant", "content": answer},
        ],
        "metadata": {
            "record_id": str(record.get("id", "")),
            "domain": str(record.get("domain", "")),
            "source_refs": refs,
            "human_reviewer": str(record["humanVerification"]["reviewer"]).strip(),
            "reviewed_at": record["humanVerification"]["reviewedAt"],
        },
    }


def build_dataset(records: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    examples: list[dict[str, Any]] = []
    rejected: list[dict[str, Any]] = []
    for index, record in enumerate(records):
        ok, reasons = eligibility(record)
        if ok:
            examples.append(make_example(record))
        else:
            rejected.append({"index": index, "id": record.get("id"), "reasons": reasons})
    manifest = {
        "format": "universal-brain-instruction-jsonl-v1",
        "input_records": len(records),
        "eligible_records": len(examples),
        "rejected_records": len(rejected),
        "rejected": rejected,
        "warning": (
            "Dataset eligibility is metadata-based. Human approval and source review "
            "still require genuine editorial scrutiny; this script does not verify truth."
        ),
    }
    return examples, manifest


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Universal Brain JSON backup")
    parser.add_argument("--output", required=True, type=Path, help="Output JSONL dataset")
    parser.add_argument("--manifest", type=Path, help="Optional manifest JSON path")
    args = parser.parse_args()

    records = load_records(args.input)
    examples, manifest = build_dataset(records)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as stream:
        for example in examples:
            stream.write(json.dumps(example, ensure_ascii=False) + "\n")
    manifest_path = args.manifest or args.output.with_suffix(".manifest.json")
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "input_records": manifest["input_records"],
        "eligible_records": manifest["eligible_records"],
        "rejected_records": manifest["rejected_records"],
        "dataset": str(args.output),
        "manifest": str(manifest_path),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

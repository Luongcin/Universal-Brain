"""Regression tests for the guarded Universal Brain training pipeline."""
from __future__ import annotations

import unittest

from prepare_dataset import build_dataset, eligibility
from distill_dataset import build
from train_lora import split_record_ids


def approved_record(record_id: str = "verified-1") -> dict:
    return {
        "id": record_id,
        "type": "knowledge",
        "title": "Evidence-based learning",
        "content": "A reviewed explanation with explicit scope.",
        "confidence": "verified",
        "verificationState": "verified",
        "humanVerification": {
            "decision": "approve",
            "reviewer": "Independent reviewer",
            "reviewedAt": "2026-12-20T10:00:00Z",
            "scope": "Definition and stated limitations",
        },
        "sourceRefs": [{
            "title": "Primary technical reference",
            "url": "https://example.org/primary-reference",
            "reviewStatus": "content-verified",
            "verifiedAt": "2026-12-20T10:00:00Z",
        }],
        "scope": "Applies to the stated example.",
        "limitations": "Does not establish unrelated claims.",
        "examples": ["A concrete reviewed example."],
        "learningQuestions": [{
            "question": "What is the scope?",
            "expectedAnswer": "The stated example only.",
        }],
    }


class TrainingDatasetTests(unittest.TestCase):
    def test_unverified_seed_style_record_is_rejected(self):
        record = approved_record()
        record["confidence"] = "unverified"
        record["verificationState"] = "unverified"
        record["humanVerification"]["decision"] = "candidate"
        ok, reasons = eligibility(record)
        self.assertFalse(ok)
        self.assertIn("confidence-not-verified", reasons)
        self.assertIn("human-review-not-approved", reasons)

    def test_url_without_content_review_is_rejected(self):
        record = approved_record()
        record["sourceRefs"][0]["reviewStatus"] = "reference-only-not-content-verified"
        ok, reasons = eligibility(record)
        self.assertFalse(ok)
        self.assertIn("no-content-verified-https-source", reasons)

    def test_approved_record_creates_traceable_instruction_example(self):
        examples, manifest = build_dataset([approved_record()])
        self.assertEqual(len(examples), 1)
        self.assertEqual(manifest["eligible_records"], 1)
        self.assertEqual(examples[0]["metadata"]["record_id"], "verified-1")
        self.assertEqual(examples[0]["metadata"]["human_reviewer"], "Independent reviewer")

    def test_distillation_keeps_examples_and_review_questions_traceable(self):
        examples, manifest = build([approved_record()])
        self.assertGreaterEqual(len(examples), 4)
        self.assertEqual(manifest["approved_records"], 1)
        self.assertTrue(all(row["metadata"]["record_id"] == "verified-1" for row in examples))
        self.assertTrue(any(row["metadata"]["task"] == "review-question" for row in examples))

    def test_distillation_rejects_unverified_records(self):
        record = approved_record()
        record["verificationState"] = "unverified"
        examples, manifest = build([record])
        self.assertEqual(examples, [])
        self.assertEqual(manifest["rejected_records"], 1)

    def test_validation_split_keeps_source_record_groups_intact(self):
        rows = []
        for record_id in ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]:
            rows.extend([
                {"metadata": {"record_id": record_id}},
                {"metadata": {"record_id": record_id}},
            ])
        train, validation = split_record_ids(rows)
        self.assertTrue(validation)
        train_ids = {rows[index]["metadata"]["record_id"] for index in train}
        validation_ids = {rows[index]["metadata"]["record_id"] for index in validation}
        self.assertFalse(train_ids & validation_ids)

    def test_tiny_corpus_does_not_claim_a_validation_split(self):
        rows = [{"metadata": {"record_id": "a"}}, {"metadata": {"record_id": "b"}}]
        train, validation = split_record_ids(rows)
        self.assertEqual(train, [0, 1])
        self.assertEqual(validation, [])

    def test_preflight_explains_missing_data_and_model_without_claiming_ready(self):
        import json
        import tempfile
        from pathlib import Path
        from preflight import audit

        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "backup.json"
            source.write_text(json.dumps({"records": [approved_record()]}), encoding="utf-8")
            examples, report = audit(source, None)
        self.assertGreater(len(examples), 0)
        self.assertFalse(report["ready_to_train"])
        self.assertIn("base-model-not-selected", report["blockers"])


if __name__ == "__main__":
    unittest.main()

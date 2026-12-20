import unittest

from prepare_dataset import build_dataset


class PrepareDatasetTests(unittest.TestCase):
    def valid_record(self):
        return {
            "id": "approved-1",
            "type": "knowledge",
            "title": "A verified concept",
            "content": "A carefully reviewed explanation.",
            "limitations": "Applies only to the stated scope.",
            "confidence": "verified",
            "verificationState": "verified",
            "humanVerification": {
                "decision": "approve",
                "reviewer": "reviewer-1",
                "reviewedAt": "2026-12-21T00:00:00Z",
                "scope": "Checked the claim and its cited sources.",
            },
            "sourceRefs": [{
                "title": "Official reference",
                "url": "https://example.org/reference",
                "reviewStatus": "content-verified",
                "verifiedAt": "2026-12-21T00:00:00Z",
            }],
        }

    def test_only_human_approved_verified_knowledge_is_eligible(self):
        accepted, manifest = build_dataset([self.valid_record()])
        self.assertEqual(len(accepted), 1)
        self.assertEqual(manifest["eligible_records"], 1)
        self.assertEqual(accepted[0]["metadata"]["record_id"], "approved-1")
        self.assertEqual(accepted[0]["messages"][-1]["content"], "A carefully reviewed explanation.\n\nGiới hạn: Applies only to the stated scope.")

    def test_seed_records_are_rejected_without_human_approval(self):
        record = self.valid_record()
        record["confidence"] = "unverified"
        record["verificationState"] = "unverified"
        record.pop("humanVerification")
        record["sourceRefs"][0]["reviewStatus"] = "reference-only-not-content-verified"
        accepted, manifest = build_dataset([record])
        self.assertEqual(accepted, [])
        self.assertEqual(manifest["rejected_records"], 1)
        self.assertIn("confidence-not-verified", manifest["rejected"][0]["reasons"])
        self.assertIn("no-content-verified-https-source", manifest["rejected"][0]["reasons"])

    def test_all_references_must_be_reviewed(self):
        record = self.valid_record()
        record["sourceRefs"].append({
            "title": "Unreviewed reference",
            "url": "https://example.org/other",
            "reviewStatus": "reference-only-not-content-verified",
        })
        accepted, manifest = build_dataset([record])
        self.assertEqual(accepted, [])
        self.assertIn("no-content-verified-https-source", manifest["rejected"][0]["reasons"])

    def test_other_record_types_never_enter_training(self):
        record = self.valid_record()
        record["type"] = "conversation"
        accepted, manifest = build_dataset([record])
        self.assertEqual(accepted, [])
        self.assertIn("not-knowledge", manifest["rejected"][0]["reasons"])


if __name__ == "__main__":
    unittest.main()

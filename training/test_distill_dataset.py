import unittest

from distill_dataset import build


class DistillDatasetTests(unittest.TestCase):
    def valid_record(self):
        return {
            "id": "knowledge-1",
            "type": "knowledge",
            "title": "Khái niệm đã rà soát",
            "content": "Giải thích được rà soát.",
            "scope": "Phạm vi xác định.",
            "limitations": "Có giới hạn.",
            "examples": ["Ví dụ nguyên văn từ bản ghi."],
            "learningQuestions": [{"question": "Câu hỏi?", "expectedAnswer": "Đáp án."}],
            "confidence": "verified",
            "verificationState": "verified",
            "humanVerification": {
                "decision": "approve",
                "reviewer": "reviewer",
                "reviewedAt": "2026-12-21T00:00:00Z",
                "scope": "Đã đối chiếu nội dung và nguồn.",
            },
            "sourceRefs": [{
                "title": "Tài liệu chính thức",
                "url": "https://example.org/source",
                "reviewStatus": "content-verified",
                "verifiedAt": "2026-12-21T00:00:00Z",
            }],
        }

    def test_creates_multiple_grounded_task_styles(self):
        examples, manifest = build([self.valid_record()])
        tasks = {item["metadata"]["task"] for item in examples}
        self.assertTrue({"explain", "summarize", "scope-and-limitations", "example", "review-question"} <= tasks)
        self.assertEqual(manifest["approved_records"], 1)
        self.assertTrue(all(item["metadata"]["source_refs"] for item in examples))

    def test_rejects_unverified_seed_without_generating_examples(self):
        record = self.valid_record()
        record["confidence"] = "unverified"
        record["verificationState"] = "unverified"
        record.pop("humanVerification")
        examples, manifest = build([record])
        self.assertEqual(examples, [])
        self.assertEqual(manifest["rejected_records"], 1)

    def test_deduplicates_identical_examples(self):
        record = self.valid_record()
        examples, manifest = build([record, record])
        self.assertEqual(len(examples), 5)
        self.assertGreater(manifest["duplicates_removed"], 0)

    def test_no_teacher_api_is_used(self):
        _, manifest = build([self.valid_record()])
        self.assertIn("no external teacher/API used", manifest["generation"])


if __name__ == "__main__":
    unittest.main()

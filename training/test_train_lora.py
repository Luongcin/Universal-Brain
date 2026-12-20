import unittest

from train_lora import common_prefix_length, split_record_ids


class TrainLoraSplitTests(unittest.TestCase):
    def test_small_corpus_is_not_split(self):
        rows = [{"metadata": {"record_id": "a"}}, {"metadata": {"record_id": "b"}}]
        train, valid = split_record_ids(rows)
        self.assertEqual(train, [0, 1])
        self.assertEqual(valid, [])

    def test_all_examples_from_one_record_stay_in_one_split(self):
        rows = []
        for record_id in ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]:
            rows.extend([
                {"metadata": {"record_id": record_id, "task": "explain"}},
                {"metadata": {"record_id": record_id, "task": "summary"}},
            ])
        train, valid = split_record_ids(rows)
        train_ids = {rows[i]["metadata"]["record_id"] for i in train}
        valid_ids = {rows[i]["metadata"]["record_id"] for i in valid}
        self.assertTrue(train_ids)
        self.assertTrue(valid_ids)
        self.assertFalse(train_ids & valid_ids)

    def test_split_is_deterministic(self):
        rows = [{"metadata": {"record_id": str(i)}} for i in range(20)]
        self.assertEqual(split_record_ids(rows), split_record_ids(rows))

    def test_prompt_masking_uses_only_shared_token_prefix(self):
        self.assertEqual(common_prefix_length([10, 20, 30], [10, 20, 31, 40]), 2)

    def test_prompt_masking_handles_empty_or_exact_prefix(self):
        self.assertEqual(common_prefix_length([], [1, 2]), 0)
        self.assertEqual(common_prefix_length([1, 2], [1, 2, 3]), 2)


if __name__ == "__main__":
    unittest.main()

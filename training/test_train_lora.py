import unittest

from train_lora import split_record_ids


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


if __name__ == "__main__":
    unittest.main()

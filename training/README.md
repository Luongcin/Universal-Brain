# Universal Brain — guarded knowledge-to-model pipeline

This directory prepares a future training path. It does **not** create an independent foundation model automatically.

## 1. Export and curate

Export a JSON backup from the app. A record is eligible only when all of these are explicit:

- `type=knowledge`, `confidence=verified`, and `verificationState=verified`.
- `humanVerification.decision=approve`, plus reviewer, review time and scope.
- At least one HTTPS `sourceRefs` entry marked `reviewStatus=content-verified` with `verifiedAt`.

A generic source title or a URL alone is not enough. Seed records are intentionally ineligible until a person checks the actual claims against the referenced material and records the review.

```bash
python3 training/prepare_dataset.py --input universal-brain-backup.json --output training-data.jsonl
```

The script writes a manifest explaining every rejected record. It whitelists knowledge fields and excludes conversations, personal experiences, assessment logs, benchmark answers, API tokens and other record types.

## 2. Optional LoRA fine-tuning

Install dependencies and use a model whose license, provenance and hardware requirements you have checked:

```bash
python3 -m pip install -r training/requirements.txt
python3 training/train_lora.py --base-model /path/to/approved-base-model --dataset training-data.jsonl --output ./ub-adapter
```

The result is a **LoRA adapter**, not a standalone base model. The original base weights are still required. This scaffold has not been run here: no verified training corpus, model weights, license review or suitable training hardware has been supplied. Never upload API keys or private user data into a training dataset.

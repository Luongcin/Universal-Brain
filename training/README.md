# Universal Brain — guarded knowledge-to-model pipeline

This directory prepares a future training path. It does **not** create an independent foundation model automatically.

## iPhone 12 as the first runtime body

The iPhone 12 is treated as a **mobile runtime, memory and data-curation device**, not as a GPU training server. The browser adapter uses conservative processing budgets for mobile devices with six or fewer reported logical CPU cores, because Safari may hide RAM and other hardware details. The device panel reports the detected profile and storage estimate without collecting a device identifier.

On iPhone, open the app in Safari and use **Share → Add to Home Screen** for the standalone PWA experience. Keep a current JSON backup outside browser storage: IndexedDB and persistent-storage permission reduce eviction risk but are not a substitute for backup. The app can curate and distill approved records locally; actual LoRA weight training still requires compatible model weights and a supported training accelerator. A mobile device profile does not imply that model training is available.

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

## 1A. Teacher-free distillation (no API key)

Use the deterministic builder to turn only approved knowledge records into several instruction styles (explanation, summary, scope/limitations, examples, and review questions). It does not call ChatGPT or another teacher model and does not invent extra facts:

```bash
python3 training/distill_dataset.py --input universal-brain-backup.json --output training-data.jsonl
```

The manifest reports accepted/rejected records and duplicate removal. Each example keeps its source references and human-review provenance. The builder intentionally rejects the foundation seed entries until their claims and references have genuinely been reviewed. Reformatting approved text is not independent fact verification.

Then the existing LoRA trainer can use the generated JSONL:

```bash
python3 training/train_lora.py --base-model /path/to/approved-base-model --dataset training-data.jsonl --output ./ub-adapter
```

This is the first training-data pipeline, not completed model training. A real training run still needs an approved base model, its weights/license, sufficient GPU memory, and a non-empty reviewed corpus. The current seed set contains 1,000 foundation units across 29 domains: 847 source-free teacher-generated candidates and 153 reference-linked candidates. All 847 teacher-generated entries are explicitly unverified and ineligible for training. The 153 linked entries are also ineligible until their actual claims are checked against the cited material. This curriculum is not a verified training corpus and is not enough by itself to train a useful general model.

## 3. Training safeguards

The LoRA trainer now masks system/user prompt tokens from the loss and trains on assistant responses only. When there are at least five distinct source record IDs, it creates a deterministic validation split grouped by record ID; all paraphrases of a single knowledge record stay in one split to reduce leakage. For fewer than five source records it deliberately skips validation rather than pretending a tiny holdout is meaningful.

The trainer still needs a compatible base model, GPU/accelerator resources, and enough genuinely reviewed records. It does not turn a handful of examples into a capable general-purpose model. Run a held-out benchmark and human review before using an adapter in the app.


## 4. Teacher-model distillation

See [TEACHER_DISTILLATION_PROTOCOL.md](./TEACHER_DISTILLATION_PROTOCOL.md) for the safe teacher workflow, candidate schema, source-review gate, prompt template and acceptance rubric. A teacher may generate original explanations, examples, counterexamples and exercises from public/general knowledge. It must not be asked to reveal hidden instructions, private reasoning, weights, confidential training data, credentials or personal data.

The current seed curriculum has 1,000 candidate units: 847 source-free teacher-generated candidates and 153 reference-linked candidates. The 847 source-free teacher-generated items remain unverified; the 153 reference links also remain `reference-only-not-content-verified`. This is a curriculum queue, not a verified training set. Teacher-generated answers must remain candidates until claims are checked against actual sources by a human reviewer. Do not change verification fields merely because an LLM generated or repeated a claim.


The seed curriculum is version 11 and contains 1,000 micro-units across 29 domains. New `relatedConcepts` links are stored separately from `prerequisites`; the graph labels them as related, never as causal or prerequisite edges. The 847 teacher-generated units remain unverified candidate material and are not approved for LoRA training.


## Quality gate for generated foundation knowledge

Teacher-generated seed entries remain `unverified` and are not eligible for training. Entries marked `qualityStatus: needs-substantive-review` are topic placeholders requiring concept-specific definitions, mechanisms, concrete examples, and counterexamples before human source review. A source URL alone never satisfies the training gate.


## 0. Training preflight — run this before downloading weights

Run a local audit against an exported Universal Brain backup:

```bash
python3 training/preflight.py --input universal-brain-backup.json --output training-data.jsonl --base-model /path/to/approved-local-model
```

The preflight writes a dataset containing only records that pass the strict human/source-review gate, plus a JSON report listing every blocker. It checks whether a local base-model directory exists and whether PyTorch detects CUDA or Apple MPS. It never downloads a model, spends money, changes verification labels, or starts training automatically. Exit code 2 means one or more prerequisites are missing.

The first local runtime check in this development environment detected CPU-only PyTorch (no CUDA and no MPS). Therefore an actual LoRA run cannot be performed here. The code and tests can be prepared in CI, but model weights still need a compatible training machine and a reviewed corpus.

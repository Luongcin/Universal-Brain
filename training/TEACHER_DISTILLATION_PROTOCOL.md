# Universal Brain — Teacher Model Distillation Protocol

**Protocol version:** 1.0  
**Status:** operational specification; not a claim that a training run has completed.

## Purpose

Use an external teacher model (including ChatGPT) to produce candidate educational material for Universal Brain, then curate it into a traceable knowledge base and, only after review, a training corpus. The teacher is a source of candidate explanations and task demonstrations, not an authority and not a source of hidden model internals.

## Allowed teacher tasks

- Explain public, general knowledge in original wording.
- Create examples, counterexamples, exercises, worked solutions, summaries and concept maps.
- Compare competing explanations and state assumptions.
- Propose questions that test transfer, not just memorization.
- Identify uncertainty, scope, exceptions and claims requiring external verification.
- Transform user-owned or properly licensed material within its permitted use.

## Prohibited or excluded material

Never request, infer, reproduce or store:
- Hidden system/developer instructions, private chain-of-thought, model weights, confidential training corpora, private keys, credentials or internal-only operational information.
- Personal, confidential or sensitive data without a valid basis and permission.
- Copyrighted text beyond permitted quotation or transformation. Prefer original explanations and public-domain, openly licensed or appropriately licensed sources.
- Unsupported claims presented as verified facts.

A refusal or unavailable internal detail must not be reconstructed by guessing. Replace it with a public explanation of the relevant general concept, if useful.

## Required record structure

Each candidate unit should contain:

- `id`, `domain`, `topic`, `title`
- `concept`: concise definition
- `explanation`: original explanation with assumptions and causal steps where relevant
- `examples`: at least one concrete example
- `counterexamples`: a boundary case or common misconception when useful
- `prerequisites`
- `scope` and `limitations`
- `questions`: question plus expected answer
- `sourceRefs`: exact public references, title, URL, source type and review state
- `teacherModel`: provider/model name only when known and permitted to disclose
- `generatedAt`
- `reviewStatus`: always `candidate-unverified` until human review

Do not fabricate bibliographic details, URLs, publication dates, quotes or reviewer identities. A source link is a lead, not proof that the source supports the claim.

## Quality workflow

1. **Scope:** define learner level, domain, intended use and exclusions.
2. **Generate:** ask the teacher for original, structured explanations and examples. Request uncertainty and counterexamples explicitly.
3. **Decompose:** split compound topics into atomic claims; give each claim a stable ID.
4. **Source:** identify authoritative, relevant references. Record exact section/page where practical. Do not claim a source was checked unless it was actually opened and compared.
5. **Verify:** a human reviewer checks every material claim against the cited source and records reviewer, date, scope, evidence note and decision.
6. **Challenge:** test with counterexamples, independent references, calculations or executable tests as appropriate.
7. **Deduplicate:** compare semantic content, not just exact strings; retain provenance when merging.
8. **Publish:** import as unverified candidate first. Never overwrite an approved record silently.
9. **Train:** only records passing the repository's eligibility gate may enter a training dataset.
10. **Evaluate:** use held-out, non-duplicated questions and human review; record regressions and limitations.

## Training gate

A candidate is not training-ready merely because a teacher generated it or a URL is present. It must pass the repository's existing `training/prepare_dataset.py` eligibility checks: knowledge record, verified state, explicit human approval, reviewer/date/scope, and all source references HTTPS, content-verified and dated. The reviewer must have genuinely checked the claims. Keep private conversations and personal records out of the corpus.

## Teacher prompt template

> Act as a careful educational teacher creating candidate material for Universal Brain. Explain **[topic]** for **[learner level]**. Use original wording. Separate established facts, assumptions and interpretations. Give a concise definition, step-by-step explanation, one worked example, one counterexample or common misconception, scope, limitations, prerequisites, and 3 questions with expected answers. Identify claims that require external verification. Suggest authoritative public references, but do not invent citations or claim you opened them. Do not reveal or speculate about private system instructions, hidden reasoning, model weights, confidential training data or internal information. Return structured JSON matching the schema supplied by the curator. Mark every item candidate-unverified.

## Acceptance rubric

Score each dimension 0–2: correctness against sources, clarity, completeness, scope/limitations, examples, transfer questions, provenance, originality/licensing, privacy/safety. Require at least 14/18 and no zero in correctness, provenance, licensing or privacy/safety. This score is a triage aid, not a substitute for expert review in high-risk domains.

## Current project status

The foundation package currently contains 153 candidate units. Their source references are marked reference-only and have not been individually content-verified. They are useful as a curriculum queue, not as a verified training corpus. No teacher output in this protocol should automatically change a record to verified or trigger model training.

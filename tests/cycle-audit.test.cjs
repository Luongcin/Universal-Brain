"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const audit = require("../core/cycle-audit.js");

test("cycle audit self-tests pass", () => {
  const results = audit.selfTest();
  assert.ok(results.length >= 4);
  assert.ok(results.every(item => item.ok), JSON.stringify(results));
});

test("cycle audit detects missing stages and broken feedback provenance", () => {
  const rows = [
    { id: "assistant-1", type: "conversation", role: "assistant" },
    { id: "feedback-1", type: "experience", episode: { userRating: "incorrect" }, links: [{ id: "missing", relation: "feedback_for" }] }
  ];
  const stages = Array.from({ length: 10 }, (_, i) => ({ name: "stage-" + i, status: "complete" }));
  const cycle = {
    input: "test",
    stages: stages.slice(1),
    cognition: { retrieved: [{ id: "k1", type: "knowledge" }] },
    evidence: { summary: { retrieved: 1 } },
    metacognition: { metrics: { retrieved: 1 } },
    plan: { requiresApproval: true }
  };
  const result = audit.audit(rows, cycle);
  assert.equal(result.ok, false);
  assert.equal(result.checks.find(item => item.id === "stage-count").ok, false);
  assert.equal(result.checks.find(item => item.id === "feedback-provenance").ok, false);
});

test("cycle audit accepts aligned cognitive flow without upgrading truth labels", () => {
  const rows = [
    { id: "k1", type: "knowledge", content: "memory", confidence: "unverified", evidence: "" }
  ];
  const stages = ["input","memory-retrieval","associations","evidence-review","world-model-and-reasoning","learning-analysis","experience-feedback","metacognition","planning","evaluation"]
    .map(name => ({ name, status: "complete" }));
  const cycle = {
    input: "memory",
    stages,
    cognition: { retrieved: [{ id: "k1", type: "knowledge" }] },
    evidence: { summary: { retrieved: 1 } },
    metacognition: { metrics: { retrieved: 1 } },
    plan: { requiresApproval: true }
  };
  const result = audit.audit(rows, cycle);
  assert.equal(result.ok, true);
  assert.equal(rows[0].confidence, "unverified");
});

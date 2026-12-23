import test from "node:test";
import assert from "node:assert/strict";
import {
  computeSummaryAndScore,
  estimateTokenCostUsd,
  extractJson,
  normalizeSeverity,
  normalizeStatus,
} from "../src/engine/scoring.js";

test("extractJson strips <think> reasoning tags and markdown code fences", () => {
  const raw = '<think>Analyzing claim...</think>\n```json\n{"verdicts":[{"id":"C1","status":"VERIFIED"}]}\n```';
  const parsed = extractJson(raw);
  assert.equal(parsed.verdicts[0].id, "C1");
  assert.equal(parsed.verdicts[0].status, "VERIFIED");
});

test("normalizeStatus and normalizeSeverity map variants cleanly", () => {
  assert.equal(normalizeStatus("deprecated"), "OUTDATED");
  assert.equal(normalizeStatus("false"), "CONTRADICTED");
  assert.equal(normalizeStatus("accurate"), "VERIFIED");
  assert.equal(normalizeSeverity("CRITICAL"), "high");
  assert.equal(normalizeSeverity("unknown"), "medium");
});

test("estimateTokenCostUsd uses Nemotron 3.5 Super VL Nebius pricing", () => {
  // 1M input ($0.30) + 1M output ($0.90) = $1.20
  const cost = estimateTokenCostUsd("nvidia/Nemotron-3.5-Super-VL", 1_000_000, 1_000_000);
  assert.equal(cost, 1.2);
});

test("computeSummaryAndScore blocks release on high-severity contradicted claim", () => {
  const summary = computeSummaryAndScore([
    { status: "VERIFIED", severity: "low" },
    { status: "CONTRADICTED", severity: "high", criticReview: { agrees: true } },
  ]);
  assert.equal(summary.releaseReady, false);
  assert.equal(summary.counts.CONTRADICTED, 1);
  assert.equal(summary.counts.VERIFIED, 1);
  assert.equal(summary.trustScore, 25);
  assert.equal(summary.grade, "F");
});

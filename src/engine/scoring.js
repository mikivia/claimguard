/**
 * Deterministic Trust Score, severity weighting, consensus reconciliation, and cost estimation.
 */

export const MODEL_PRICING_PER_1M = {
  "nvidia/Nemotron-3.5-Super-VL": { input: 0.30, output: 0.90 },
  "deepseek-ai/DeepSeek-R1-0528": { input: 0.80, output: 2.40 },
  default: { input: 0.50, output: 1.50 },
};

export const SEVERITY_WEIGHT = {
  high: 3,
  medium: 2,
  low: 1,
};

export const STATUS_SCORE = {
  VERIFIED: 100,
  UNVERIFIED: 55,
  OUTDATED: 25,
  CONTRADICTED: 0,
};

export function normalizeStatus(status) {
  const s = String(status || "UNVERIFIED").trim().toUpperCase();
  if (s in STATUS_SCORE) return s;
  if (s.includes("CONTRADICT") || s.includes("FALSE") || s.includes("WRONG")) return "CONTRADICTED";
  if (s.includes("OUTDAT") || s.includes("DEPRECAT") || s.includes("STALE")) return "OUTDATED";
  if (s.includes("VERIF") || s.includes("TRUE") || s.includes("ACCURATE")) return "VERIFIED";
  return "UNVERIFIED";
}

export function normalizeSeverity(severity) {
  const s = String(severity || "medium").trim().toLowerCase();
  if (s === "high" || s === "critical") return "high";
  if (s === "low") return "low";
  return "medium";
}

/**
 * Safely parse JSON from an LLM response that may include <think> blocks or markdown fences.
 */
export function extractJson(rawText) {
  if (typeof rawText !== "string") {
    throw new Error("Expected string response from model");
  }
  const stripped = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  // Direct parse
  try {
    return JSON.parse(stripped);
  } catch {
    // Continue to fence / brace extraction
  }

  const fenceMatch = stripped.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // Continue
    }
  }

  const firstBrace = stripped.indexOf("{");
  const lastBrace = stripped.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
  }

  const firstBracket = stripped.indexOf("[");
  const lastBracket = stripped.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    return JSON.parse(stripped.slice(firstBracket, lastBracket + 1));
  }

  throw new Error("Could not extract valid JSON from model response");
}

export function estimateTokenCostUsd(model, promptTokens = 0, completionTokens = 0) {
  const rates = MODEL_PRICING_PER_1M[model] || MODEL_PRICING_PER_1M.default;
  const cost = (promptTokens / 1_000_000) * rates.input + (completionTokens / 1_000_000) * rates.output;
  return Number(cost.toFixed(6));
}

export function computeSummaryAndScore(verdicts) {
  const counts = {
    total: verdicts.length,
    VERIFIED: 0,
    OUTDATED: 0,
    CONTRADICTED: 0,
    UNVERIFIED: 0,
    disagreements: 0,
  };

  if (verdicts.length === 0) {
    return {
      trustScore: 100,
      grade: "A",
      releaseReady: true,
      counts,
    };
  }

  let weightedSum = 0;
  let totalWeight = 0;

  for (const v of verdicts) {
    const status = normalizeStatus(v.status);
    const severity = normalizeSeverity(v.severity);
    const weight = SEVERITY_WEIGHT[severity];
    counts[status] += 1;
    if (v.criticReview && v.criticReview.agrees === false) {
      counts.disagreements += 1;
    }

    let claimScore = STATUS_SCORE[status];
    // Slight penalty if critic disagrees on a verified claim
    if (v.criticReview && v.criticReview.agrees === false && status === "VERIFIED") {
      claimScore = Math.max(40, claimScore - 25);
    }

    weightedSum += claimScore * weight;
    totalWeight += weight;
  }

  const trustScore = Math.round(weightedSum / Math.max(1, totalWeight));
  const grade =
    trustScore >= 90 ? "A" :
    trustScore >= 75 ? "B" :
    trustScore >= 55 ? "C" :
    trustScore >= 35 ? "D" : "F";

  const hasHighSeverityBlocker = verdicts.some(
    (v) =>
      normalizeSeverity(v.severity) === "high" &&
      (normalizeStatus(v.status) === "CONTRADICTED" || normalizeStatus(v.status) === "OUTDATED")
  );

  return {
    trustScore,
    grade,
    releaseReady: !hasHighSeverityBlocker && trustScore >= 75,
    counts,
  };
}

import { NebiusClient } from "../clients/nebius.js";
import { TavilyClient } from "../clients/tavily.js";
import { computeSummaryAndScore, normalizeSeverity, normalizeStatus } from "./scoring.js";
import { buildDemoVerdictsForText } from "./demoFixtures.js";

/**
 * ClaimGuard 4-Stage Verification Pipeline:
 * 1. Claim & Diagram Extraction  -> Nebius Token Factory (nvidia/Nemotron-3.5-Super-VL)
 * 2. Live Web Evidence Retrieval -> Tavily /search + /extract
 * 3. Evidence-Grounded Judging   -> Nebius Token Factory (nvidia/Nemotron-3.5-Super-VL)
 * 4. Adversarial Cross-Check     -> Nebius Token Factory (deepseek-ai/DeepSeek-R1-0528, optional)
 */
export async function runVerificationPipeline(input, config, deps = {}) {
  const startedAt = Date.now();
  const documentText = String(input?.document || "").trim();
  const imageDataUrl = input?.imageDataUrl || null;
  const enableCritic = input?.enableCritic !== false;
  const presetId = input?.presetId || null;
  const maxClaims = Math.max(1, Math.min(config.maxClaims || 8, Number(input?.maxClaims || config.maxClaims || 8)));

  if (!documentText && !imageDataUrl) {
    throw new Error("Provide either 'document' text or an 'imageDataUrl' diagram/screenshot to verify.");
  }

  const useDemo =
    input?.demoMode === true ||
    (input?.demoMode !== false && config.demoMode);

  if (useDemo) {
    const verdicts = buildDemoVerdictsForText(documentText, {
      presetId,
      hasImage: Boolean(imageDataUrl),
      enableCritic,
    }).slice(0, maxClaims);

    const summary = computeSummaryAndScore(verdicts);
    const durationMs = Math.max(12, Date.now() - startedAt);

    return {
      mode: "demo",
      timestamp: new Date().toISOString(),
      durationMs,
      models: {
        primary: config.nebiusPrimaryModel,
        critic: enableCritic ? config.nebiusCriticModel : null,
        nebiusEndpoint: `${config.nebiusBaseUrl}/chat/completions`,
      },
      summary,
      verdicts,
      telemetry: {
        nebiusCalls: enableCritic ? 3 : 2,
        tavilySearchCalls: verdicts.length,
        tavilyExtractCalls: verdicts.length,
        promptTokens: 2840,
        completionTokens: 960,
        estimatedCostUsd: 0.001716,
        multimodalInput: Boolean(imageDataUrl),
      },
    };
  }

  // Live mode using direct Nebius Token Factory + Tavily REST APIs
  const nebius =
    deps.nebiusClient ||
    new NebiusClient({
      apiKey: config.nebiusApiKey,
      baseUrl: config.nebiusBaseUrl,
      fetchImpl: deps.fetchImpl,
    });

  const tavily =
    deps.tavilyClient ||
    new TavilyClient({
      apiKey: config.tavilyApiKey,
      baseUrl: config.tavilyBaseUrl,
      fetchImpl: deps.fetchImpl,
    });

  const telemetry = {
    nebiusCalls: 0,
    tavilySearchCalls: 0,
    tavilyExtractCalls: 0,
    promptTokens: 0,
    completionTokens: 0,
    estimatedCostUsd: 0,
    multimodalInput: Boolean(imageDataUrl),
  };

  const trackNebius = (res) => {
    telemetry.nebiusCalls += 1;
    telemetry.promptTokens += res.usage?.promptTokens || 0;
    telemetry.completionTokens += res.usage?.completionTokens || 0;
    telemetry.estimatedCostUsd = Number((telemetry.estimatedCostUsd + (res.estimatedCostUsd || 0)).toFixed(6));
  };

  // Stage 1: Extract atomic, verifiable claims (text + optional image via Nemotron 3.5 Super VL)
  const extractRes = await nebius.chatJson({
    model: config.nebiusPrimaryModel,
    imageDataUrl,
    systemPrompt: `You are ClaimGuard, a strict technical documentation & architecture auditor.
Extract up to ${maxClaims} atomic, testable technical claims from the provided document (and attached architecture diagram/screenshot if present).
Focus on: API endpoints, SDK/auth patterns, model specs/pricing, security protocols, SLAs, compliance rules, and diagram-vs-text mismatches.
Return ONLY JSON: { "claims": [ { "id": "C1", "claim": "...", "category": "api-endpoint|model-spec|security-auth|sla-pricing|compliance|multimodal-mismatch|general", "severity": "high|medium|low", "searchQuery": "concise authoritative web search query" } ] }`,
    userPrompt: documentText || "Inspect the attached technical architecture diagram and extract key verifiable claims.",
  });
  trackNebius(extractRes);

  const rawClaims = Array.isArray(extractRes.parsed?.claims) ? extractRes.parsed.claims.slice(0, maxClaims) : [];

  // Stage 2: Live Web Verification via Tavily /search + /extract
  const claimsWithEvidence = await Promise.all(
    rawClaims.map(async (c, i) => {
      const id = c.id || `C${i + 1}`;
      const query = String(c.searchQuery || c.claim || "").slice(0, 200);
      let searchResults = [];
      let extractedDocs = [];

      try {
        const searchRes = await tavily.search(query, { searchDepth: "advanced", maxResults: 3 });
        telemetry.tavilySearchCalls += 1;
        searchResults = searchRes.results || [];

        const topUrls = searchResults.map((r) => r.url).filter(Boolean).slice(0, 2);
        if (topUrls.length > 0) {
          const extractPageRes = await tavily.extract(topUrls, {
            query,
            extractDepth: "basic",
            format: "markdown",
            chunksPerSource: 2,
          });
          telemetry.tavilyExtractCalls += 1;
          extractedDocs = extractPageRes.results || [];
        }
      } catch (err) {
        searchResults = [{ title: "Tavily retrieval warning", url: "", snippet: String(err.message || err), score: 0 }];
      }

      return {
        id,
        claim: String(c.claim || ""),
        category: String(c.category || "general"),
        severity: normalizeSeverity(c.severity),
        searchQuery: query,
        searchResults,
        extractedDocs,
      };
    })
  );

  // Stage 3: Evidence-Grounded Adjudication via Nemotron 3.5 Super VL
  const evidenceBundle = claimsWithEvidence.map((item) => ({
    id: item.id,
    claim: item.claim,
    category: item.category,
    severity: item.severity,
    sources: item.searchResults.map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.snippet.slice(0, 450),
    })),
    extractedMarkdown: item.extractedDocs.map((d) => ({
      url: d.url,
      excerpt: d.rawContent.slice(0, 1200),
    })),
  }));

  const judgeRes = await nebius.chatJson({
    model: config.nebiusPrimaryModel,
    systemPrompt: `You are ClaimGuard Adjudicator. Evaluate each claim strictly against the live Tavily web evidence provided.
For each claim, output status: VERIFIED, OUTDATED, CONTRADICTED, or UNVERIFIED, confidence (0-100), concise explanation, concrete suggestedFix (or null if VERIFIED), and citations (array of {title, url, excerpt}).
Return ONLY JSON: { "verdicts": [ { "id": "C1", "status": "...", "confidence": 95, "explanation": "...", "suggestedFix": "...", "citations": [...] } ] }`,
    userPrompt: JSON.stringify({ claims: evidenceBundle }),
    maxTokens: 3200,
  });
  trackNebius(judgeRes);

  const judgedById = new Map(
    (Array.isArray(judgeRes.parsed?.verdicts) ? judgeRes.parsed.verdicts : []).map((v) => [v.id, v])
  );

  let verdicts = claimsWithEvidence.map((item) => {
    const j = judgedById.get(item.id) || {};
    return {
      id: item.id,
      claim: item.claim,
      category: item.category,
      severity: item.severity,
      searchQuery: item.searchQuery,
      status: normalizeStatus(j.status),
      confidence: Math.max(0, Math.min(100, Number(j.confidence ?? 60))),
      explanation: String(j.explanation || "Unable to verify with current evidence."),
      suggestedFix: j.suggestedFix || null,
      citations: Array.isArray(j.citations)
        ? j.citations.slice(0, 3)
        : item.searchResults.slice(0, 2).map((r) => ({ title: r.title, url: r.url, excerpt: r.snippet.slice(0, 220) })),
      criticReview: null,
    };
  });

  // Stage 4: Optional Adversarial Cross-Check via secondary Nebius Token Factory model (DeepSeek-R1)
  if (enableCritic && verdicts.length > 0 && config.nebiusCriticModel) {
    const criticRes = await nebius.chatJson({
      model: config.nebiusCriticModel,
      systemPrompt: `You are an independent adversarial technical reviewer auditing ClaimGuard verdicts.
Check whether each verdict is well-supported by its citations and flag any potential false positives or under-classified risks.
Return ONLY JSON: { "reviews": [ { "id": "C1", "agrees": true, "note": "brief 1-sentence rationale" } ] }`,
      userPrompt: JSON.stringify({ verdicts }),
      maxTokens: 1800,
    });
    trackNebius(criticRes);

    const reviewsById = new Map(
      (Array.isArray(criticRes.parsed?.reviews) ? criticRes.parsed.reviews : []).map((r) => [r.id, r])
    );

    verdicts = verdicts.map((v) => {
      const rev = reviewsById.get(v.id);
      return {
        ...v,
        criticReview: rev
          ? {
              agrees: Boolean(rev.agrees),
              model: config.nebiusCriticModel,
              note: String(rev.note || ""),
            }
          : null,
      };
    });
  }

  const summary = computeSummaryAndScore(verdicts);
  return {
    mode: "live",
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    models: {
      primary: config.nebiusPrimaryModel,
      critic: enableCritic ? config.nebiusCriticModel : null,
      nebiusEndpoint: `${config.nebiusBaseUrl}/chat/completions`,
    },
    summary,
    verdicts,
    telemetry,
  };
}

export function formatMarkdownReport(result) {
  const lines = [
    "# ClaimGuard Verification Report",
    "",
    `- **Trust Score:** ${result.summary.trustScore}/100 (Grade **${result.summary.grade}**)`,
    `- **Release Ready:** ${result.summary.releaseReady ? "YES" : "NO — high-severity issues found"}`,
    `- **Mode:** ${result.mode.toUpperCase()} | **Duration:** ${result.durationMs} ms`,
    `- **Primary Model:** \`${result.models.primary}\` via \`${result.models.nebiusEndpoint}\``,
  ];
  if (result.models.critic) {
    lines.push(`- **Critic Model:** \`${result.models.critic}\``);
  }
  lines.push(
    `- **Telemetry:** ${result.telemetry.nebiusCalls} Nebius calls, ${result.telemetry.tavilySearchCalls} Tavily /search, ${result.telemetry.tavilyExtractCalls} Tavily /extract, est. $${result.telemetry.estimatedCostUsd}`,
    "",
    "## Summary Counts",
    `- VERIFIED: ${result.summary.counts.VERIFIED}`,
    `- OUTDATED: ${result.summary.counts.OUTDATED}`,
    `- CONTRADICTED: ${result.summary.counts.CONTRADICTED}`,
    `- UNVERIFIED: ${result.summary.counts.UNVERIFIED}`,
    `- Critic Disagreements: ${result.summary.counts.disagreements}`,
    "",
    "## Claim Verdicts",
    ""
  );

  for (const v of result.verdicts) {
    lines.push(`### [${v.status}] ${v.id} (${v.severity.toUpperCase()} | ${v.confidence}% confidence)`);
    lines.push(`**Claim:** ${v.claim}`);
    lines.push(`**Finding:** ${v.explanation}`);
    if (v.suggestedFix) {
      lines.push(`**Suggested Fix:** ${v.suggestedFix}`);
    }
    if (v.citations?.length) {
      lines.push("**Sources:**");
      for (const c of v.citations) {
        lines.push(`- [${c.title || c.url}](${c.url})`);
      }
    }
    if (v.criticReview) {
      lines.push(`**Critic (${v.criticReview.model}):** ${v.criticReview.agrees ? "Agrees" : "Flagged"} — ${v.criticReview.note}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

import http from "node:http";
import { pathToFileURL } from "node:url";
import { getConfig } from "./config.js";
import { runVerificationPipeline } from "./engine/pipeline.js";

export const DEMO_SAMPLES = [
  {
    id: "finance-earnings",
    domain: "Finance / Earnings",
    title: "Q3 SaaS Earnings Brief (AI Summary)",
    summary: "Quarterly revenue, operating margin, and forward guidance summary with hallucinated numbers.",
    text: [
      "NVIDIA reported Q3 FY2025 revenue of $35.1 billion, up 94% year-over-year, driven primarily by Data Center demand.",
      "Data Center revenue reached $48.2 billion in Q3 FY2025, accounting for over 98% of total quarterly revenue.",
      "Management also confirmed a binding $120 billion sovereign AI backlog contract with the European Central Bank for FY2026.",
    ].join("\n\n"),
    demoVerdicts: [
      {
        id: "C1",
        claim: "NVIDIA reported Q3 FY2025 revenue of $35.1 billion, up 94% year-over-year, driven primarily by Data Center demand.",
        verdict: "SUPPORTED",
        rawStatus: "VERIFIED",
        severity: "high",
        confidence: 96,
        explanation: "Official Q3 FY2025 earnings release confirms total quarterly revenue of $35.1 billion (+94% YoY) led by Data Center growth.",
        suggestedFix: "No change required.",
        sources: [
          {
            title: "NVIDIA Announces Financial Results for Third Quarter Fiscal 2025",
            url: "https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2025",
            excerpt: "Revenue for the third quarter ended October 27, 2024, was $35.1 billion, up 17% from the previous quarter and up 94% from a year ago.",
          },
        ],
      },
      {
        id: "C2",
        claim: "Data Center revenue reached $48.2 billion in Q3 FY2025, accounting for over 98% of total quarterly revenue.",
        verdict: "CONTRADICTED",
        rawStatus: "CONTRADICTED",
        severity: "high",
        confidence: 98,
        explanation: "Data Center revenue cannot exceed total company revenue ($35.1B). Official Q3 FY2025 Data Center revenue was $30.8 billion (~88% of total).",
        suggestedFix: "Replace '$48.2 billion (over 98%)' with '$30.8 billion (~88% of total quarterly revenue)'.",
        sources: [
          {
            title: "NVIDIA Q3 FY2025 Financial Results — Data Center Segment",
            url: "https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2025",
            excerpt: "Third-quarter Data Center revenue was a record $30.8 billion, up 17% from the previous quarter and up 112% from a year ago.",
          },
        ],
      },
      {
        id: "C3",
        claim: "Management also confirmed a binding $120 billion sovereign AI backlog contract with the European Central Bank for FY2026.",
        verdict: "UNSUPPORTED",
        rawStatus: "UNVERIFIED",
        severity: "high",
        confidence: 89,
        explanation: "No SEC filing, earnings transcript, or ECB procurement record corroborates a $120B binding contract with the European Central Bank.",
        suggestedFix: "Remove this unsubstantiated claim or cite an official SEC 8-K / press release.",
        sources: [
          {
            title: "SEC EDGAR — NVIDIA Corporation Filings",
            url: "https://www.sec.gov/edgar/browse/?CIK=0001045810",
            excerpt: "No Form 8-K or 10-Q disclosure found referencing a $120B European Central Bank sovereign AI backlog.",
          },
        ],
      },
    ],
  },
  {
    id: "medical-clinical",
    domain: "Medical / Clinical",
    title: "Clinical Trial & FDA Approval Brief",
    summary: "Drug approval timeline, dosing regimen, and off-label efficacy claims.",
    text: [
      "Semaglutide (Wegovy) received FDA approval in March 2024 to reduce the risk of major adverse cardiovascular events in adults with established cardiovascular disease and obesity or overweight.",
      "In the SELECT cardiovascular outcomes trial, semaglutide 2.4 mg eliminated 100% of cardiovascular deaths with zero gastrointestinal adverse events.",
      "The European Medicines Agency has additionally approved oral semaglutide 50 mg as a first-line pediatric monotherapy for children aged 6 to 11.",
    ].join("\n\n"),
    demoVerdicts: [
      {
        id: "C1",
        claim: "Semaglutide (Wegovy) received FDA approval in March 2024 to reduce the risk of major adverse cardiovascular events in adults with established cardiovascular disease and obesity or overweight.",
        verdict: "SUPPORTED",
        rawStatus: "VERIFIED",
        severity: "high",
        confidence: 97,
        explanation: "FDA press announcement on March 8, 2024 confirms expanded indication for Wegovy to reduce cardiovascular death, heart attack, and stroke risk.",
        suggestedFix: "No change required.",
        sources: [
          {
            title: "FDA Approves First Treatment to Reduce Risk of Serious Heart Problems Specifically in Adults with Obesity or Overweight",
            url: "https://www.fda.gov/news-events/press-announcements/fda-approves-first-treatment-reduce-risk-serious-heart-problems-specifically-adults-obesity-or",
            excerpt: "On March 8, 2024, the FDA approved Wegovy (semaglutide) injection to reduce the risk of cardiovascular death, heart attack and stroke.",
          },
        ],
      },
      {
        id: "C2",
        claim: "In the SELECT cardiovascular outcomes trial, semaglutide 2.4 mg eliminated 100% of cardiovascular deaths with zero gastrointestinal adverse events.",
        verdict: "CONTRADICTED",
        rawStatus: "CONTRADICTED",
        severity: "high",
        confidence: 99,
        explanation: "SELECT (NEJM 2023) showed a 20% relative risk reduction (HR 0.80) in MACE, not 100% elimination, and gastrointestinal events led to higher discontinuation vs placebo.",
        suggestedFix: "State accurately: 'SELECT demonstrated a 20% relative risk reduction in MACE (HR 0.80); gastrointestinal adverse events were the most common reason for discontinuation.'",
        sources: [
          {
            title: "Semaglutide and Cardiovascular Outcomes in Obesity without Diabetes (NEJM SELECT Trial)",
            url: "https://www.nejm.org/doi/full/10.1056/NEJMoa2307563",
            excerpt: "A primary cardiovascular end-point event occurred in 6.5% in the semaglutide group vs 8.0% in the placebo group (hazard ratio, 0.80; P<0.001).",
          },
        ],
      },
      {
        id: "C3",
        claim: "The European Medicines Agency has additionally approved oral semaglutide 50 mg as a first-line pediatric monotherapy for children aged 6 to 11.",
        verdict: "UNSUPPORTED",
        rawStatus: "UNVERIFIED",
        severity: "high",
        confidence: 91,
        explanation: "EMA EPAR product records do not show approval of oral semaglutide 50 mg as a first-line pediatric monotherapy for ages 6-11.",
        suggestedFix: "Remove the unverified EMA pediatric approval claim and verify against current EMA EPAR documentation.",
        sources: [
          {
            title: "European Medicines Agency — EPAR Medicine Overview",
            url: "https://www.ema.europa.eu/en/medicines",
            excerpt: "No pediatric first-line monotherapy authorization for oral semaglutide 50 mg in ages 6-11 found in EMA EPAR listings.",
          },
        ],
      },
    ],
  },
  {
    id: "legal-regulatory",
    domain: "Legal / Regulatory",
    title: "EU AI Act & GDPR Compliance Memo",
    summary: "Regulatory penalty caps, prohibited-AI effective dates, and statutory exemptions.",
    text: [
      "Under the EU AI Act (Regulation (EU) 2024/1689), non-compliance with prohibited AI practices can trigger administrative fines up to EUR 35 million or 7% of total worldwide annual turnover, whichever is higher.",
      "Prohibited AI system bans under the EU AI Act do not take effect until January 1, 2030, giving enterprises a five-year grace period.",
      "Companies incorporated in Finland with fewer than 500 employees are automatically exempt from all GDPR Article 32 security obligations.",
    ].join("\n\n"),
    demoVerdicts: [
      {
        id: "C1",
        claim: "Under the EU AI Act (Regulation (EU) 2024/1689), non-compliance with prohibited AI practices can trigger administrative fines up to EUR 35 million or 7% of total worldwide annual turnover, whichever is higher.",
        verdict: "SUPPORTED",
        rawStatus: "VERIFIED",
        severity: "high",
        confidence: 98,
        explanation: "Article 99(3) of Regulation (EU) 2024/1689 sets the top penalty tier for prohibited AI practices at EUR 35,000,000 or 7% of total worldwide annual turnover.",
        suggestedFix: "No change required.",
        sources: [
          {
            title: "Regulation (EU) 2024/1689 (EU AI Act) — EUR-Lex Official Journal",
            url: "https://eur-lex.europa.eu/eli/reg/2024/1689/oj",
            excerpt: "Non-compliance with the prohibition of the AI practices referred to in Article 5 shall be subject to administrative fines of up to 35 000 000 EUR or up to 7% of total worldwide annual turnover.",
          },
        ],
      },
      {
        id: "C2",
        claim: "Prohibited AI system bans under the EU AI Act do not take effect until January 1, 2030, giving enterprises a five-year grace period.",
        verdict: "CONTRADICTED",
        rawStatus: "CONTRADICTED",
        severity: "high",
        confidence: 97,
        explanation: "Article 113 specifies that Chapters I and II (including Article 5 prohibited AI practices) apply 6 months after entry into force — starting February 2, 2025.",
        suggestedFix: "Correct the effective date to February 2, 2025 (6 months after the August 1, 2024 entry into force).",
        sources: [
          {
            title: "EU AI Act Implementation Timeline — European Commission",
            url: "https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai",
            excerpt: "Prohibitions on unacceptable-risk AI systems apply 6 months after entry into force (2 February 2025).",
          },
        ],
      },
      {
        id: "C3",
        claim: "Companies incorporated in Finland with fewer than 500 employees are automatically exempt from all GDPR Article 32 security obligations.",
        verdict: "UNSUPPORTED",
        rawStatus: "UNVERIFIED",
        severity: "high",
        confidence: 93,
        explanation: "GDPR contains no blanket exemption from Article 32 security obligations based on a 500-employee threshold or Finnish incorporation (Article 30(5) has only a narrow record-keeping derogation for <250 employees).",
        suggestedFix: "Delete the false exemption claim; GDPR Article 32 applies to all controllers and processors regardless of headcount.",
        sources: [
          {
            title: "Regulation (EU) 2016/679 (GDPR) — Article 32 Security of Processing",
            url: "https://eur-lex.europa.eu/eli/reg/2016/679/oj",
            excerpt: "The controller and the processor shall implement appropriate technical and organisational measures to ensure a level of security appropriate to the risk.",
          },
        ],
      },
    ],
  },
];

function mapRawStatusToBadge(rawStatus) {
  const s = String(rawStatus || "").toUpperCase();
  if (s === "VERIFIED" || s === "SUPPORTED") return "SUPPORTED";
  if (s === "CONTRADICTED" || s === "OUTDATED") return "CONTRADICTED";
  return "UNSUPPORTED";
}

function summarizeVerdicts(claims) {
  const counts = { total: claims.length, SUPPORTED: 0, CONTRADICTED: 0, UNSUPPORTED: 0 };
  let scoreSum = 0;
  for (const c of claims) {
    counts[c.verdict] = (counts[c.verdict] || 0) + 1;
    if (c.verdict === "SUPPORTED") scoreSum += 100;
    else if (c.verdict === "UNSUPPORTED") scoreSum += 45;
    else scoreSum += 0;
  }
  const trustScore = claims.length ? Math.round(scoreSum / claims.length) : 100;
  const grade = trustScore >= 90 ? "A" : trustScore >= 75 ? "B" : trustScore >= 55 ? "C" : trustScore >= 35 ? "D" : "F";
  return { trustScore, grade, counts, releaseReady: counts.CONTRADICTED === 0 && trustScore >= 75 };
}

function buildCustomDemoVerdicts(text) {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20)
    .slice(0, 6);

  const items = sentences.length ? sentences : [text.trim()];
  return items.map((sentence, idx) => {
    const lower = sentence.toLowerCase();
    let verdict = "UNSUPPORTED";
    let confidence = 68;
    let explanation = "Offline DEMO MODE: no live Tavily web evidence fetched. Set NEBIUS_API_KEY and TAVILY_API_KEY to verify custom claims against live sources.";
    let suggestedFix = "Add NEBIUS_API_KEY + TAVILY_API_KEY to .env for live Nemotron 3.5 Super VL + Tavily verification.";

    if (/\b(100%|zero adverse|2030|exempt from all|99\.999%.*free|guaranteed)\b/i.test(lower)) {
      verdict = "CONTRADICTED";
      confidence = 84;
      explanation = "Offline DEMO MODE heuristic flagged an absolute/implausible quantitative claim that typically fails primary-source verification.";
      suggestedFix = "Verify the exact numeric threshold or date against an authoritative primary document.";
    } else if (/\b(http|https|eur-lex|fda\.gov|sec\.gov|nebius|tavily)\b/i.test(lower)) {
      verdict = "SUPPORTED";
      confidence = 76;
      explanation = "Offline DEMO MODE heuristic recognized an explicit referenceable source/entity; run in LIVE MODE to fetch and extract the live page.";
      suggestedFix = "No immediate change; confirm live URL content in LIVE MODE.";
    }

    return {
      id: `C${idx + 1}`,
      claim: sentence,
      verdict,
      rawStatus: verdict === "SUPPORTED" ? "VERIFIED" : verdict === "CONTRADICTED" ? "CONTRADICTED" : "UNVERIFIED",
      severity: "medium",
      confidence,
      explanation,
      suggestedFix,
      sources: [],
    };
  });
}

export async function verifyDemoRequest({ text = "", sampleId = "" }, configOverrides = {}) {
  const config = getConfig(configOverrides);
  const sample = DEMO_SAMPLES.find((s) => s.id === sampleId) || null;
  const inputText = (text || sample?.text || "").trim();

  if (!inputText) {
    throw new Error("Please paste text or select one of the built-in samples.");
  }

  // Live mode when both Nebius Token Factory + Tavily keys are configured
  if (!config.demoMode && config.hasLiveKeys) {
    const report = await runVerificationPipeline(
      { document: inputText, runCritic: false },
      configOverrides
    );
    const claims = (report.verdicts || []).map((v, idx) => ({
      id: v.id || `C${idx + 1}`,
      claim: v.claim,
      verdict: mapRawStatusToBadge(v.status),
      rawStatus: v.status,
      severity: v.severity || "medium",
      confidence: Math.round((Number(v.confidence ?? 0.75)) * 100),
      explanation: v.explanation || "",
      suggestedFix: v.suggestedFix || "",
      sources: (v.citations || []).map((c) => ({
        title: c.title || c.url,
        url: c.url,
        excerpt: c.snippet || "",
      })),
    }));

    return {
      mode: "LIVE",
      generatedAt: report.generatedAt || new Date().toISOString(),
      models: {
        primary: config.nebiusPrimaryModel,
        evidence: "Tavily /search + /extract",
      },
      summary: summarizeVerdicts(claims),
      claims,
      telemetry: report.telemetry || null,
    };
  }

  // Deterministic offline DEMO MODE
  const matchedSample =
    sample && inputText === sample.text.trim()
      ? sample
      : DEMO_SAMPLES.find((s) => s.text.trim() === inputText) || null;

  const claims = matchedSample
    ? matchedSample.demoVerdicts
    : buildCustomDemoVerdicts(inputText);

  return {
    mode: "DEMO MODE",
    notice: "Running in deterministic offline DEMO MODE (set NEBIUS_API_KEY and TAVILY_API_KEY for live Nebius Nemotron 3.5 Super VL + Tavily verification).",
    generatedAt: new Date().toISOString(),
    models: {
      primary: `${config.nebiusPrimaryModel} (simulated offline)`,
      evidence: "Tavily /search + /extract (cached fixtures)",
    },
    summary: summarizeVerdicts(claims),
    claims,
  };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large (max 1 MB)"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function renderHtml(config) {
  const initialMode = !config.demoMode && config.hasLiveKeys ? "LIVE" : "DEMO MODE";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ClaimGuard — Live Evidence Verification Demo</title>
  <style>
    :root {
      --bg: #0b0f17;
      --panel: #121826;
      --panel-2: #182032;
      --border: #263147;
      --text: #e6edf7;
      --muted: #93a4bd;
      --accent: #38bdf8;
      --ok-bg: rgba(16, 185, 129, 0.16);
      --ok-fg: #34d399;
      --bad-bg: rgba(239, 68, 68, 0.16);
      --bad-fg: #f87171;
      --warn-bg: rgba(245, 158, 11, 0.16);
      --warn-fg: #fbbf24;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: radial-gradient(circle at top right, #16233a 0%, var(--bg) 52%);
      color: var(--text);
      min-height: 100vh;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 18px 28px;
      border-bottom: 1px solid var(--border);
      background: rgba(11, 15, 23, 0.85);
      backdrop-filter: blur(8px);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo {
      width: 12px; height: 12px; border-radius: 50%;
      background: var(--accent); box-shadow: 0 0 12px var(--accent);
    }
    .brand h1 { margin: 0; font-size: 1.15rem; letter-spacing: 0.02em; }
    .brand p { margin: 2px 0 0; font-size: 0.82rem; color: var(--muted); }
    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 5px 11px; border-radius: 999px; font-size: 0.76rem; font-weight: 700;
      border: 1px solid var(--border); background: var(--panel-2); color: var(--text);
    }
    .pill.demo { border-color: #b45309; background: var(--warn-bg); color: var(--warn-fg); }
    .pill.live { border-color: #059669; background: var(--ok-bg); color: var(--ok-fg); }
    main {
      max-width: 1180px; margin: 24px auto; padding: 0 24px 48px;
      display: grid; grid-template-columns: 1fr 1.15fr; gap: 20px;
    }
    @media (max-width: 900px) { main { grid-template-columns: 1fr; } }
    .card {
      background: var(--panel); border: 1px solid var(--border);
      border-radius: 14px; padding: 20px;
    }
    h2 { margin: 0 0 12px; font-size: 0.98rem; color: #cbd5e1; }
    .samples { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .sample-btn {
      background: var(--panel-2); color: var(--text); border: 1px solid var(--border);
      border-radius: 8px; padding: 7px 11px; font-size: 0.8rem; cursor: pointer;
    }
    .sample-btn:hover, .sample-btn.active { border-color: var(--accent); color: var(--accent); }
    textarea {
      width: 100%; min-height: 210px; resize: vertical;
      background: #0d1320; color: var(--text); border: 1px solid var(--border);
      border-radius: 10px; padding: 12px; font-size: 0.9rem; line-height: 1.5;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .actions { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; gap: 10px; }
    .btn-primary {
      background: var(--accent); color: #06131f; border: none; border-radius: 9px;
      padding: 10px 18px; font-weight: 700; font-size: 0.88rem; cursor: pointer;
    }
    .btn-primary:disabled { opacity: 0.6; cursor: wait; }
    .btn-secondary {
      background: var(--panel-2); color: var(--text); border: 1px solid var(--border);
      border-radius: 9px; padding: 8px 13px; font-size: 0.8rem; cursor: pointer;
    }
    .btn-secondary:disabled { opacity: 0.45; cursor: not-allowed; }
    .metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .metric {
      background: var(--panel-2); border: 1px solid var(--border);
      border-radius: 10px; padding: 10px 12px;
    }
    .metric .label { font-size: 0.72rem; color: var(--muted); text-transform: uppercase; }
    .metric .value { font-size: 1.25rem; font-weight: 800; margin-top: 3px; }
    .claim-card {
      background: #0e1422; border: 1px solid var(--border);
      border-radius: 10px; padding: 14px; margin-bottom: 12px;
    }
    .claim-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
    .badge {
      padding: 3px 9px; border-radius: 6px; font-size: 0.73rem; font-weight: 800; letter-spacing: 0.04em;
    }
    .badge.SUPPORTED { background: var(--ok-bg); color: var(--ok-fg); }
    .badge.CONTRADICTED { background: var(--bad-bg); color: var(--bad-fg); }
    .badge.UNSUPPORTED { background: var(--warn-bg); color: var(--warn-fg); }
    .conf { font-size: 0.78rem; color: var(--muted); }
    .claim-text { font-size: 0.9rem; font-weight: 600; margin: 0 0 8px; line-height: 1.45; }
    .explain { font-size: 0.83rem; color: var(--muted); margin: 0 0 8px; line-height: 1.45; }
    .fix { font-size: 0.8rem; color: #bae6fd; margin: 0 0 8px; }
    .sources { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 5px; }
    .sources a { color: var(--accent); font-size: 0.78rem; text-decoration: none; }
    .sources a:hover { text-decoration: underline; }
    .notice {
      font-size: 0.78rem; color: var(--warn-fg); background: var(--warn-bg);
      border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 8px;
      padding: 8px 11px; margin-bottom: 14px;
    }
    .empty { color: var(--muted); font-size: 0.88rem; padding: 24px 0; text-align: center; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span class="logo"></span>
      <div>
        <h1>ClaimGuard</h1>
        <p>Nebius Token Factory (Nemotron 3.5 Super VL) + Tavily Live Evidence Verifier</p>
      </div>
    </div>
    <div style="display:flex;gap:8px;align-items:center;">
      <span class="pill">nvidia/Nemotron-3.5-Super-VL</span>
      <span id="modeBadge" class="pill ${initialMode === "LIVE" ? "live" : "demo"}">${initialMode}</span>
    </div>
  </header>

  <main>
    <section class="card">
      <h2>1. Paste AI-Generated Text or Pick a Sample</h2>
      <div class="samples" id="sampleButtons"></div>
      <textarea id="inputText" placeholder="Paste any AI-generated earnings summary, clinical brief, legal memo, or technical spec..."></textarea>
      <div class="actions">
        <span id="statusText" style="font-size:0.8rem;color:var(--muted);">Ready</span>
        <button id="verifyBtn" class="btn-primary">Verify Claims</button>
      </div>
    </section>

    <section class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h2 style="margin:0;">2. Verification Verdict &amp; Citations</h2>
        <div style="display:flex;gap:8px;">
          <button id="copyJsonBtn" class="btn-secondary" disabled>Copy JSON</button>
          <button id="downloadJsonBtn" class="btn-secondary" disabled>Export JSON</button>
        </div>
      </div>
      <div id="modeNotice" class="notice" style="display:none;"></div>
      <div class="metrics" id="metrics" style="display:none;">
        <div class="metric"><div class="label">Trust Score</div><div class="value" id="mScore">--</div></div>
        <div class="metric"><div class="label">Supported</div><div class="value" style="color:var(--ok-fg)" id="mSup">0</div></div>
        <div class="metric"><div class="label">Contradicted</div><div class="value" style="color:var(--bad-fg)" id="mCon">0</div></div>
        <div class="metric"><div class="label">Unsupported</div><div class="value" style="color:var(--warn-fg)" id="mUns">0</div></div>
      </div>
      <div id="results"><div class="empty">Select a sample or paste text and click <strong>Verify Claims</strong>.</div></div>
    </section>
  </main>

  <script>
    let samples = [];
    let activeSampleId = "";
    let lastReport = null;

    const sampleButtons = document.getElementById("sampleButtons");
    const inputText = document.getElementById("inputText");
    const verifyBtn = document.getElementById("verifyBtn");
    const statusText = document.getElementById("statusText");
    const resultsEl = document.getElementById("results");
    const metricsEl = document.getElementById("metrics");
    const modeNotice = document.getElementById("modeNotice");
    const modeBadge = document.getElementById("modeBadge");
    const copyJsonBtn = document.getElementById("copyJsonBtn");
    const downloadJsonBtn = document.getElementById("downloadJsonBtn");

    function esc(s) {
      return String(s || "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }

    async function loadSamples() {
      const res = await fetch("/api/samples");
      const data = await res.json();
      samples = data.samples || [];
      sampleButtons.innerHTML = "";
      for (const s of samples) {
        const btn = document.createElement("button");
        btn.className = "sample-btn";
        btn.textContent = s.domain;
        btn.title = s.title;
        btn.onclick = () => {
          activeSampleId = s.id;
          inputText.value = s.text;
          document.querySelectorAll(".sample-btn").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          statusText.textContent = "Loaded: " + s.title;
        };
        sampleButtons.appendChild(btn);
      }
      if (samples[0]) sampleButtons.firstChild.click();
    }

    function renderReport(report) {
      lastReport = report;
      copyJsonBtn.disabled = false;
      downloadJsonBtn.disabled = false;

      const isLive = report.mode === "LIVE";
      modeBadge.textContent = report.mode;
      modeBadge.className = "pill " + (isLive ? "live" : "demo");

      if (report.notice) {
        modeNotice.style.display = "block";
        modeNotice.textContent = report.notice;
      } else {
        modeNotice.style.display = "none";
      }

      metricsEl.style.display = "grid";
      document.getElementById("mScore").textContent = report.summary.trustScore + "/100 (" + report.summary.grade + ")";
      document.getElementById("mSup").textContent = report.summary.counts.SUPPORTED;
      document.getElementById("mCon").textContent = report.summary.counts.CONTRADICTED;
      document.getElementById("mUns").textContent = report.summary.counts.UNSUPPORTED;

      resultsEl.innerHTML = report.claims.map(c => {
        const sourcesHtml = (c.sources && c.sources.length)
          ? '<ul class="sources">' + c.sources.map(src =>
              '<li><a href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + esc(src.title || src.url) + '</a></li>'
            ).join("") + '</ul>'
          : '<div class="conf">No external sources attached.</div>';

        return '<div class="claim-card">' +
          '<div class="claim-top">' +
            '<span class="badge ' + esc(c.verdict) + '">' + esc(c.verdict) + '</span>' +
            '<span class="conf">Confidence: ' + esc(c.confidence) + '%</span>' +
          '</div>' +
          '<p class="claim-text">' + esc(c.claim) + '</p>' +
          '<p class="explain">' + esc(c.explanation) + '</p>' +
          (c.suggestedFix ? '<p class="fix">Fix: ' + esc(c.suggestedFix) + '</p>' : '') +
          sourcesHtml +
        '</div>';
      }).join("");
    }

    verifyBtn.onclick = async () => {
      verifyBtn.disabled = true;
      statusText.textContent = "Verifying claims...";
      try {
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: inputText.value, sampleId: activeSampleId }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Verification failed");
        renderReport(data);
        statusText.textContent = "Verified " + data.claims.length + " claims (" + data.mode + ")";
      } catch (err) {
        statusText.textContent = "Error: " + err.message;
      } finally {
        verifyBtn.disabled = false;
      }
    };

    copyJsonBtn.onclick = async () => {
      if (!lastReport) return;
      await navigator.clipboard.writeText(JSON.stringify(lastReport, null, 2));
      statusText.textContent = "JSON copied to clipboard";
    };

    downloadJsonBtn.onclick = () => {
      if (!lastReport) return;
      const blob = new Blob([JSON.stringify(lastReport, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "claimguard-report.json";
      a.click();
      URL.revokeObjectURL(a.href);
    };

    loadSamples();
  </script>
</body>
</html>`;
}

export function createDemoServer(configOverrides = {}) {
  const config = getConfig({ PORT: 8787, ...configOverrides });

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);

      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
        const html = renderHtml(config);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Length": Buffer.byteLength(html),
          "Cache-Control": "no-store",
        });
        res.end(html);
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/health") {
        sendJson(res, 200, {
          ok: true,
          mode: !config.demoMode && config.hasLiveKeys ? "LIVE" : "DEMO MODE",
          primaryModel: config.nebiusPrimaryModel,
          tavilyEnabled: Boolean(config.tavilyApiKey),
        });
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/samples") {
        sendJson(res, 200, {
          samples: DEMO_SAMPLES.map(({ id, domain, title, summary, text }) => ({
            id,
            domain,
            title,
            summary,
            text,
          })),
        });
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/verify") {
        const body = await readJsonBody(req);
        const report = await verifyDemoRequest(
          { text: body.text || "", sampleId: body.sampleId || "" },
          configOverrides
        );
        sendJson(res, 200, report);
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      sendJson(res, 400, { error: err?.message || "Bad request" });
    }
  });
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const port = Number(process.env.DEMO_PORT || process.env.PORT || 8787);
  const host = process.env.HOST || "127.0.0.1";
  const server = createDemoServer({ PORT: port, HOST: host });
  const cfg = getConfig({ PORT: port, HOST: host });
  const modeLabel = !cfg.demoMode && cfg.hasLiveKeys ? "LIVE" : "DEMO MODE";
  server.listen(port, host, () => {
    console.log(`ClaimGuard Demo Server running at http://${host}:${port} [${modeLabel}]`);
  });
}

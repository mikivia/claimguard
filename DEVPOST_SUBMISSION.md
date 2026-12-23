# ClaimGuard — Devpost Submission Draft

**Project Name:** ClaimGuard  
**Tagline:** Live Evidence & Multimodal Claim Verifier powered by Nebius Token Factory (NVIDIA Nemotron 3.5 Super VL) and Tavily  
**Repository:** https://github.com/mikivia/claimguard  
**License:** MIT (Zero runtime dependencies, Node.js >= 20)  

---

## Inspiration

LLMs write convincing earnings briefs, clinical summaries, legal memos, and technical READMEs in seconds — and quietly slip in fabricated numbers, deprecated API endpoints, or non-existent regulatory exemptions. Standard RAG only checks internal documents, while manual fact-checking does not scale. We built **ClaimGuard** so developers, teams, and CI/CD pipelines can verify atomic claims (in both text and architecture diagrams) against live authoritative web sources before anything ships.

## What it does

ClaimGuard takes any AI-generated document (and optionally an architecture diagram or screenshot) and runs a structured four-stage verification pipeline:

1. **Multimodal Claim Extraction:** Decomposes text and attached diagrams into atomic, checkable claims with severity tags and targeted web search queries.
2. **Live Web Evidence Retrieval:** Discovers authoritative primary sources and extracts clean markdown excerpts.
3. **Citation-Backed Adjudication:** Evaluates every atomic claim against the live evidence, outputting a clear verdict (`SUPPORTED` / `CONTRADICTED` / `UNSUPPORTED`, plus granular `VERIFIED` / `OUTDATED` / `CONTRADICTED` / `UNVERIFIED` in the full pipeline), confidence score, explanation, clickable citations, and a concrete fix.
4. **Trust Score & Gate Output:** Computes a deterministic 0–100 Trust Score, letter grade, JSON/Markdown export, and CI/CD exit code (`--fail-on contradicted`).

ClaimGuard ships with a **zero-dependency local web demo** (`npm run demo` on `http://127.0.0.1:8787`) featuring 3 high-impact domain presets (Finance/Earnings, Medical/Clinical, Legal/Regulatory), automatic live/offline `DEMO MODE` detection, and one-click JSON export — plus a full CLI and REST API.

## How we built it

- **Direct Nebius Token Factory Integration:** Calls `https://api.tokenfactory.nebius.com/v1/chat/completions` directly via Node.js native `fetch` (zero third-party routers, wrappers, or npm runtime dependencies).
- **NVIDIA `nvidia/Nemotron-3.5-Super-VL`:** Used as the primary multimodal reasoning and adjudication model (121B, 1M context, text + image input) for both atomic claim extraction and evidence-grounded verdict generation, with optional adversarial cross-checking via `deepseek-ai/DeepSeek-R1-0528`.
- **Tavily `/search` & `/extract`:** Combines `POST https://api.tavily.com/search` (`search_depth: "advanced"`) to find authoritative primary documentation (SEC filings, FDA/NEJM, EUR-Lex, vendor docs) with `POST https://api.tavily.com/extract` (`format: "markdown"`) to pull clean source excerpts for citation-backed adjudication.
- **Zero-Dependency Architecture:** Pure ES modules on Node.js >= 20 with built-in `node:http` server, `node:test` automated test suite, and a self-contained dark-mode single-page demo UI.

## Challenges we ran into

- **Strict Structured Output Parsing:** Reasoning models occasionally wrap JSON in `<think>` blocks or markdown fences. We built a resilient `extractJson` parser and deterministic status/severity normalizer so downstream scoring never breaks.
- **Evidence Quality vs. Noise:** Raw search snippets are often too short to verify specific figures or effective dates. Pairing Tavily `/search` with Tavily `/extract` (markdown mode) resolved truncated-snippet ambiguity.
- **Reproducible Offline Judging:** Judges and reviewers need to test the UX immediately even before configuring API keys, without ever mistaking simulated output for live inference. We added explicit `DEMO MODE` vs `LIVE` badging and automatic environment-key detection.

## Accomplishments that we're proud of

- **Zero runtime dependencies:** Clone and run `npm run demo` or `npm test` immediately on Node 20+ with no `npm install` step.
- **True multimodal + live-web verification:** Catches both text hallucinations and diagram-vs-text mismatches using `nvidia/Nemotron-3.5-Super-VL` + Tavily `/search` & `/extract`.
- **Actionable CI/CD & Demo UX:** Works identically as a sleek dark-mode web demo, REST API, and GitHub Actions release gate.

## What's next for ClaimGuard

- GitHub Action marketplace release for automated PR documentation & RFC fact-checking.
- Domain-specific source allowlists (SEC EDGAR, PubMed/FDA, EUR-Lex, official vendor docs) for regulated industries.
- Batch PDF and slide-deck visual claim verification using `nvidia/Nemotron-3.5-Super-VL`.

---

## 2:30 Demo Video Script

- **0:00 – 0:25 | The Hook (Problem):**  
  Show an AI-generated Q3 earnings summary that looks polished at a glance — then highlight the silent hallucination ("Data Center revenue of $48.2B" when total revenue is $35.1B, plus a fabricated $120B ECB contract). Explain that ClaimGuard catches these automatically before they ship.
- **0:25 – 0:55 | Architecture (Nebius + NVIDIA + Tavily):**  
  Show the 4-stage pipeline diagram in `README.md`: direct calls to Nebius Token Factory running `nvidia/Nemotron-3.5-Super-VL` for multimodal claim extraction & adjudication, paired with Tavily `/search` + `/extract` for live primary-source evidence. Highlight zero runtime dependencies.
- **0:55 – 1:45 | Live Demo UI (`npm run demo` on `127.0.0.1:8787`):**  
  Run `npm run demo`, open `http://127.0.0.1:8787`. Click **Finance / Earnings** -> hit **Verify Claims** -> point out the Trust Score, `SUPPORTED` / `CONTRADICTED` / `UNSUPPORTED` badges, confidence scores, clickable citations, and suggested fixes. Switch to **Legal / Regulatory** (EU AI Act) and click **Export JSON**.
- **1:45 – 2:15 | CLI & CI/CD Gate:**  
  In the terminal, run `npm test` (all tests green in <1s) and show `node src/cli.js --preset outdated-nebius-readme --fail-on contradicted` returning exit code `2` to block hallucinated docs in CI.
- **2:15 – 2:30 | Wrap-Up:**  
  Recap: ClaimGuard — MIT-licensed, zero-dependency live claim verification built on Nebius Token Factory (`nvidia/Nemotron-3.5-Super-VL`) and Tavily `/search` + `/extract`. Link to `https://github.com/mikivia/claimguard`.

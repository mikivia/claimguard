# ClaimGuard — Live Evidence & Multimodal Technical Spec Verifier

**Built for the Nebius AI Builder Hackathon** | MIT Licensed | Zero Runtime Dependencies (Node.js >= 20)

ClaimGuard audits technical documentation, READMEs, RFCs, AI-generated specs, and **architecture diagrams** against live authoritative web sources — catching hallucinated API endpoints, deprecated SDK patterns, wrong model pricing/context limits, and diagram-vs-text mismatches before they ship.

---

## Hackathon Track Alignment

| Track / Prize | How ClaimGuard Integrates It |
|---|---|
| **Main Track (Nebius Token Factory)** | Calls `https://api.tokenfactory.nebius.com/v1/chat/completions` **directly** via native `fetch` (zero third-party routers or proxies). |
| **Best Use of NVIDIA (`Nemotron 3.5 Super VL`)** | Primary reasoning & multimodal vision-language model: `nvidia/Nemotron-3.5-Super-VL` hosted on Nebius Token Factory (121B, 1M context, text + image input, structured JSON output). Extracts claims from both text and attached architecture diagrams, then adjudicates them against live evidence. |
| **Best Use of Tavily** | Uses **both** Tavily `POST https://api.tavily.com/search` (`search_depth: "advanced"`) to discover primary vendor documentation and `POST https://api.tavily.com/extract` (`format: "markdown"`) to pull clean source excerpts for citation-backed adjudication. |

---

## Architecture

```text
  [Technical Doc / README / RFC]  +  [Optional Architecture Diagram (PNG/JPG/SVG)]
                 |
                 v
  +-------------------------------------------------------------------+
  | Stage 1: Multimodal Claim Extraction                              |
  | -> Direct POST https://api.tokenfactory.nebius.com/v1/chat/completions
  |    Model: nvidia/Nemotron-3.5-Super-VL                            |
  +-------------------------------------------------------------------+
                 |  Atomic claims + severity + targeted search queries
                 v
  +-------------------------------------------------------------------+
  | Stage 2: Live Web Evidence Layer                                  |
  | -> POST https://api.tavily.com/search   (authoritative discovery) |
  | -> POST https://api.tavily.com/extract  (clean markdown excerpts) |
  +-------------------------------------------------------------------+
                 |  Live citations & extracted source chunks
                 v
  +-------------------------------------------------------------------+
  | Stage 3: Evidence-Grounded Adjudication                           |
  | -> Direct POST https://api.tokenfactory.nebius.com/v1/chat/completions
  |    Model: nvidia/Nemotron-3.5-Super-VL                            |
  |    Outputs: VERIFIED | OUTDATED | CONTRADICTED | UNVERIFIED + Fix |
  +-------------------------------------------------------------------+
                 |
                 v
  +-------------------------------------------------------------------+
  | Stage 4: Adversarial Cross-Check & Trust Score                    |
  | -> Direct POST https://api.tokenfactory.nebius.com/v1/chat/completions
  |    Model: deepseek-ai/DeepSeek-R1-0528 (optional toggle)          |
  |    Outputs: Trust Score (0-100), Grade, CI Exit Code, MD/JSON     |
  +-------------------------------------------------------------------+
```

---

## Quickstart (Zero Dependencies)

Requires **Node.js 20+**. No `npm install` or build step required.

### 1. Run Immediately in Deterministic Demo Mode (No API Keys)
```bash
npm run demo
# Open http://127.0.0.1:3080
```

### 2. Run Live with Nebius Token Factory + Tavily Builder Credits
```bash
cp .env.example .env
# Add your keys to .env:
#   NEBIUS_API_KEY=...
#   TAVILY_API_KEY=tvly-...
#   DEMO_MODE=false

npm start
# Open http://127.0.0.1:3080
```

### 3. CLI & CI/CD Gate Usage
```bash
# Audit a README in demo mode
node src/cli.js examples/outdated-ai-sdk-readme.md --demo

# Audit with an attached architecture diagram (multimodal Nemotron 3.5 Super VL)
node src/cli.js examples/outdated-ai-sdk-readme.md --image examples/architecture-diagram.svg --demo

# Export Markdown report
node src/cli.js --preset outdated-nebius-readme --demo --markdown

# Fail CI pipeline (exit code 2) if any CONTRADICTED or OUTDATED claim is detected
node src/cli.js examples/outdated-ai-sdk-readme.md --demo --fail-on outdated
```

---

## REST API

- `GET /api/health` — Active mode (`demo` / `live`), configured Nebius models, and direct API endpoints.
- `GET /api/presets` — Built-in verification presets.
- `POST /api/verify` — Run 4-stage verification:
  ```json
  {
    "document": "Markdown or technical spec text",
    "imageDataUrl": "data:image/png;base64,... (optional)",
    "enableCritic": true,
    "demoMode": false
  }
  ```
- `POST /api/report/markdown` — Convert a verification JSON response into a formatted Markdown report.

---

## Testing

```bash
npm test
```

Covers:
- Deterministic Trust Score, severity weighting, cost telemetry, and reasoning-model JSON extraction (`tests/scoring.test.js`).
- End-to-end 4-stage pipeline in both Demo Mode and mocked Live Mode verifying exact Nebius Token Factory URLs, Authorization headers, multimodal `image_url` payloads, and Tavily `/search` + `/extract` calls (`tests/pipeline.test.js`).
- HTTP server REST API and static frontend endpoints (`tests/server.test.js`).
- CLI flags, presets, Markdown/JSON output, and CI exit codes (`tests/cli.test.js`).

---

## License

MIT License — see [LICENSE](./LICENSE).

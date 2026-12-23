#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { getConfig } from "./config.js";
import { DEMO_PRESETS } from "./engine/demoFixtures.js";
import { formatMarkdownReport, runVerificationPipeline } from "./engine/pipeline.js";

function parseArgs(argv) {
  const opts = {
    file: null,
    image: null,
    preset: null,
    demo: null,
    json: false,
    markdown: false,
    noCritic: false,
    failOn: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") opts.help = true;
    else if (arg === "--demo") opts.demo = true;
    else if (arg === "--live") opts.demo = false;
    else if (arg === "--json") opts.json = true;
    else if (arg === "--markdown") opts.markdown = true;
    else if (arg === "--no-critic") opts.noCritic = true;
    else if (arg === "--preset" && argv[i + 1]) opts.preset = argv[++i];
    else if (arg === "--image" && argv[i + 1]) opts.image = argv[++i];
    else if (arg === "--fail-on" && argv[i + 1]) opts.failOn = argv[++i].toLowerCase();
    else if (!arg.startsWith("-") && !opts.file) opts.file = arg;
  }
  return opts;
}

function printHelp() {
  console.log(`ClaimGuard CLI — Live Evidence & Multimodal Spec Verifier (Nebius Token Factory + Tavily)

Usage:
  node src/cli.js <file.md> [options]
  node src/cli.js --preset outdated-nebius-readme --demo

Options:
  --preset <id>      Run a built-in demo preset (${DEMO_PRESETS.map((p) => p.id).join(", ")})
  --image <path>     Attach an architecture diagram/screenshot (PNG/JPG/SVG) for Nemotron 3.5 Super VL
  --demo             Force deterministic demo mode (no API keys required)
  --live             Force live Nebius Token Factory + Tavily API calls
  --no-critic        Skip secondary DeepSeek-R1 cross-check pass
  --json             Output raw JSON report
  --markdown         Output Markdown report
  --fail-on <level>  Exit with code 2 for CI pipelines: 'contradicted' or 'outdated'
  -h, --help         Show this help
`);
}

function loadImageAsDataUrl(imagePath) {
  const abs = path.resolve(imagePath);
  const ext = path.extname(abs).toLowerCase();
  const mime =
    ext === ".png" ? "image/png" :
    ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
    ext === ".webp" ? "image/webp" :
    ext === ".svg" ? "image/svg+xml" : "application/octet-stream";
  const b64 = fs.readFileSync(abs).toString("base64");
  return `data:${mime};base64,${b64}`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  let document = "";
  let presetId = opts.preset;
  if (opts.preset) {
    const found = DEMO_PRESETS.find((p) => p.id === opts.preset);
    if (!found) {
      console.error(`Unknown preset: ${opts.preset}. Available: ${DEMO_PRESETS.map((p) => p.id).join(", ")}`);
      process.exit(1);
    }
    document = found.document;
  } else if (opts.file) {
    document = fs.readFileSync(path.resolve(opts.file), "utf8");
  } else {
    printHelp();
    process.exit(1);
  }

  const imageDataUrl = opts.image ? loadImageAsDataUrl(opts.image) : null;
  const config = getConfig();
  const result = await runVerificationPipeline(
    {
      document,
      imageDataUrl,
      presetId,
      demoMode: opts.demo,
      enableCritic: !opts.noCritic,
    },
    config
  );

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (opts.markdown) {
    console.log(formatMarkdownReport(result));
  } else {
    console.log(`ClaimGuard (${result.mode.toUpperCase()}) — Trust Score: ${result.summary.trustScore}/100 (Grade ${result.summary.grade})`);
    console.log(`Primary: ${result.models.primary} | Critic: ${result.models.critic || "disabled"}`);
    console.log(`Counts: VERIFIED=${result.summary.counts.VERIFIED} OUTDATED=${result.summary.counts.OUTDATED} CONTRADICTED=${result.summary.counts.CONTRADICTED} UNVERIFIED=${result.summary.counts.UNVERIFIED}\n`);
    for (const v of result.verdicts) {
      console.log(`[${v.status}] ${v.id} (${v.severity}) — ${v.claim}`);
      console.log(`  -> ${v.explanation}`);
      if (v.suggestedFix) console.log(`  FIX: ${v.suggestedFix}`);
    }
  }

  if (opts.failOn === "contradicted" && result.summary.counts.CONTRADICTED > 0) {
    process.exit(2);
  }
  if (
    opts.failOn === "outdated" &&
    (result.summary.counts.CONTRADICTED > 0 || result.summary.counts.OUTDATED > 0)
  ) {
    process.exit(2);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});

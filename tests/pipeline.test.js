import test from "node:test";
import assert from "node:assert/strict";
import { getConfig } from "../src/config.js";
import { DEMO_PRESETS } from "../src/engine/demoFixtures.js";
import { formatMarkdownReport, runVerificationPipeline } from "../src/engine/pipeline.js";

test("pipeline runs deterministically in demo mode for built-in preset", async () => {
  const config = getConfig({ DEMO_MODE: "true" });
  const result = await runVerificationPipeline(
    {
      document: DEMO_PRESETS[0].document,
      presetId: DEMO_PRESETS[0].id,
      enableCritic: true,
    },
    config
  );

  assert.equal(result.mode, "demo");
  assert.equal(result.verdicts.length, 5);
  assert.equal(result.summary.counts.OUTDATED, 1);
  assert.equal(result.summary.counts.CONTRADICTED, 2);
  assert.equal(result.summary.counts.VERIFIED, 2);
  assert.equal(result.summary.releaseReady, false);
  assert.equal(result.models.primary, "nvidia/Nemotron-3.5-Super-VL");
  assert.equal(result.models.critic, "deepseek-ai/DeepSeek-R1-0528");

  const md = formatMarkdownReport(result);
  assert.match(md, /# ClaimGuard Verification Report/);
  assert.match(md, /nvidia\/Nemotron-3\.5-Super-VL/);
});

test("pipeline in live mode calls direct Nebius Token Factory & Tavily /search + /extract with multimodal payload", async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsedBody = JSON.parse(init.body);
    calls.push({ url, headers: init.headers, body: parsedBody });

    if (url === "https://api.tokenfactory.nebius.com/v1/chat/completions") {
      const callIndex = calls.filter((c) => c.url === url).length;
      if (callIndex === 1) {
        return new Response(
          JSON.stringify({
            model: "nvidia/Nemotron-3.5-Super-VL",
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      {
                        id: "C1",
                        claim: "Nebius endpoint is api.studio.nebius.com",
                        category: "api-endpoint",
                        severity: "high",
                        searchQuery: "Nebius Token Factory API base URL",
                      },
                    ],
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 400, completion_tokens: 120, total_tokens: 520 },
          }),
          { status: 200 }
        );
      }
      if (callIndex === 2) {
        return new Response(
          JSON.stringify({
            model: "nvidia/Nemotron-3.5-Super-VL",
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    verdicts: [
                      {
                        id: "C1",
                        status: "OUTDATED",
                        confidence: 97,
                        explanation: "Current URL is https://api.tokenfactory.nebius.com/v1/",
                        suggestedFix: "Use https://api.tokenfactory.nebius.com/v1/",
                        citations: [
                          {
                            title: "Nebius Quickstart",
                            url: "https://docs.tokenfactory.nebius.com/quickstart",
                            excerpt: "https://api.tokenfactory.nebius.com/v1/",
                          },
                        ],
                      },
                    ],
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 600, completion_tokens: 180, total_tokens: 780 },
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          model: "deepseek-ai/DeepSeek-R1-0528",
          choices: [
            {
              message: {
                content:
                  '<think>Checking citation</think>{"reviews":[{"id":"C1","agrees":true,"note":"Matches official quickstart."}]}',
              },
            },
          ],
          usage: { prompt_tokens: 300, completion_tokens: 80, total_tokens: 380 },
        }),
        { status: 200 }
      );
    }

    if (url === "https://api.tavily.com/search") {
      return new Response(
        JSON.stringify({
          results: [
            {
              title: "Nebius Quickstart",
              url: "https://docs.tokenfactory.nebius.com/quickstart",
              content: "base_url='https://api.tokenfactory.nebius.com/v1/'",
              score: 0.99,
            },
          ],
        }),
        { status: 200 }
      );
    }

    if (url === "https://api.tavily.com/extract") {
      return new Response(
        JSON.stringify({
          results: [
            {
              url: "https://docs.tokenfactory.nebius.com/quickstart",
              raw_content: "Use https://api.tokenfactory.nebius.com/v1/ with NEBIUS_API_KEY",
            },
          ],
          failed_results: [],
        }),
        { status: 200 }
      );
    }

    return new Response("Not found", { status: 404 });
  };

  const config = getConfig({
    NEBIUS_API_KEY: "test-nebius-key",
    TAVILY_API_KEY: "tvly-test-key",
    DEMO_MODE: "false",
  });

  const result = await runVerificationPipeline(
    {
      document: "Use https://api.studio.nebius.com/v1/ for Nebius inference.",
      imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
      enableCritic: true,
      demoMode: false,
    },
    config,
    { fetchImpl: mockFetch }
  );

  assert.equal(result.mode, "live");
  assert.equal(result.verdicts.length, 1);
  assert.equal(result.verdicts[0].status, "OUTDATED");
  assert.equal(result.verdicts[0].criticReview.agrees, true);
  assert.equal(result.telemetry.nebiusCalls, 3);
  assert.equal(result.telemetry.tavilySearchCalls, 1);
  assert.equal(result.telemetry.tavilyExtractCalls, 1);
  assert.equal(result.telemetry.multimodalInput, true);

  // Verify direct Nebius Token Factory endpoint and multimodal image block
  const firstNebiusCall = calls[0];
  assert.equal(firstNebiusCall.url, "https://api.tokenfactory.nebius.com/v1/chat/completions");
  assert.equal(firstNebiusCall.headers.Authorization, "Bearer test-nebius-key");
  assert.equal(firstNebiusCall.body.model, "nvidia/Nemotron-3.5-Super-VL");
  assert.equal(Array.isArray(firstNebiusCall.body.messages[1].content), true);
  assert.equal(firstNebiusCall.body.messages[1].content[1].type, "image_url");

  // Verify Tavily /search and /extract were both called with Bearer auth
  const tavilySearch = calls.find((c) => c.url === "https://api.tavily.com/search");
  const tavilyExtract = calls.find((c) => c.url === "https://api.tavily.com/extract");
  assert.ok(tavilySearch);
  assert.ok(tavilyExtract);
  assert.equal(tavilySearch.headers.Authorization, "Bearer tvly-test-key");
  assert.equal(tavilyExtract.headers.Authorization, "Bearer tvly-test-key");
});

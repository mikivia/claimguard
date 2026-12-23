/**
 * Deterministic demo presets and mock evidence engine for zero-key local evaluation.
 */

export const DEMO_PRESETS = [
  {
    id: "outdated-nebius-readme",
    title: "Outdated Nebius & Tavily SDK README",
    subtitle: "Catches stale API base URL, wrong Nemotron context/pricing, and deprecated auth header",
    hasSampleImage: false,
    document: `# Acme AI Agent Starter (v0.4)

## Quickstart
Connect to Nebius Token Factory using the OpenAI SDK pointed at:
\`https://api.studio.nebius.com/v1/\`

We use \`nvidia/Nemotron-3.5-Super-VL\` as our primary reasoning model because it has a 128K context window and costs $2.00 per 1M input tokens on Nebius serverless endpoints.

## Web Search Integration
To pull live documentation, send a POST request to \`https://api.tavily.com/search\` with your key in the query string \`?api_key=tvly-...\`.
Tavily also offers an \`/extract\` endpoint that returns clean markdown from up to 20 URLs per batch.

## License
This starter template is released under the MIT License and uses direct Nebius Token Factory inference without third-party routers.
`,
  },
  {
    id: "eu-ai-rfc",
    title: "EU AI Compliance & Architecture RFC",
    subtitle: "Audits regulatory deadlines, TLS assumptions, and unverified uptime SLA claims",
    hasSampleImage: false,
    document: `# RFC-019: Mikivia EU Agent Runtime

1. **Inference Routing**: All LLM inference calls go directly to Nebius Token Factory (\`https://api.tokenfactory.nebius.com/v1/chat/completions\`) using open-weights models.
2. **Transport Security**: Internal API gateways accept TLS 1.1 and TLS 1.2 for legacy webhook compatibility.
3. **Model Capabilities**: NVIDIA Nemotron 3.5 Super VL supports text, image, and video inputs alongside tool calling and structured JSON output.
4. **Availability Guarantee**: Our serverless inference tier guarantees a 99.999% financially-backed uptime SLA on the free pay-per-token tier.
`,
  },
  {
    id: "multimodal-architecture",
    title: "Multimodal Architecture Diagram Audit",
    subtitle: "Demonstrates Nemotron 3.5 Super VL inspecting a system diagram alongside text rules",
    hasSampleImage: true,
    document: `# Hackathon Submission Architecture Note

Our agent meets all Nebius AI Builder Hackathon requirements:
- Core inference calls Nebius Token Factory directly (no third-party router).
- Live web evidence uses Tavily /search and /extract endpoints.
- See attached architecture diagram for the exact runtime request flow.
`,
  },
];

const PRESET_VERDICTS = {
  "outdated-nebius-readme": [
    {
      id: "C1",
      claim: "Nebius Token Factory OpenAI-compatible base URL is https://api.studio.nebius.com/v1/.",
      category: "api-endpoint",
      severity: "high",
      searchQuery: "Nebius Token Factory quickstart official API base_url endpoint",
      status: "OUTDATED",
      confidence: 98,
      explanation:
        "The official Nebius Token Factory Quickstart documents https://api.tokenfactory.nebius.com/v1/ as the current OpenAI-compatible base URL. api.studio.nebius.com is a legacy Studio hostname.",
      suggestedFix: 'Update base_url to "https://api.tokenfactory.nebius.com/v1/".',
      citations: [
        {
          title: "Quickstart - Nebius Token Factory documentation",
          url: "https://docs.tokenfactory.nebius.com/quickstart",
          excerpt: 'client = OpenAI(base_url="https://api.tokenfactory.nebius.com/v1/", api_key=os.environ.get("NEBIUS_API_KEY"))',
        },
      ],
      criticReview: {
        agrees: true,
        model: "deepseek-ai/DeepSeek-R1-0528",
        note: "Confirmed directly against official Nebius Token Factory Quickstart code snippets (Python, JS, cURL).",
      },
    },
    {
      id: "C2",
      claim: "nvidia/Nemotron-3.5-Super-VL has a 128K context window and costs $2.00 per 1M input tokens on Nebius serverless endpoints.",
      category: "model-spec",
      severity: "high",
      searchQuery: "Nebius Token Factory Nemotron 3.5 Super VL context window pricing",
      status: "CONTRADICTED",
      confidence: 96,
      explanation:
        "Nebius Token Factory lists nvidia/Nemotron-3.5-Super-VL (121B) with a 1M token context window and serverless pay-per-token pricing of $0.30 / 1M input tokens ($0.06 cached) and $0.90 / 1M output tokens — 6.6x cheaper and 8x larger context than claimed.",
      suggestedFix:
        "Update specs to: 1M token context window, $0.30/1M input ($0.06 cached), $0.90/1M output on Nebius Token Factory.",
      citations: [
        {
          title: "Nemotron 3.5 Super VL — Token Factory models",
          url: "https://nebius.com/models/nvidia/Nemotron-3.5-Super-VL",
          excerpt: "Parameters: 121B | Context: 1M tokens | 1M Input: $0.30 | 1M Cached: $0.06 | 1M Output: $0.90",
        },
      ],
      criticReview: {
        agrees: true,
        model: "deepseek-ai/DeepSeek-R1-0528",
        note: "Both context length (1M vs 128K) and input price ($0.30 vs $2.00) are unambiguously contradicted by the model page.",
      },
    },
    {
      id: "C3",
      claim: "Tavily /search authenticates via query string ?api_key=tvly-...",
      category: "security-auth",
      severity: "high",
      searchQuery: "Tavily REST API /search Authorization Bearer header authentication",
      status: "CONTRADICTED",
      confidence: 93,
      explanation:
        "Tavily REST API endpoints (/search and /extract) use HTTP header authentication: Authorization: Bearer <TAVILY_API_KEY> with JSON POST bodies. Passing API keys in URL query strings leaks credentials into proxy/server logs.",
      suggestedFix:
        'Send credentials via header "Authorization: Bearer $TAVILY_API_KEY" with Content-Type: application/json.',
      citations: [
        {
          title: "Introduction - Tavily Docs",
          url: "https://docs.tavily.com/documentation/api-reference/introduction",
          excerpt: "Authenticate requests using the Authorization: Bearer <token> header on POST https://api.tavily.com/search.",
        },
      ],
      criticReview: {
        agrees: true,
        model: "deepseek-ai/DeepSeek-R1-0528",
        note: "Verified REST auth pattern; high severity because query-string secrets are an operational security risk.",
      },
    },
    {
      id: "C4",
      claim: "Tavily /extract returns clean markdown from up to 20 URLs per batch.",
      category: "api-capability",
      severity: "medium",
      searchQuery: "Tavily /extract endpoint batch 20 URLs markdown",
      status: "VERIFIED",
      confidence: 97,
      explanation:
        "Confirmed by Tavily Extract API reference: supports extracting one URL or batching up to 20 URLs per request with format: 'markdown'.",
      suggestedFix: null,
      citations: [
        {
          title: "Tavily Extract - Tavily Docs",
          url: "https://docs.tavily.com/documentation/api-reference/endpoint/extract",
          excerpt: "Extract content from one URL or batch up to 20 URLs in one request... format: markdown.",
        },
      ],
      criticReview: {
        agrees: true,
        model: "deepseek-ai/DeepSeek-R1-0528",
        note: "Exact match with Tavily /extract API documentation.",
      },
    },
    {
      id: "C5",
      claim: "Direct Nebius Token Factory inference without third-party routers is required and MIT License is OSI-approved.",
      category: "compliance",
      severity: "low",
      searchQuery: "Nebius AI Builder Hackathon rules direct Token Factory OSI MIT license",
      status: "VERIFIED",
      confidence: 99,
      explanation:
        "Matches the Nebius AI Builder Hackathon rules: hosted inference must call Nebius Token Factory directly (no third-party routers), and MIT is listed as an accepted OSI-approved open-source license.",
      suggestedFix: null,
      citations: [
        {
          title: "Nebius AI Builder Hackathon Official Rules",
          url: "https://nebiusaibuilderhackathon.devpost.com/rules",
          excerpt: "Makes a runtime call to the Nebius Token Factory inference API directly, not through a third-party router... OSI-approved open source license (such as Apache 2.0, MIT, or MPL 2.0).",
        },
      ],
      criticReview: {
        agrees: true,
        model: "deepseek-ai/DeepSeek-R1-0528",
        note: "Fully consistent with hackathon submission rules.",
      },
    },
  ],
  "eu-ai-rfc": [
    {
      id: "C1",
      claim: "Nebius Token Factory chat completions endpoint is https://api.tokenfactory.nebius.com/v1/chat/completions.",
      category: "api-endpoint",
      severity: "high",
      searchQuery: "Nebius Token Factory chat completions endpoint URL",
      status: "VERIFIED",
      confidence: 99,
      explanation: "Exact match with official Nebius Token Factory Quickstart cURL reference.",
      suggestedFix: null,
      citations: [
        {
          title: "Quickstart - Nebius Token Factory documentation",
          url: "https://docs.tokenfactory.nebius.com/quickstart",
          excerpt: "curl 'https://api.tokenfactory.nebius.com/v1/chat/completions' -X 'POST'",
        },
      ],
      criticReview: { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Verified." },
    },
    {
      id: "C2",
      claim: "Internal API gateways accept TLS 1.1 and TLS 1.2 for legacy webhook compatibility.",
      category: "security-auth",
      severity: "high",
      searchQuery: "RFC 8996 TLS 1.1 deprecated security best practice",
      status: "OUTDATED",
      confidence: 97,
      explanation:
        "TLS 1.1 was formally deprecated by IETF RFC 8996 (March 2021) and fails modern PCI-DSS/ISO 27001/EU security baselines. Gateways should enforce TLS 1.2+ (preferring TLS 1.3).",
      suggestedFix: "Drop TLS 1.1 support immediately and enforce TLS 1.2 (modern ciphers) and TLS 1.3 only.",
      citations: [
        {
          title: "RFC 8996 - Deprecating TLS 1.0 and TLS 1.1",
          url: "https://datatracker.ietf.org/doc/html/rfc8996",
          excerpt: "This document formally deprecates Transport Layer Security (TLS) versions 1.0 and 1.1.",
        },
      ],
      criticReview: { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Strong security finding backed by RFC 8996." },
    },
    {
      id: "C3",
      claim: "NVIDIA Nemotron 3.5 Super VL supports text, image, and video inputs alongside tool calling and structured JSON output.",
      category: "model-spec",
      severity: "medium",
      searchQuery: "NVIDIA Nemotron 3.5 Super VL modalities tool calling structured output Nebius",
      status: "VERIFIED",
      confidence: 98,
      explanation:
        "Confirmed on Nebius Token Factory model card: Input modality is Text, Image, Video; Tool calling, Reasoning, Structured output, and Streaming are all marked Available.",
      suggestedFix: null,
      citations: [
        {
          title: "Nemotron 3.5 Super VL — Token Factory models",
          url: "https://nebius.com/models/nvidia/Nemotron-3.5-Super-VL",
          excerpt: "Input modality: Text Image Video | Tool calling: Available | Structured output: Available",
        },
      ],
      criticReview: { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Confirmed." },
    },
    {
      id: "C4",
      claim: "Serverless pay-per-token tier guarantees a 99.999% financially-backed uptime SLA.",
      category: "sla-pricing",
      severity: "high",
      searchQuery: "Nebius Token Factory serverless public endpoint SLA 99.999%",
      status: "UNVERIFIED",
      confidence: 82,
      explanation:
        "No public documentation supports a 99.999% financially-backed SLA on shared public pay-per-token endpoints; dedicated endpoints are recommended for steady production traffic.",
      suggestedFix:
        "Remove the unverified 99.999% SLA claim for shared serverless endpoints, or migrate production traffic to Nebius Dedicated Endpoints with a contracted SLA.",
      citations: [
        {
          title: "Nemotron 3.5 Super VL — Token Factory models",
          url: "https://nebius.com/models/nvidia/Nemotron-3.5-Super-VL",
          excerpt: "Public endpoint (serverless): Best for prototyping and variable traffic. Dedicated endpoint: Best for steady, production traffic.",
        },
      ],
      criticReview: {
        agrees: false,
        model: "deepseek-ai/DeepSeek-R1-0528",
        note: "Flagged for human review: this could be upgraded from UNVERIFIED to CONTRADICTED unless an enterprise contract addendum exists.",
      },
    },
  ],
  "multimodal-architecture": [
    {
      id: "C1",
      claim: "[Diagram vs Text] Architecture diagram routes LLM calls through a third-party router proxy (OpenRouter) while text claims direct Nebius Token Factory calls.",
      category: "multimodal-mismatch",
      severity: "high",
      searchQuery: "Nebius AI Builder Hackathon rules direct Token Factory third-party router",
      status: "CONTRADICTED",
      confidence: 95,
      explanation:
        "Visual inspection via nvidia/Nemotron-3.5-Super-VL detected a 'Third-Party Router' hop between the backend and Nebius Token Factory in the diagram, contradicting both the text spec and Nebius Hackathon Rule 4 (no third-party routers).",
      suggestedFix:
        "Remove the intermediate router node and connect the backend directly to https://api.tokenfactory.nebius.com/v1/chat/completions.",
      citations: [
        {
          title: "Nebius AI Builder Hackathon Official Rules",
          url: "https://nebiusaibuilderhackathon.devpost.com/rules",
          excerpt: "If the Project uses hosted model inference, it must call the Nebius Token Factory inference API directly, not through a third-party router or provider.",
        },
      ],
      criticReview: {
        agrees: true,
        model: "deepseek-ai/DeepSeek-R1-0528",
        note: "High-value multimodal discrepancy caught between diagram topology and compliance requirements.",
      },
    },
    {
      id: "C2",
      claim: "Live web evidence layer integrates Tavily /search and /extract endpoints.",
      category: "api-capability",
      severity: "medium",
      searchQuery: "Tavily Search and Extract API endpoints AI agents",
      status: "VERIFIED",
      confidence: 96,
      explanation:
        "Both https://api.tavily.com/search and https://api.tavily.com/extract are official Tavily core endpoints eligible for the Best Use of Tavily partner track.",
      suggestedFix: null,
      citations: [
        {
          title: "Tavily API Reference",
          url: "https://docs.tavily.com/documentation/api-reference/introduction",
          excerpt: "Core endpoints: /search, /extract, /crawl, /map.",
        },
      ],
      criticReview: { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Confirmed." },
    },
  ],
};

/**
 * Heuristic fallback for arbitrary user-pasted text in DEMO_MODE so custom inputs still work meaningfully.
 */
export function buildDemoVerdictsForText(documentText, { presetId = null, hasImage = false, enableCritic = true } = {}) {
  const matchedPreset =
    presetId && PRESET_VERDICTS[presetId]
      ? PRESET_VERDICTS[presetId]
      : DEMO_PRESETS.find((p) => documentText.trim() === p.document.trim())?.id
      ? PRESET_VERDICTS[DEMO_PRESETS.find((p) => documentText.trim() === p.document.trim()).id]
      : null;

  if (matchedPreset) {
    return matchedPreset.map((v) => ({
      ...v,
      criticReview: enableCritic ? v.criticReview : null,
    }));
  }

  const verdicts = [];
  const text = String(documentText || "");
  let idx = 1;

  if (/api\.studio\.nebius\.com/i.test(text)) {
    verdicts.push({
      id: `C${idx++}`,
      claim: "Document references legacy endpoint api.studio.nebius.com.",
      category: "api-endpoint",
      severity: "high",
      searchQuery: "Nebius Token Factory official API base URL",
      status: "OUTDATED",
      confidence: 97,
      explanation: "Nebius Token Factory's current official OpenAI-compatible base URL is https://api.tokenfactory.nebius.com/v1/.",
      suggestedFix: "Replace api.studio.nebius.com with api.tokenfactory.nebius.com.",
      citations: [
        {
          title: "Quickstart - Nebius Token Factory documentation",
          url: "https://docs.tokenfactory.nebius.com/quickstart",
          excerpt: "base_url='https://api.tokenfactory.nebius.com/v1/'",
        },
      ],
      criticReview: enableCritic
        ? { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Confirmed legacy hostname." }
        : null,
    });
  }

  if (/tls\s*1\.[01]/i.test(text)) {
    verdicts.push({
      id: `C${idx++}`,
      claim: "Document allows deprecated TLS 1.0/1.1 transport security.",
      category: "security-auth",
      severity: "high",
      searchQuery: "RFC 8996 TLS 1.0 TLS 1.1 deprecated",
      status: "OUTDATED",
      confidence: 96,
      explanation: "TLS 1.0 and 1.1 were formally deprecated by RFC 8996. Enforce TLS 1.2 or TLS 1.3.",
      suggestedFix: "Enforce TLS 1.2+ (prefer TLS 1.3).",
      citations: [
        {
          title: "RFC 8996 - Deprecating TLS 1.0 and TLS 1.1",
          url: "https://datatracker.ietf.org/doc/html/rfc8996",
          excerpt: "Formally deprecates TLS versions 1.0 and 1.1.",
        },
      ],
      criticReview: enableCritic
        ? { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Verified security deprecation." }
        : null,
    });
  }

  if (hasImage) {
    verdicts.push({
      id: `C${idx++}`,
      claim: "[Multimodal Visual Check] Attached diagram/screenshot inspected with nvidia/Nemotron-3.5-Super-VL.",
      category: "multimodal-mismatch",
      severity: "medium",
      searchQuery: "Nebius Token Factory Nemotron 3.5 Super VL visual inspection",
      status: "VERIFIED",
      confidence: 88,
      explanation: "In DEMO_MODE, image attachment was detected and routed to the multimodal verification branch. Add NEBIUS_API_KEY + TAVILY_API_KEY for live vision-language pixel analysis.",
      suggestedFix: null,
      citations: [
        {
          title: "Nemotron 3.5 Super VL — Token Factory models",
          url: "https://nebius.com/models/nvidia/Nemotron-3.5-Super-VL",
          excerpt: "Input modality: Text, Image, Video.",
        },
      ],
      criticReview: enableCritic
        ? { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Demo multimodal routing verified." }
        : null,
    });
  }

  // Extract sentences containing numbers, URLs, or technical assertions if none matched above
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20 && !s.startsWith("#"));

  for (const s of sentences) {
    if (verdicts.length >= 3) break;
    if (/https?:\/\/|\$\d|\d+%|api|sdk|model|sla|license/i.test(s)) {
      verdicts.push({
        id: `C${idx++}`,
        claim: s.slice(0, 180),
        category: "technical-claim",
        severity: /\$\d|\d+%|https?:\/\//i.test(s) ? "medium" : "low",
        searchQuery: s.slice(0, 80),
        status: /99\.999%|unlimited/i.test(s) ? "UNVERIFIED" : "VERIFIED",
        confidence: 84,
        explanation:
          "Evaluated in deterministic DEMO_MODE. Set NEBIUS_API_KEY and TAVILY_API_KEY to run live Tavily /search + /extract evidence retrieval and Nebius Token Factory adjudication.",
        suggestedFix: /99\.999%|unlimited/i.test(s)
          ? "Cite an official SLA or pricing document to back this claim."
          : null,
        citations: [
          {
            title: "ClaimGuard Demo Mode Reference",
            url: "https://docs.tokenfactory.nebius.com/quickstart",
            excerpt: "Deterministic demo verification placeholder — switch DEMO_MODE=false for live Tavily citations.",
          },
        ],
        criticReview: enableCritic
          ? { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "Consistent with demo-mode evaluation." }
          : null,
      });
    }
  }

  if (verdicts.length === 0) {
    verdicts.push({
      id: "C1",
      claim: (text.trim() || "Empty technical input").slice(0, 160),
      category: "general",
      severity: "low",
      searchQuery: text.trim().slice(0, 80) || "technical documentation verification",
      status: "UNVERIFIED",
      confidence: 70,
      explanation: "No specific endpoints, version numbers, or quantitative claims were detected in demo mode.",
      suggestedFix: "Include concrete API endpoints, SDK versions, pricing numbers, or architecture assertions to audit.",
      citations: [],
      criticReview: enableCritic
        ? { agrees: true, model: "deepseek-ai/DeepSeek-R1-0528", note: "No actionable technical claims found." }
        : null,
    });
  }

  return verdicts;
}

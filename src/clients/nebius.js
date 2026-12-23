import { estimateTokenCostUsd, extractJson } from "../engine/scoring.js";

/**
 * Direct Nebius Token Factory OpenAI-compatible client.
 * Calls https://api.tokenfactory.nebius.com/v1/chat/completions directly (no third-party routers).
 * Supports text + multimodal image_url blocks for nvidia/Nemotron-3.5-Super-VL.
 */
export class NebiusClient {
  constructor({ apiKey, baseUrl = "https://api.tokenfactory.nebius.com/v1", fetchImpl = globalThis.fetch } = {}) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
  }

  async chatCompletion({
    model,
    messages,
    temperature = 0.1,
    maxTokens = 2048,
    responseFormat = null,
    timeoutMs = 60_000,
  }) {
    if (!this.apiKey) {
      throw new Error("NEBIUS_API_KEY is required for live Nebius Token Factory calls");
    }

    const url = `${this.baseUrl}/chat/completions`;
    const body = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    };
    if (responseFormat) {
      body.response_format = responseFormat;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const response = await this.fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - startedAt;
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(`Nebius Token Factory HTTP ${response.status}: ${errText.slice(0, 400)}`);
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content ?? "";
      const usage = {
        promptTokens: Number(data?.usage?.prompt_tokens || 0),
        completionTokens: Number(data?.usage?.completion_tokens || 0),
        totalTokens: Number(data?.usage?.total_tokens || 0),
      };
      const estimatedCostUsd = estimateTokenCostUsd(model, usage.promptTokens, usage.completionTokens);

      return {
        model: data?.model || model,
        content,
        usage,
        latencyMs,
        estimatedCostUsd,
        endpoint: url,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async chatJson({ model, systemPrompt, userPrompt, imageDataUrl = null, temperature = 0.1, maxTokens = 2400 }) {
    const userContent = imageDataUrl
      ? [
          { type: "text", text: userPrompt },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ]
      : userPrompt;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ];

    const result = await this.chatCompletion({
      model,
      messages,
      temperature,
      maxTokens,
      responseFormat: { type: "json_object" },
    });

    const parsed = extractJson(result.content);
    return {
      ...result,
      parsed,
    };
  }
}

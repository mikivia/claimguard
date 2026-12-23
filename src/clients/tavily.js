/**
 * Direct Tavily REST API client for /search and /extract endpoints.
 * Docs: https://docs.tavily.com/documentation/api-reference/introduction
 */
export class TavilyClient {
  constructor({ apiKey, baseUrl = "https://api.tavily.com", fetchImpl = globalThis.fetch } = {}) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
  }

  async search(query, { searchDepth = "advanced", maxResults = 4, topic = "general", timeoutMs = 25_000 } = {}) {
    if (!this.apiKey) {
      throw new Error("TAVILY_API_KEY is required for live Tavily /search calls");
    }

    const url = `${this.baseUrl}/search`;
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
        body: JSON.stringify({
          query,
          search_depth: searchDepth,
          max_results: maxResults,
          topic,
          include_answer: false,
          include_raw_content: false,
        }),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - startedAt;
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(`Tavily /search HTTP ${response.status}: ${errText.slice(0, 300)}`);
      }

      const data = await response.json();
      const results = Array.isArray(data?.results)
        ? data.results.map((r) => ({
            title: r.title || "",
            url: r.url || "",
            snippet: r.content || "",
            score: Number(r.score || 0),
          }))
        : [];

      return {
        endpoint: url,
        query,
        results,
        latencyMs,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async extract(urls, { query = "", extractDepth = "basic", format = "markdown", chunksPerSource = 3, timeoutMs = 30_000 } = {}) {
    if (!this.apiKey) {
      throw new Error("TAVILY_API_KEY is required for live Tavily /extract calls");
    }

    const urlList = Array.isArray(urls) ? urls.filter(Boolean).slice(0, 5) : [urls].filter(Boolean);
    if (urlList.length === 0) {
      return { endpoint: `${this.baseUrl}/extract`, results: [], failed: [], latencyMs: 0 };
    }

    const endpoint = `${this.baseUrl}/extract`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const payload = {
        urls: urlList,
        extract_depth: extractDepth,
        format,
        chunks_per_source: chunksPerSource,
      };
      if (query) payload.query = query;

      const response = await this.fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - startedAt;
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(`Tavily /extract HTTP ${response.status}: ${errText.slice(0, 300)}`);
      }

      const data = await response.json();
      const results = Array.isArray(data?.results)
        ? data.results.map((r) => ({
            url: r.url || "",
            rawContent: String(r.raw_content || "").slice(0, 4000),
          }))
        : [];
      const failed = Array.isArray(data?.failed_results) ? data.failed_results : [];

      return {
        endpoint,
        results,
        failed,
        latencyMs,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

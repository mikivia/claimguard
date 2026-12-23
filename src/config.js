import fs from "node:fs";
import path from "node:path";

/**
 * Minimal zero-dependency .env loader (does not overwrite existing process.env vars).
 */
export function loadDotEnv(envPath = path.resolve(process.cwd(), ".env")) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

export function getConfig(overrides = {}) {
  loadDotEnv();
  const env = { ...process.env, ...overrides };
  const nebiusApiKey = (env.NEBIUS_API_KEY || "").trim();
  const tavilyApiKey = (env.TAVILY_API_KEY || "").trim();
  const demoModeExplicit = String(env.DEMO_MODE || "").toLowerCase();
  const demoMode =
    demoModeExplicit === "true" ||
    demoModeExplicit === "1" ||
    (demoModeExplicit !== "false" && (!nebiusApiKey || !tavilyApiKey));

  const baseUrl = (env.NEBIUS_BASE_URL || "https://api.tokenfactory.nebius.com/v1").replace(/\/+$/, "");

  return {
    nebiusApiKey,
    nebiusBaseUrl: baseUrl,
    nebiusPrimaryModel: env.NEBIUS_PRIMARY_MODEL || "nvidia/Nemotron-3.5-Super-VL",
    nebiusCriticModel: env.NEBIUS_CRITIC_MODEL || "deepseek-ai/DeepSeek-R1-0528",
    tavilyApiKey,
    tavilyBaseUrl: (env.TAVILY_BASE_URL || "https://api.tavily.com").replace(/\/+$/, ""),
    demoMode,
    hasLiveKeys: Boolean(nebiusApiKey && tavilyApiKey),
    port: Number(env.PORT || 3080),
    host: env.HOST || "127.0.0.1",
    maxClaims: Math.max(1, Math.min(20, Number(env.MAX_CLAIMS || 8))),
  };
}

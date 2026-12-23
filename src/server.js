import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getConfig } from "./config.js";
import { DEMO_PRESETS } from "./engine/demoFixtures.js";
import { formatMarkdownReport, runVerificationPipeline } from "./engine/pipeline.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large (max 6 MB)"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8").trim();
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

export function createAppServer(configOverrides = {}, deps = {}) {
  const config = getConfig(configOverrides);

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      const pathname = urlObj.pathname;

      if (req.method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, {
          status: "ok",
          service: "claimguard-nebius",
          version: "1.0.0",
          mode: config.demoMode ? "demo" : "live",
          hasLiveKeys: config.hasLiveKeys,
          models: {
            primary: config.nebiusPrimaryModel,
            critic: config.nebiusCriticModel,
          },
          endpoints: {
            nebius: `${config.nebiusBaseUrl}/chat/completions`,
            tavilySearch: `${config.tavilyBaseUrl}/search`,
            tavilyExtract: `${config.tavilyBaseUrl}/extract`,
          },
        });
      }

      if (req.method === "GET" && pathname === "/api/presets") {
        return sendJson(res, 200, { presets: DEMO_PRESETS });
      }

      if (req.method === "POST" && pathname === "/api/verify") {
        const body = await readJsonBody(req);
        const result = await runVerificationPipeline(body, config, deps);
        return sendJson(res, 200, result);
      }

      if (req.method === "POST" && pathname === "/api/report/markdown") {
        const body = await readJsonBody(req);
        if (!body?.verdicts || !body?.summary) {
          return sendJson(res, 400, { error: "Missing verification result payload" });
        }
        const markdown = formatMarkdownReport(body);
        res.writeHead(200, {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Length": Buffer.byteLength(markdown),
        });
        return res.end(markdown);
      }

      // Static frontend serving
      if (req.method === "GET") {
        const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        const safePath = path.normalize(path.join(PUBLIC_DIR, relPath));
        if (!safePath.startsWith(PUBLIC_DIR)) {
          return sendJson(res, 403, { error: "Forbidden" });
        }
        if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
          const ext = path.extname(safePath);
          const content = fs.readFileSync(safePath);
          res.writeHead(200, {
            "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
            "Content-Length": content.length,
          });
          return res.end(content);
        }
      }

      return sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      const msg = err?.message || "Internal server error";
      const code = msg.includes("Provide either") || msg.includes("Invalid JSON") ? 400 : 500;
      return sendJson(res, code, { error: msg });
    }
  });

  return { server, config };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { server, config } = createAppServer();
  server.listen(config.port, config.host, () => {
    console.log(
      `[ClaimGuard] Listening on http://${config.host}:${config.port} (mode=${config.demoMode ? "demo" : "live"}, primary=${config.nebiusPrimaryModel})`
    );
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

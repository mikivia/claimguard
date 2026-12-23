import test from "node:test";
import assert from "node:assert/strict";
import { createAppServer } from "../src/server.js";

test("HTTP server serves UI and REST API endpoints cleanly", async () => {
  const { server } = createAppServer({ DEMO_MODE: "true", PORT: "0" });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, "ok");
    assert.equal(health.mode, "demo");
    assert.equal(health.endpoints.nebius, "https://api.tokenfactory.nebius.com/v1/chat/completions");

    const presetsRes = await fetch(`${base}/api/presets`);
    assert.equal(presetsRes.status, 200);
    const presetsData = await presetsRes.json();
    assert.ok(presetsData.presets.length >= 3);

    const verifyRes = await fetch(`${base}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document: presetsData.presets[0].document,
        presetId: presetsData.presets[0].id,
        demoMode: true,
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyData = await verifyRes.json();
    assert.equal(verifyData.verdicts.length, 5);

    const mdRes = await fetch(`${base}/api/report/markdown`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(verifyData),
    });
    assert.equal(mdRes.status, 200);
    const mdText = await mdRes.text();
    assert.match(mdText, /# ClaimGuard Verification Report/);

    const uiRes = await fetch(`${base}/`);
    assert.equal(uiRes.status, 200);
    const html = await uiRes.text();
    assert.match(html, /ClaimGuard/);

    const badRes = await fetch(`${base}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document: "" }),
    });
    assert.equal(badRes.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { createDemoServer } from "../src/demo-server.mjs";

test("demo server serves dark-mode UI, samples, and verifies claims in DEMO MODE", async () => {
  const server = createDemoServer({ DEMO_MODE: "true", PORT: 0 });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Single-page HTML UI
    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const html = await homeRes.text();
    assert.match(html, /ClaimGuard/);
    assert.match(html, /DEMO MODE/);

    // 2. Health endpoint
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.mode, "DEMO MODE");

    // 3. Built-in 3 high-impact samples
    const samplesRes = await fetch(`${baseUrl}/api/samples`);
    assert.equal(samplesRes.status, 200);
    const { samples } = await samplesRes.json();
    assert.equal(samples.length, 3);
    assert.deepEqual(
      samples.map((s) => s.id),
      ["finance-earnings", "medical-clinical", "legal-regulatory"]
    );

    // 4. Verify a built-in sample
    const verifyRes = await fetch(`${baseUrl}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sampleId: "finance-earnings" }),
    });
    assert.equal(verifyRes.status, 200);
    const report = await verifyRes.json();
    assert.equal(report.mode, "DEMO MODE");
    assert.equal(report.claims.length, 3);
    assert.deepEqual(
      report.claims.map((c) => c.verdict),
      ["SUPPORTED", "CONTRADICTED", "UNSUPPORTED"]
    );
    assert.equal(typeof report.summary.trustScore, "number");
    assert.ok(report.claims[0].sources.length > 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

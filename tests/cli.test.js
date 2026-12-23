import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);
const cliPath = path.resolve(process.cwd(), "src/cli.js");

test("CLI runs preset in JSON mode and outputs valid report", async () => {
  const { stdout } = await execFileAsync(process.execPath, [
    cliPath,
    "--preset",
    "outdated-nebius-readme",
    "--demo",
    "--json",
  ]);
  const data = JSON.parse(stdout);
  assert.equal(data.mode, "demo");
  assert.equal(data.verdicts.length, 5);
});

test("CLI returns exit code 2 when --fail-on contradicted triggers", async () => {
  await assert.rejects(
    execFileAsync(process.execPath, [
      cliPath,
      "examples/outdated-ai-sdk-readme.md",
      "--demo",
      "--fail-on",
      "contradicted",
    ]),
    (err) => err.code === 2
  );
});

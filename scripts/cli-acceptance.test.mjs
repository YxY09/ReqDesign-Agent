import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../dist/src/main.js", import.meta.url));

function runBenchmark(cwd, ...args) {
  const result = spawnSync(process.execPath, [
    cli, "--benchmark", "-i", "cases", "--gold-dir", "gold", "-o", "results",
    "--mode", "eval", "--resume", ...args,
  ], {
    cwd,
    encoding: "utf8",
    timeout: 15000,
    env: {
      SystemRoot: process.env.SystemRoot,
      OPENAI_API_KEY: "offline-fixture",
      OPENAI_BASE_URL: "http://127.0.0.1:1",
    },
  });
  if (result.error) throw result.error;
  return result;
}

test("the built CLI resumes the latest saved case and reports its result", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "reqdesign-cli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const root = join(cwd, "results", "saved");
  const run = join(root, "cases", "orders", "run_0");
  mkdirSync(run, { recursive: true });
  mkdirSync(join(cwd, "cases"));
  mkdirSync(join(cwd, "gold"));
  writeFileSync(join(cwd, "cases", "orders.md"), "# Orders");
  writeFileSync(join(cwd, "gold", "orders.json"), "{}");
  const metadata = {
    benchmark_id: "saved", timestamp: "20260101_120000", mode: "eval", num_runs: 1, case_ids: ["orders"],
  };
  const entry = {
    case_id: "orders", run_id: 0, status: "valid", sanity_passed: true, review_passed: true, final_score: 85,
  };
  writeFileSync(join(root, "metadata.json"), JSON.stringify(metadata));
  writeFileSync(join(root, "summary.partial.json"), JSON.stringify({
    benchmark_id: "saved", mode: "eval", num_runs: 1, completed: false, entries: [entry],
  }));
  const saved = JSON.stringify({
    case_id: "orders", run_id: 0, status: "valid",
    sanity: { passed: true, errors: [] }, review_gate: { passed: true }, quality: { final_score: 85 },
  });
  const resultPath = join(run, "result.json");
  writeFileSync(resultPath, saved);

  const resumed = runBenchmark(cwd, "--benchmark-id", "latest");
  assert.equal(resumed.status, 0, resumed.stderr);
  assert.match(resumed.stdout, /Benchmark id: saved\b/);
  assert.match(resumed.stdout, /Valid runs: 1 \/ 1\b/);
  assert.match(resumed.stdout, /Final score mean: 85\b/);
  assert.equal(readFileSync(resultPath, "utf8"), saved);
  const final = JSON.parse(readFileSync(join(root, "summary.final.json"), "utf8"));
  assert.equal(final.completed, true);
  assert.deepEqual(final.entries, [entry]);
  assert.equal(final.aggregates.valid_run_rate, 100);
  assert.equal(final.aggregates.final_score_mean, 85);
});

test("resume without a benchmark id exits with an actionable error", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "reqdesign-cli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const failed = runBenchmark(cwd);
  assert.equal(failed.status, 1, failed.stderr);
  assert.match(failed.stderr, /--benchmark-id/);
});

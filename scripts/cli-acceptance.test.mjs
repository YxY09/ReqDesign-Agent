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

function design(t, scenario) {
  const cwd = mkdtempSync(join(tmpdir(), "reqdesign-flow-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  if (scenario !== "missing") {
    writeFileSync(join(cwd, "input.md"), "读者可以借阅图书。成功后库存减少一本。");
  }
  const fixture = new URL("./fixtures/design-tools.mjs", import.meta.url);
  const result = spawnSync(process.execPath, [
    "--import", fixture.href, cli, "-i", "input.md", "-o", "out",
  ], {
    cwd, encoding: "utf8", timeout: 20000,
    env: {
      SystemRoot: process.env.SystemRoot, DESIGN_SCENARIO: scenario,
      OPENAI_API_KEY: "offline-fixture", OPENAI_BASE_URL: "http://127.0.0.1:1",
    },
  });
  if (result.error) throw result.error;
  const read = (file) => readFileSync(join(cwd, "out", file), "utf8");
  const json = (file) => JSON.parse(read(file));
  const run = json("traces/run_summary.json");
  const trace = json("traces/multi_agent_trace.json");
  for (const key of ["run_status", "quality_status", "persist_status"]) {
    assert.equal(run[key], trace[key], key);
    assert.ok(result.stdout.includes(key.replace("_", " ") + ": " + run[key]));
  }
  return { read, json, run, result };
}

test("design links the original function to the delivered test and approved revision", (t) => {
  const { read, json, run, result } = design(t, "valid");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(run.run_status, "completed");
  assert.equal(run.quality_status, "passed");
  assert.equal(run.persist_status, "final_saved");
  assert.equal(run.final_review_passed, true);
  assert.equal(json("review/result.json").passed, true);
  assert.match(read("summary_report.md"), /审查通过: 是/);
  assert.equal(json("requirement/analysis.json").functions[0].displayId, "F001");
  assert.match(read("design/system_design.md"), /F001/);
  assert.match(read("diagrams/class_diagram.mmd"), /Book/);
  assert.match(read("tests/test_cases.md"), /库存变为零/);
  assert.deepEqual(json("traces/traceability_matrix.json").uncoveredFunctions, []);
});

for (const [scenario, reason] of [["unknown", /F999/], ["empty", /空步骤/]]) {
  test("a positive evaluator cannot approve invalid design output: " + scenario, (t) => {
    const { read, json, run, result } = design(t, scenario);
    assert.equal(run.quality_status, "rejected");
    assert.match(run.errors.join("\n"), reason);
    assert.equal(result.status, 1, result.stderr);
    assert.equal(run.run_status, "partial");
    assert.equal(run.persist_status, "partial_saved");
    assert.equal(run.final_review_passed, false);
    assert.equal(json("review/result.json").passed, false);
    assert.match(read("review/report.md"), reason);
    assert.match(read("summary_report.md"), /审查通过: 否/);
    assert.match(result.stdout, /verdict: rejected/);
  });
}

test("a missing input fails before any design artifact is saved", (t) => {
  const { result, run } = design(t, "missing");
  assert.equal(result.status, 1);
  assert.equal(run.run_status, "failed");
  assert.equal(run.persist_status, "not_saved");
  assert.equal(run.artifact_count, 0);
});

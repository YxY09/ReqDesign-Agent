// Live, local-only evaluation. No provider keys, private requirements or external judges.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RequirementAnalyzer } from "../dist/src/generators/analyze.js";
import { AgentConfig } from "../dist/src/config.js";
import { LLMClient } from "../dist/src/llmClient.js";
import { validateReview } from "../dist/src/shared/reviewValidator.js";
import { examples, evaluate } from "./model-cases.mjs";

const model = process.env.EVAL_MODEL ?? "qwen3.5:4b";
const port = Number(process.env.OLLAMA_PORT ?? 11434);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid loopback port");
const base = "http://127.0.0.1:" + port;
async function request(path, data) {
  const response = await fetch(base + path, {
    method: data ? "POST" : "GET", redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(420000),
  });
  if (!response.ok) throw new Error(path + " returned " + response.status);
  return response.json();
}
const { models } = await request("/api/tags");
const installed = models.find((entry) => entry.name === model);
if (!installed) throw new Error("Install the requested local model first: " + model);
const dir = join("benchmark", "results", "live-" + Date.now());
mkdirSync(dir, { recursive: true });
const options = { seed: 17, temperature: 0, num_ctx: 8192, num_predict: 2400 };
const report = {
  version: 1, model, digest: installed.digest, options,
  started: new Date().toISOString(),
  rubricHash: createHash("sha256").update(JSON.stringify(examples, (_key, value) =>
    value instanceof RegExp ? value.source : value)).update(evaluate.toString()).digest("hex"),
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  cases: [],
};
for (const example of examples) {
  const record = { id: example.id, input: example.input, passed: false };
  report.cases.push(record);
  const config = new AgentConfig();
  Object.assign(config.llm, { provider: "openai", apiKey: "local", model, baseUrl: base });
  const client = new LLMClient(config);
  // Only adapt the transport. Use the production JSON parser and normalization.
  client.chat = async (messages) => {
    record.promptHash = createHash("sha256").update(JSON.stringify(messages)).digest("hex");
    const result = await request("/api/chat", {
      model, messages, think: false, stream: false, format: "json", options,
    });
    record.raw = result.message.content;
    if (result.done_reason !== "stop") throw new Error("Incomplete generation");
    return record.raw;
  };
  const analyzer = new RequirementAnalyzer(client);
  try {
    record.analysis = await analyzer.analyze(example.input, 1, "", undefined, "");
    record.failures = evaluate(example, record.analysis);
    const structural = validateReview(record.analysis, "", "");
    record.failures.push(...structural.checks.filter((check) => !check.passed).map((check) => check.detail));
    record.passed = !record.failures.length;
  } catch (error) {
    record.failures = [error.message];
    record.error = record.raw ? "invalid-output" : "transport";
  }
  console.log(model, record.id, record.passed ? "PASS" : "FAIL", record.failures);
  writeFileSync(join(dir, "evaluation.json"), JSON.stringify(report, null, 2) + "\n");
}
console.log("Report", join(dir, "evaluation.json"));
if (!report.cases.every((entry) => entry.passed)) process.exitCode = 1;

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const instructions = read("AGENTS.md");
assert.equal(read("CLAUDE.md").trim(), "@AGENTS.md", "Keep agent instructions in AGENTS.md");
for (const doc of ["ENGINEERING.md", "ARCHITECTURE.md", "QUALITY_GATES.md",
  "openspec/specs/design-delivery/spec.md", "openspec/specs/benchmark-resume/spec.md"]) {
  assert.ok(instructions.includes("(" + doc + ")"), "Missing instruction link to " + doc);
  assert.ok(read(doc).trim().length > 0, "Empty " + doc);
}
assert.ok(instructions.includes("npm run verify"), "Missing delivery check");
const tasks = JSON.parse(read("package.json")).scripts;
for (const task of ["check", "build", "test:cli"]) {
  assert.ok(tasks.verify.split(/\s*&&\s*/).includes("npm run " + task), "verify must run " + task);
}
for (const file of readdirSync("tests", { recursive: true })) {
  if (!file.endsWith(".test.ts")) continue;
  assert.doesNotMatch(read(join("tests", file)), /^\s*(?:it|test|describe)\.(?:skip|only|todo)\b/m, file);
}
console.log("Shared instructions, delivery steps and test selection verified.");

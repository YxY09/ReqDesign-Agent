import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const linter = new ESLint();
const boundaryRule = "architecture/shared-relative-imports";

describe("shared module boundary", () => {
  it.each([
    ["same directory", "src/shared/probe.ts", 'import "./hash.js";', []],
    ["parent within shared", "src/shared/nested/probe.ts", 'import "../hash.js";', []],
    ["type import", "src/shared/probe.ts", 'import type { RunConfig } from "../config.js";', [boundaryRule]],
    ["re-export", "src/shared/probe.ts", 'export * from "../state.js";', [boundaryRule]],
    ["dynamic import", "src/shared/probe.ts", 'import("../state.js");', [boundaryRule]],
    ["import type expression", "src/shared/probe.ts", 'type T = import("../state.js").WorkflowState;', [boundaryRule]],
    ["from a nested directory", "src/shared/nested/probe.ts", 'import "../../main.js";', [boundaryRule]],
    ["unrelated directory", "src/utils/probe.ts", 'import "../state.js";', []],
  ] as const)("%s", async (_label, filePath, source, expected) => {
    const [result] = await linter.lintText(source, { filePath });
    expect(result.messages.map(({ ruleId }) => ruleId)).toEqual(expected);
  });
});

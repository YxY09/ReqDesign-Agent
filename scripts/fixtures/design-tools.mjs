// Loaded only by the CLI test child process. Keep orchestration and disk I/O real.
import { createArtifact, createExecutionPlan, createTask, createVerdict } from "../../dist/src/shared/types.js";
import { PlanningTool } from "../../dist/src/tools/planning.js";
import { GenerationTool } from "../../dist/src/tools/generation.js";
import { EvaluationTool } from "../../dist/src/tools/evaluation.js";
import { LLMClient } from "../../dist/src/llmClient.js";

LLMClient.prototype.generateJson = async () => ({ strategy: "start_planning", confidence: 1 });
PlanningTool.prototype.plan = async (source) => {
  if (!source.includes("借阅")) throw new Error("unexpected source");
  const stages = ["analyze", "design", "diagrams", "tests"];
  return createExecutionPlan({
    tasks: stages.map((type, index) => createTask({
      id: type + "-1", type, dependsOn: index ? [stages[index - 1] + "-1"] : [],
    })),
  });
};

GenerationTool.prototype.execute = async (task) => {
  const data = {
    analyze: {
      actors: [{ name: "读者" }],
      functions: [{ name: "借阅图书", id: "FUN_BORROW", displayId: "F001" }],
      entities: [{ name: "Book" }],
    },
    design: "# 图书借阅\n读者借阅图书，成功后库存减少一本。F001",
    diagrams: { class_diagram: "classDiagram\n  class Book" +
      (process.env.DESIGN_SCENARIO === "unknown" ? "\n  Book : F999" : "") },
    tests: process.env.DESIGN_SCENARIO === "empty"
      ? "借阅图书 F001\n步骤：\n预期结果："
      : "借阅图书 F001\n步骤：读者借阅最后一本书\n预期结果：库存变为零",
  };
  return createArtifact({ type: task.type, taskId: task.id, content: data[task.type] });
};

// Even a positive evaluator verdict must not override a broken business reference.
EvaluationTool.prototype.evaluate = async (_source, _req, _design, _diagrams, _tests, _summary, snapshots) => {
  const evaluatedRevisions = {};
  for (const [id, snapshot] of Object.entries(snapshots)) {
    evaluatedRevisions[id] = snapshot.revision;
    Object.assign(evaluatedRevisions, snapshot.sourceRevisions);
  }
  return createVerdict({ passed: true, evaluatedRevisions, evaluatedTaskIds: Object.keys(evaluatedRevisions) });
};

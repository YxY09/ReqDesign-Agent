# ReqDesign-Agent 架构

主程序把需求文档转换为设计、图表和测试材料。生成物的质量标准在 [ReqDesign.md](ReqDesign.md)，源码的交付规则在 [ENGINEERING.md](ENGINEERING.md)。

## 一次设计运行

```mermaid
flowchart LR
    CLI[CLI 或 TUI] --> Runtime[MultiAgentRuntime]
    Runtime --> Policy[AgentOrchestrator]
    Policy --> Workers[规划、生成、评估、修复]
    Workers --> State[WorkflowState]
    State --> Policy
    Runtime --> Save[PersistenceService 与 OutputManager]
    Save --> Files[交付文件和运行记录]
```

| 位置 | 职责 | 修改时核对 |
| --- | --- | --- |
| [main.ts](src/main.ts)、[tui](src/tui/) | 解析参数，选择运行模式，展示事件和退出状态 | CLI 用法、错误提示、已有调用方 |
| [runtime.ts](src/runtime.ts)、[runtime](src/runtime/) | 建立运行环境，派发工作，接收结果，持久化 | 取消、超时、重复事件和保存失败 |
| [orchestration](src/orchestration/) | 根据状态、策略和预算决定下一步 | 终止条件、重试上限、失败升级 |
| [tools](src/tools/)、[generators](src/generators/) | 执行任务并生成、评估或修复产物 | 输入验证、业务 ID、引用完整性 |
| [shared](src/shared/) | 共享类型、归一化和追溯规则 | 相对模块依赖只指向本目录内部 |
| [benchmark](src/benchmark/) | 发现案例、执行评测、保存结果并汇总 | 续跑筛选、输出隔离、统计口径 |

核心模块通过函数参数和事件与界面协作。CLI 负责配置具体运行时。Benchmark 通过 [RuntimeFactory](src/benchmark/runtimeContract.ts) 接收运行时，测试可注入离线替身。主程序的 TypeScript 检查和 CLI 验收范围见 [质量门禁](QUALITY_GATES.md)。VS Code 扩展有独立的构建配置。

## 设计决定与代价

- 共享层供不同阶段复用。限制相对导入可以防止共享规则反向依赖业务入口。新增跨层需求时优先传入数据或回调，出现新的公共领域概念时再调整边界。
- Benchmark 使用 `case_id` 与 `run_id` 共同标识一次逻辑运行。案例目录下的 `run_<n>/result.json` 记录结果。重试先写入独立目录，完成后将旧结果保留在同级的 `run_<n>.attempt_<序号>/`。同一评测目录只允许一个写入者。中间汇总支持续跑，最终汇总面向报告。改变目录布局或统计口径时，要验证旧结果可读，并评估运行器和评分版本是否需要升级。
- 离线回归固定模拟输入，便于定位流程错误。模型或提示词效果需要用相同数据和评分条件另做对照评测。

## 变更入口

改工作流时从 [runtime.ts](src/runtime.ts) 和 [orchestrator.ts](src/orchestration/orchestrator.ts) 追踪状态变化。改续跑时从 [BenchmarkRunnerV2](src/benchmark/benchmarkRunner.ts) 进入，沿 [resume.ts](src/benchmark/resume.ts) 和 [resultStore.ts](src/benchmark/resultStore.ts) 核对落盘结果。

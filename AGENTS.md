# 项目协作

## 开工

不需要用户重复提醒。接到开发任务就执行本页步骤。先将可观察的成功条件和失败条件落实到测试，交付前运行完整验收。任一检查失败或未运行时说明原因，不得宣称通过。

- 设计交付遵守[交付规格](openspec/specs/design-delivery/spec.md)。改结果判定时同时核对退出码、运行摘要、评审报告、追溯和产物。改需求分析模型或提示词时执行 `npm run eval:model` 并报告每个失败样本。

- 先读 [工程交付规范](ENGINEERING.md) 和 [质量门禁](QUALITY_GATES.md)。从 [架构图](ARCHITECTURE.md) 找到入口、数据所有者和调用方。
- [ReqDesign.md](ReqDesign.md) 定义生成物标准。改 Benchmark 续跑前核对 [现行规格](openspec/specs/benchmark-resume/spec.md)。重大行为变更先把验收场景写清，再改代码。
- 每个并行写入任务使用自己的 Git worktree 和任务分支。开工前运行 `git status --short --branch` 核对位置与未提交改动。新任务以 GitHub 受保护的 `main` 最新提交为基线。
- 先确认本次行为和验收范围。接口、数据格式或模块边界有变化时，在 PR 里写清契约、兼容性和验证方式。

## 验证与合并

- 使用 Node.js 22 和 `npm ci`。新建 worktree 时先确认测试目录与现有用户数据隔离。完整验收命令为 `npm run verify`。
- 修复行为缺陷时加上能复现问题的测试。改公共接口时验证现有调用方式。两个分支改同一个接口时，在整合 worktree 验证组合后的行为。
- 交付前按 [QUALITY_GATES.md](QUALITY_GATES.md) 运行项目检查和构建，记录实际结果。通过 GitHub PR 合入 `main`，核对最新提交的 `Required quality checks` 和 `Independent regression review`。在新 worktree 先用 `npm run hooks:install` 启用推送前检查。
- 变更检查配置、架构边界或已有测试断言时，在 PR 里说明理由和对验收的影响。

## Git 与 Herdr 交接

- 停止写入并以 Git 提交固定可交接的变更。交接写明 **分支、完整提交 SHA、已完成与待完成的工作、检查及结果**。重要结论保存在提交、PR 或项目文件中。
- 接手者在自己的 worktree 先确认工作区状态，再用 `git show <SHA>` 核对交接。审查时检视指定提交。继续整个任务时，可在干净的 worktree 用 `git switch -c <接手分支> <SHA>` 从交接提交开始。
- 在 Herdr 中用 `hc ls` 确认目标终端，用 `hc send <终端> "<交接内容>"` 把提交和请求发给目标会话。接手者收到后核对 HEAD 和交付范围。

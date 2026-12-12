# 质量门禁

在干净的独立 worktree 中使用 Node.js 22。Vitest 为每个测试文件设置[临时记忆库](tests/setup-memory.ts)，CLI 验收也在临时目录执行。直接创建运行时或 `MemoryStore` 仍可能清理指定目录中的旧记录。新增用例必须隔离真实记忆、密钥和输出。

```sh
npm ci
npm run verify
```

GitHub 的 [Required quality checks](.github/workflows/quality.yml) 在拉取请求上运行同样的步骤。合并前核对最新提交和目标分支。完成检查后仍需评审业务语义、设计取舍和未覆盖的风险。

## 机器检查

| 命令 | 通过条件 |
| --- | --- |
| `npm run typecheck` | 主程序符合 [严格 TypeScript 配置](tsconfig.json)，包含未使用声明检查。测试由 Vitest 执行，测试文件不在本条编译范围内。 |
| `npm run lint` | [ESLint](eslint.config.js) 检查 `src/` 和 `tests/`。类型名用 PascalCase，禁止调试语句、危险的动态代码求值、不可达代码、行尾空格等。源码禁止显式 `any`。 |
| `npm test` | 全套 Vitest 通过，禁止用 `.only` 缩小测试范围。架构规则测试包含允许和拒绝的示例。 |
| `npm run build` | TypeScript 编译成功并复制提示词。 |
| `npm run test:cli` | 从临时目录执行构建后的 CLI，核对设计交付、无效引用、空测试步骤、输入缺失和两种续跑场景。另验证本地模型评分规则能识别错误样本。 |

`npm run check` 组合前三项，`npm run verify` 再执行构建与 CLI 验收。根目录流程面向主程序，改动 `vscode-extension/` 时另按子项目配置验证。

## 模块与代码审查

- `src/shared/` 内的相对导入、重导出、字面量动态导入和 TypeScript 导入类型应留在共享层。编排、工具、生成和评测模块禁止静态导入或转出交互界面和 CLI 入口。
- 新增类型使用 PascalCase，局部变量和函数使用 camelCase。使用两个空格缩进。公共数据格式优先复用已有类型。外部输入在入口校验，错误要能定位失败操作。拒绝静默吞错、无依据的类型断言和重复实现。
- 修复行为缺陷时，提交覆盖原问题的回归测试。修改公共接口时，覆盖旧调用和新行为。变更检查、测试断言或评分阈值时，评审者核对原有保障及替代证据。

## 生成结果如何验收

以[交付规格](openspec/specs/design-delivery/spec.md)定义的行为为准。[CLI 测试](scripts/cli-acceptance.test.mjs)启动编译后的程序，使用固定的规划、生成和评审结果，实际执行任务调度、状态更新、合并、校验、保存和追溯。断言同时覆盖命令行状态、退出码、评审结论和落盘文件。图中有未定义的功能、测试步骤为空时，即使评审工具给出通过意见，最终交付也要失败。部分输出可用于排查。调用方以退出码和最终状态判断交付结果。`persisted` 只表示写过输出。

当本机 Ollama 已加载本地模型时，用 `npm run eval:model` 检查[需求提取](scripts/eval-model.mjs)。默认使用 `qwen3.5:4b` 和本机 11434 端口，可用 `EVAL_MODEL` 和 `OLLAMA_PORT` 覆盖。只发送两份[合成需求](scripts/model-cases.mjs)到本机。每份运行一次，检查结构化字段中的角色、功能、实体、约束和拒绝处理。任一失败或超时返回非零值。报告在 `benchmark/results/live-*/evaluation.json`。对比时固定输入、模型摘要、采样参数和评分规则，逐条查看失败内容。模型传输使用 Ollama 本地接口，提示词和归一化使用项目的 RequirementAnalyzer。这是小样本回归，不能外推到完整设计的正确率。


`npm run eval:offline` 选跑完整套件中的 [Runner 场景](tests/test_benchmark_v2_runner.test.ts) 和 [评分回归](tests/test_benchmark_v2_mutant_discrimination.test.ts)。运行时和评委使用可控替身。已知缺陷样本包含浅层覆盖、虚假追溯、遗漏异常、测试错位和错误设计决策。每个样本对应的主要分项应低于正常样本。

改动模型、提示词或评委时，在相同的脱敏需求、模型配置、样本次数和评分版本下做变更前后对照。保留模型版本、失败样本、原始输出和分项结果。评审者对照原始需求抽查关键约束及反例。缺少真实运行时，在 PR 标明未验证项。

## 自动执行与独立复验

三个编程工具共用 [AGENTS.md](AGENTS.md)，Claude Code 通过 [CLAUDE.md](CLAUDE.md) 导入。新会话从仓库内启动。旧会话可能仍保留旧版指令，最终检查由 Git 和 CI 执行。

- 在自己的干净 worktree 中运行一次 `npm run hooks:install`。安装器通过仓库本地的 Git 条件配置只匹配当前工作目录，拒绝覆盖现有钩子。无需更改用户全局设置。要停用时执行 `npm run hooks:remove`。
- [推送前检查](scripts/pre-push)要求分支指向当前提交，开始和结束时工作区都干净。每次推送分支会自动运行 `npm run verify`，失败时中止推送，标签和删除分支除外。首次安装或依赖变化先执行 `npm ci`。新 worktree 需要单独启用钩子。
- [项目检查](scripts/check-policy.mjs)验证共享入口、规格链接、验收命令和常见的跳过测试标记。它不能证明模型理解了规范。不要在不信任的代码上安装钩子或执行 npm 脚本。
- GitHub 独立执行两项检查。`Required quality checks` 验证候选代码及当前测试。`Independent regression review` 在另一个作业里取出目标分支已有的 CLI 测试及固定输入，对新构建运行。即使候选分支删除了原断言，旧测试仍会执行。接口需要有意改变时，先交付经过评审且兼容过渡期的测试，再切换实现。
- 机器复验覆盖既有行为。新增业务意图、真实模型效果、规则自身的改动需要审查者判断。评审者在固定 SHA 上独立尝试反例，报告触发条件、影响及证据。未解决的 PR 讨论应先处理。单人仓库没有第二个可以批准的账号，复验作业不能代替人工签字。

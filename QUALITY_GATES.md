# 质量门禁

修改代码后，从仓库根目录运行以下命令。GitHub Actions 的 `Required quality checks` 使用同一入口，并运行在 Node.js 22 上。

```sh
npm ci
npm run check
npm run build
```

`npm run check` 依次执行 TypeScript 类型检查、ESLint 和 Vitest。`npm run build` 验证编译和运行所需资源的复制。

`src/shared/` 存放供各层复用的代码。该目录中的相对模块依赖要留在 `src/shared/` 内。ESLint 会检查导入、重导出、字面量动态导入和 TypeScript 导入类型。

修复行为缺陷时，提交覆盖原问题的回归测试。修改公共接口时，覆盖现有调用方式和变更后的行为。合并前查看最新提交的检查结果。审核涉及工作流、检查规则或测试断言的改动时，确认原有保障仍然有效。

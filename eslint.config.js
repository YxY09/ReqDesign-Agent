import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import tseslint from "typescript-eslint";

const sharedDirectory = fileURLToPath(new URL("./src/shared/", import.meta.url));

const architecture = {
  rules: {
    "shared-relative-imports": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          outsideShared: "Relative dependencies of src/shared must stay inside src/shared.",
        },
      },
      create(context) {
        return {
          ":matches(ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration, ImportExpression, TSImportType)"(node) {
            const specifier = node.source?.value;
            if (typeof specifier !== "string" || !/^\.\.?(?:\/|$)/.test(specifier)) return;

            const target = resolve(dirname(context.filename), specifier);
            const relativeTarget = relative(sharedDirectory, target);
            if (relativeTarget === ".." || relativeTarget.startsWith(`..${sep}`) || isAbsolute(relativeTarget)) {
              context.report({ node: node.source, messageId: "outsideShared" });
            }
          },
        };
      },
    },
  },
};

export default [
  {
    linterOptions: {
      reportUnusedDisableDirectives: "off",
    },
  },
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      ".pytest-*/**",
      ".pytest-tmp/**",
      "test_run_temp/**",
      "outputs/**",
      "logs/**",
    ],
  },
  {
    files: ["src/**/*.ts", "tests/**/*.ts"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
      },
    },
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "eqeqeq": ["error", "always", { null: "ignore" }],
      "no-async-promise-executor": "error",
      "no-cond-assign": "error",
      "no-constant-binary-expression": "error",
      "no-debugger": "error",
      "no-dupe-else-if": "error",
      "no-duplicate-case": "error",
      "no-eval": "error",
      "no-new-func": "error",
      "no-unreachable": "error",
      "no-unsafe-finally": "error",
      "no-unsafe-optional-chaining": "error",
      "no-var": "error",
      "no-trailing-spaces": "error",
      "eol-last": ["error", "always"],
      "@typescript-eslint/ban-ts-comment": "error",
      "@typescript-eslint/no-non-null-asserted-optional-chain": "error",
      "@typescript-eslint/naming-convention": ["error", {
        selector: "typeLike", format: ["PascalCase"], leadingUnderscore: "allow",
      }],
    },
  },
  {
    files: ["src/**/*.ts"],
    rules: { "@typescript-eslint/no-explicit-any": "error" },
  },
  {
    files: ["src/{orchestration,tools,generators,benchmark}/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{
          group: ["**/tui/**", "**/main.js", "**/main.ts"],
          message: "Keep the CLI and TUI outside the core. Pass data or a WorkflowEventSink instead.",
        }],
      }],
    },
  },
  {
    files: ["src/shared/**/*.ts"],
    plugins: { architecture },
    rules: { "architecture/shared-relative-imports": "error" },
  },
];

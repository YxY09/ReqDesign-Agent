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
    files: ["src/**/*.ts"],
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
    rules: {},
  },
  {
    files: ["src/shared/**/*.ts"],
    plugins: { architecture },
    rules: { "architecture/shared-relative-imports": "error" },
  },
];

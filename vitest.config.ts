import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    allowOnly: false,
    setupFiles: ["./tests/setup-memory.ts"],
    include: ["tests/**/*.test.ts"],
    exclude: ["node_modules", "dist"],
  },
});

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Password hashing under coverage can pass the 5 s default.
    testTimeout: 30_000,
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage/unit",
      reporter: ["text", "html", "json-summary"],
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/data/seed/**", "src/test-utils/**", "src/scripts/**"],
    },
  },
});

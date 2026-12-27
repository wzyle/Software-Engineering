import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import istanbul from "vite-plugin-istanbul";

export default defineConfig({
  plugins: [
    react(),
    istanbul({
      include: "src/*",
      exclude: ["node_modules", "cypress/", "**/*.test.{ts,tsx}"],
      extension: [".ts", ".tsx"],
      requireEnv: true, // Instrument only when VITE_COVERAGE=true is set
    }),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    // Reports written during a Cypress run must not reload the page under test.
    watch: { ignored: ["**/coverage/**", "**/.nyc_output/**"] },
    proxy: {
      "/health": "http://127.0.0.1:3000",
      "/api/v1": "http://127.0.0.1:3000",
    },
  },
  test: {
    environment: "jsdom",
    // Coverage instrumentation makes the large form tests slower than the 5 s default.
    testTimeout: 30_000,
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage/unit",
      reporter: ["text", "html", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/data/**", "src/types/**"],
    },
  },
});

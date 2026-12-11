import { defineConfig } from "cypress";
import registerCodeCoverageTasks from "@cypress/code-coverage/task";

export default defineConfig({
  e2e: {
    baseUrl: "http://127.0.0.1:5173",
    viewportWidth: 1366,
    viewportHeight: 900,
    defaultCommandTimeout: 10000,
    video: false,
    scrollBehavior: "center",
    setupNodeEvents(on, config) {
      registerCodeCoverageTasks(on, config);
      return config;
    },
  },
});

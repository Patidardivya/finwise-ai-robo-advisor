import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e/fullstack",

  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 45000,

  reporter: "list",

  use: {
    baseURL: "http://127.0.0.1:3101",
    browserName: "chromium",
    headless: true,

    viewport: {
      width: 1440,
      height: 900,
    },

    trace: "off",
    screenshot: "only-on-failure",
    video: "off",
  },

  webServer: [
    {
      command:
        "python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8100",

      url: "http://127.0.0.1:8100/health",
      reuseExistingServer: false,
      timeout: 120000,

      env: {
        FINWISE_OPENROUTER_ENABLED: "0",
        OPENROUTER_API_KEY: "",
      },
    },
    {
      command:
        "corepack pnpm run build && corepack pnpm --filter @finwise/backend build && node e2e/start-local-backend.mjs",

      url: "http://127.0.0.1:3101/api/health/db",
      reuseExistingServer: false,
      timeout: 120000,

      env: {
        VITE_API_BASE_URL: "/api",
      },
    },
  ],
});

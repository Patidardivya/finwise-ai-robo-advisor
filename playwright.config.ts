import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/public.spec.ts",

  fullyParallel: false,
  workers: 1,
  retries: 0,

  timeout: 30000,

  reporter: "list",

  use: {
    baseURL: "http://127.0.0.1:3100",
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

  webServer: {
    command:
      "corepack pnpm run build && corepack pnpm exec vite preview --host 127.0.0.1 --port 3100 --strictPort",

    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 120000,

    env: {
      VITE_API_BASE_URL: "/api",
    },
  },
});

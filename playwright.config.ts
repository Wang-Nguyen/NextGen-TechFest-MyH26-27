import { defineConfig } from "@playwright/test";

const port = 3417;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  use: { baseURL, browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: `${baseURL}/dang-ky-ngay-hoi`,
    timeout: 120_000,
    env: {
      APP_URL: baseURL,
      DATABASE_PATH: ".data/playwright.sqlite",
      TECHFEST_DATABASE_URL: "",
      RAILWAY_DEPLOYMENT_ID: "",
      MAIL_MODE: "preview",
    },
  },
});

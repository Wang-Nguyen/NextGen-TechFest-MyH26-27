import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3417);
const baseURL = `http://127.0.0.1:${port}`;
process.env.PLAYWRIGHT_DATABASE ??= `.data/playwright-${randomUUID()}.sqlite`;

export default defineConfig({
  testDir: "./tests/e2e",
  // Staff and programme fixtures share a single temporary database.
  workers: 1,
  expect: { timeout: 45_000 },
  timeout: 300_000,
  use: { baseURL, browserName: "chromium", trace: "retain-on-failure", extraHTTPHeaders: { "X-Real-IP": "192.0.2.10" } },
  webServer: {
    command: `npm run dev -- --webpack --port ${port}`,
    url: `${baseURL}/dang-nhap`,
    timeout: 120_000,
    env: {
      APP_URL: baseURL,
      DATABASE_PATH: process.env.PLAYWRIGHT_DATABASE,
      TECHFEST_DATABASE_URL: "",
      RAILWAY_DEPLOYMENT_ID: "",
      TWILIO_ACCOUNT_SID: "test",
      TWILIO_AUTH_TOKEN: "test",
      TWILIO_VERIFY_SERVICE_SID: "VA" + "a".repeat(32),
      MAIL_MODE: "preview",
      ADMIN_ALLOWED_IPS: "192.0.2.10",
      NODE_OPTIONS: [process.env.NODE_OPTIONS, "--import=./tests/e2e/microsoft-provider.mjs"].filter(Boolean).join(" "),
      MICROSOFT_TENANT_ID: "10000000-0000-0000-0000-000000000001",
      MICROSOFT_CLIENT_ID: "20000000-0000-0000-0000-000000000002",
      MICROSOFT_CLIENT_SECRET: "local-e2e-client-secret",
      MICROSOFT_ADMIN_OBJECT_ID: "30000000-0000-0000-0000-000000000003",
      GOOGLE_CLIENT_ID: "local-e2e.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "local-e2e-google-secret",
    },
  },
});

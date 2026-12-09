import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

const port = 3417;
const baseURL = `http://127.0.0.1:${port}`;
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
process.env.PLAYWRIGHT_ADMIN_TOTP ??= Array.from(randomBytes(32), byte => alphabet[byte & 31]).join("");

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
      ADMIN_USERNAME: "playwright-admin",
      ADMIN_PASSWORD: "Playwright-Local-Only",
      ADMIN_PASSWORD_HASH: "",
      ADMIN_TOTP_SECRET: process.env.PLAYWRIGHT_ADMIN_TOTP,
      ADMIN_ALLOWED_IPS: "",
    },
  },
});

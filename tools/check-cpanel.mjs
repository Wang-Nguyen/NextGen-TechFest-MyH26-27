import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

// Run after building with an HTTPS APP_URL so Next includes HSTS.
const directory = await mkdtemp(join(tmpdir(), "techfest-cpanel-"));
const database = join(directory, "test.sqlite");
const port = "38417";
const origin = "http://127.0.0.1:" + port;

async function check(trusted) {
  const server = spawn(process.execPath, ["app.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: port,
      APP_URL: "https://techfest.example.org",
      DATABASE_PATH: database,
      TECHFEST_DATABASE_URL: "",
      ADMIN_ALLOWED_IPS: "192.0.2.10",
      CPANEL_TRUST_REAL_IP: trusted ? "1" : "0",
      MAIL_MODE: "preview",
    },
  });
  const closed = once(server, "close");
  try {
    for (let attempt = 0; ; attempt++) {
      assert.equal(server.exitCode, null, "app.js exited during startup");
      try {
        const home = await fetch(origin, { signal: AbortSignal.timeout(30000) });
        await home.text();
        assert.equal(home.status, 200);
        assert.equal(home.headers.get("strict-transport-security"), "max-age=31536000");
        break;
      } catch (error) {
        if (error.cause?.code !== "ECONNREFUSED" || attempt >= 120) throw error;
        await delay(250);
      }
    }
    const db = new DatabaseSync(database);
    try {
      db.prepare("SELECT 1 FROM registrations LIMIT 1").get();
      if (trusted) {
        assert.equal(db.prepare("SELECT value FROM restart_check").get()?.value, 1);
      } else {
        db.exec("CREATE TABLE restart_check AS SELECT 1 AS value");
      }
    } finally {
      db.close();
    }
    const response = await fetch(origin + "/quyen-quan-tri-admin", {
      headers: { "X-Real-IP": "192.0.2.10" },
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
    await response.text();
    assert.equal(response.status, trusted ? 200 : 403);
  } finally {
    server.kill();
    await closed;
  }
}

try {
  await check(false);
  await check(true);
} finally {
  await rm(directory, { recursive: true, force: true, maxRetries: 3 });
}

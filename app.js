// cPanel / Passenger entry point. Configure APP_URL in the hosting environment.
const { createServer } = require("node:http");
const { isAbsolute } = require("node:path");

process.chdir(__dirname);
process.env.NODE_ENV = "production";

async function start() {
  const url = URL.parse(process.env.APP_URL);
  if (!url || url.protocol !== "https:" || url.href !== url.origin + "/" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("Set APP_URL to the public HTTPS origin in cPanel.");
  }
  if (!isAbsolute(process.env.DATABASE_PATH || "")) {
    throw new Error("Set DATABASE_PATH to an absolute persistent SQLite path in cPanel.");
  }
  const next = require("next");
  const port = Number(process.env.PORT || 3000);
  const app = next({ dev: false, dir: __dirname, port });
  await app.prepare();
  const handle = app.getRequestHandler();
  const trustProxy = process.env.CPANEL_TRUST_REAL_IP === "1";
  createServer((req, res) => {
    if (!trustProxy) delete req.headers["x-real-ip"];
    return handle(req, res);
  }).listen(port, "127.0.0.1");
}

start().catch(error => {
  console.error(error);
  process.exit(1);
});

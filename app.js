// cPanel / Passenger entry point. Configure APP_URL in the hosting environment.
const { createServer } = require("node:http");
const { isIP } = require("node:net");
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
  const trustProxy = process.env.CPANEL_TRUST_REAL_IP;
  // Google sets a host-only flow cookie. Start navigation on the callback host.
  const alias = url.host.startsWith("www.") ? url.host.slice(4) : "www." + url.host;
  createServer((req, res) => {
    if (req.headers.host?.toLowerCase().replace(/:443$/, "") === alias) {
      const target = URL.parse(req.url, url);
      if (target?.pathname === "/dang-nhap" && (req.method === "GET" || req.method === "HEAD")) {
        res.writeHead(307, { Location: url.origin + target.pathname + target.search, "Cache-Control": "no-store" });
        return res.end();
      }
      // A sign-in tab may still be open on the alias after deployment.
      if (req.method === "POST" && target?.pathname === "/auth/google") {
        res.writeHead(303, { Location: url.origin + "/dang-nhap", "Cache-Control": "no-store" });
        return res.end();
      }
    }
    if (trustProxy !== "1") delete req.headers["x-real-ip"];
    if (trustProxy === "xff-last") {
      // One trusted proxy appends its observed peer after any client-supplied entries.
      const ip = req.headers["x-forwarded-for"]?.split(",").at(-1).trim();
      if (ip && isIP(ip) && !ip.includes("%")) req.headers["x-real-ip"] = ip;
    }
    return handle(req, res);
  }).listen(port, "127.0.0.1");
}

start().catch(error => {
  console.error(error);
  process.exit(1);
});

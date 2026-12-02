"use strict";

const { parentPort, workerData } = require("node:worker_threads");
const { Client, types } = require("pg");
const { migratePostgres, writerLock, asParameter } = require("./postgres-migration.cjs");

types.setTypeParser(20, value => {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new RangeError("PostgreSQL integer exceeds the safe range");
  return number;
});
types.setTypeParser(1700, Number);

let client;
let inTransaction = false;

function toPostgres(sql) {
  let parameter = 0;
  return sql
    .replace(/\? IS NULL/g, "CAST(? AS TEXT) IS NULL")
    .replace(/json_extract\(e\.details,'\$\.coverUrl'\)/g, "(e.details::jsonb ->> 'coverUrl')")
    .replace(/'(?:[^']|'')*'|\?/g, value => value === "?" ? "$" + ++parameter : value);
}

async function connection() {
  if (client) return client;
  const next = new Client({
    connectionString: workerData.url, application_name: "techfest-app",
    connectionTimeoutMillis: 4000, statement_timeout: 7000,
  });
  next.on("error", () => {
    if (client === next) client = undefined;
  });
  try {
    await next.connect();
    await migratePostgres(next, workerData.sqlitePath);
    client = next;
    return client;
  } catch (error) {
    await next.end().catch(() => {});
    throw error;
  }
}

async function begin(target) {
  await target.query("BEGIN");
  try {
    await target.query("SELECT pg_advisory_xact_lock($1)", [writerLock]);
  } catch (error) {
    await target.query("ROLLBACK").catch(() => {});
    throw error;
  }
}

async function execute(sql, parameters) {
  if (inTransaction && !client) {
    inTransaction = false;
    throw new Error("PostgreSQL connection was lost during a transaction");
  }
  if (sql === "ROLLBACK" && !inTransaction) return;
  const target = await connection();
  if (sql === "BEGIN IMMEDIATE") {
    await begin(target);
    inTransaction = true;
    return;
  }
  if (sql === "COMMIT" || sql === "ROLLBACK") {
    try { await target.query(sql); } finally { inTransaction = false; }
    return;
  }

  const standaloneWrite = !inTransaction && /^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql);
  if (standaloneWrite) await begin(target);
  try {
    const result = await target.query(toPostgres(sql), parameters.map(asParameter));
    if (standaloneWrite) await target.query("COMMIT");
    return {
      changes: result.rowCount ?? 0,
      rows: result.rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) =>
        [key, typeof value === "boolean" ? Number(value) : value]))),
    };
  } catch (error) {
    if (standaloneWrite) await target.query("ROLLBACK").catch(() => {});
    throw error;
  }
}

parentPort.on("message", async ({ sql, parameters, port, signal }) => {
  try {
    const result = await execute(sql, parameters);
    port.postMessage({ result, inTransaction });
  } catch (error) {
    const code = /^[A-Z0-9]{5}$/.test(error.code) ? error.code : undefined;
    if (!client) console.error("TechFest PostgreSQL initialization failed.", { code, message: code ? undefined : error.message });
    port.postMessage({ failure: code || true, inTransaction });
  } finally {
    Atomics.store(signal, 0, 1);
    Atomics.notify(signal, 0);
    port.close();
  }
});

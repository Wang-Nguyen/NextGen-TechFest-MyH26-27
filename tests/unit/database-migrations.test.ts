import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { assessmentDocumentResponse, participantProgramRegistrations, perform, programRegistrationResponseCount, programRegistrationResponses, recordSharedProgramAttendance, revealProgramQr, rows, submitProgramRegistration, type Viewer } from "../../lib/admin-operations";
import { countVerified, db, listVerified } from "../../lib/store";

const globals = globalThis as typeof globalThis & { techfestDb?: ReturnType<typeof db> };
const require = createRequire(import.meta.url);
const postgresTestUrl = process.env.TECHFEST_TEST_POSTGRES_URL;
let directory: string;
let sqlitePath: string;
let sqlite: DatabaseSync | undefined;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "techfest-migrations-"));
  sqlitePath = join(directory, "fixture.sqlite");
  vi.stubEnv("DATABASE_PATH", sqlitePath);
  vi.stubEnv("TECHFEST_DATABASE_URL", "");
});

afterEach(() => {
  sqlite?.close();
  sqlite = undefined;
  delete globals.techfestDb;
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true });
});

function initializeSqlite() {
  sqlite = db() as DatabaseSync;
  rows("SELECT 1");
  return sqlite;
}

function closeSqlite() {
  sqlite?.close();
  sqlite = undefined;
  delete globals.techfestDb;
}

function seedPrograms(database: DatabaseSync) {
  database.exec(`
    INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,delivery_mode)
      VALUES('an@example.com','An','Lê','2000-01-01','+84901234567','SV001',1,'smtp');
    INSERT INTO ops_sites(id,label,venue,day,capacity,status) VALUES
      ('first','Ngày hội thứ nhất','Hội trường','2099-06-03',3,'published'),
      ('second','Ngày hội thứ hai','Hội trường','2099-06-03',3,'published');
    INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at) VALUES
      ('first',1,'Ngày hội thứ nhất','Hội trường','2099-06-03',3,1),
      ('second',1,'Ngày hội thứ hai','Hội trường','2099-06-03',3,1);
    INSERT INTO ops_site_editorial(site_id,version,details)
      VALUES('second',1,'{"registrationMode":"internal","registrationQuestions":"[]"}');
    INSERT INTO ops_tracks(id,title,rules,quota) VALUES('track','Robot','Thể lệ',1);
    INSERT INTO ops_track_approvals(track_id,author,deadline,approved_at) VALUES('track','admin',1,1);
    INSERT INTO ops_track_editorial(track_id,details,published_at) VALUES('track','{}',1);
    INSERT INTO ops_program_registrations(site_id,track_id,email,participant_name,answers,submitted_at,registration_code) VALUES
      ('first',NULL,'an@example.com','Lê An','[]',1,'0123456789abcdef0123456789abcdef'),
      (NULL,'track','an@example.com','Lê An','[]',2,NULL);
  `);
}

it("completes a partial SQLite consent and registration-code schema on restart", () => {
  const legacy = initializeSqlite();
  seedPrograms(legacy);
  legacy.exec(`
    UPDATE registrations SET consent_version='original-policy' WHERE email='an@example.com';
    ALTER TABLE registrations DROP COLUMN consented_at;
    ALTER TABLE ops_program_registrations DROP COLUMN form_version;
    DROP INDEX ops_program_registration_code;
  `);
  closeSqlite();

  initializeSqlite();
  expect(rows("SELECT consent_version,consented_at FROM registrations")).toEqual([
    { consent_version: "original-policy", consented_at: null },
  ]);
  const codes = rows("SELECT registration_code FROM ops_program_registrations ORDER BY submitted_at");
  expect(codes).toEqual([
    { registration_code: "0123456789abcdef0123456789abcdef" },
    { registration_code: expect.stringMatching(/^[a-f0-9]{32}$/) },
  ]);
  expect(rows("SELECT name FROM sqlite_schema WHERE name='ops_program_registration_code'")).toHaveLength(1);
  expect(rows("SELECT form_version FROM ops_program_registrations")).toEqual([{ form_version: null }, { form_version: null }]);
  closeSqlite();
  initializeSqlite();
  expect(rows("SELECT registration_code FROM ops_program_registrations ORDER BY submitted_at")).toEqual(codes);
});

type PgClient = {
  connect(): Promise<void>;
  end(): Promise<void>;
  query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
};

it.skipIf(!postgresTestUrl)("imports SQLite and restores missing PostgreSQL admin sort columns with a repeatable upgrade", async () => {
  const base = new URL(postgresTestUrl!);
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(base.hostname);
  const { Client } = require("pg") as { Client: new (options: { connectionString: string }) => PgClient };
  const { migratePostgres } = require("../../lib/postgres-migration.cjs") as {
    migratePostgres(client: Pick<PgClient, "query">, path: string): Promise<void>;
  };
  const management = new Client({ connectionString: base.href });
  const testDatabaseName = "techfest_test_" + randomUUID().replaceAll("-", "");
  const target = new URL(base);
  target.pathname = "/" + testDatabaseName;
  const connection = new Client({ connectionString: target.href });
  const concurrentConnection = new Client({ connectionString: target.href });
  seedPrograms(initializeSqlite());
  closeSqlite();
  await management.connect();
  try {
    await management.query(`CREATE DATABASE "${testDatabaseName}"`);
    try {
      vi.stubEnv("TECHFEST_DATABASE_URL", target.href);
      await connection.connect();
      try {
        const interrupted = {
          query(sql: string, values?: unknown[]) {
            if (sql.startsWith("CREATE FUNCTION json_valid")) throw new Error("Synthetic migration interruption");
            return connection.query(sql, values);
          },
        };
        await expect(migratePostgres(interrupted, sqlitePath)).rejects.toThrow("Synthetic migration interruption");
        expect((await connection.query("SELECT to_regclass('public.techfest_schema') AS marker")).rows).toEqual([{ marker: null }]);
        await concurrentConnection.connect();
        try {
          await Promise.all([migratePostgres(connection, sqlitePath), migratePostgres(concurrentConnection, sqlitePath)]);
        } finally {
          await concurrentConnection.end();
        }
        expect(participantProgramRegistrations("an@example.com").map(record => record.kind)).toEqual(["contest", "event"]);
        expect(rows("SELECT id FROM ops_sites ORDER BY rowid DESC")).toEqual([{ id: "second" }, { id: "first" }]);
        const before = await connection.query("SELECT id,rowid FROM ops_sites ORDER BY rowid");
        await connection.query(`ALTER TABLE ops_article_categories DROP COLUMN rowid;
          ALTER TABLE ops_program_registrations DROP COLUMN form_version;
          ALTER TABLE ops_banks DROP COLUMN document, DROP COLUMN published_at;
          DROP TABLE ops_program_guest_attendance;
          DROP TABLE ops_program_qr;
          UPDATE techfest_schema SET version=14`);
        delete globals.techfestDb;
        expect(rows("SELECT id FROM ops_article_categories ORDER BY rowid DESC")).toEqual([]);
        delete globals.techfestDb;
        expect(rows("SELECT version FROM techfest_schema")).toEqual([{ version: 18 }]);
        await connection.query(`CREATE UNIQUE INDEX ops_banks_published_track ON ops_banks(track) WHERE published_at IS NOT NULL;
          UPDATE techfest_schema SET version=17`);
        await migratePostgres(connection, sqlitePath);
        expect((await connection.query("SELECT to_regclass('ops_banks_published_track') AS old_index")).rows)
          .toEqual([{ old_index: null }]);
        expect(rows("SELECT form_version FROM ops_program_registrations")).toEqual([{ form_version: null }, { form_version: null }]);
        expect((await connection.query("SELECT id,rowid FROM ops_sites ORDER BY rowid")).rows).toEqual(before.rows);
        expect(countVerified("smtp", "LE AN")).toBe(1);
        expect(listVerified("smtp", 5, 0, "0901234567")).toMatchObject([{ email: "an@example.com" }]);
        expect(countVerified("smtp", "%")).toBe(0);
        const participant = { email: "an@example.com", firstName: "An", lastName: "Lê" };
        expect(submitProgramRegistration("events", "second", "[]", participant, new FormData()).ok).toBe(true);
        expect(rows("SELECT form_version FROM ops_program_registrations WHERE site_id='second'")).toEqual([
          { form_version: expect.stringMatching(/^[a-f0-9]{64}$/) },
        ]);
        const admin: Viewer = { id: "administrator", role: "administrator", name: "Admin", scope: null };
        const pdf = "%PDF-1.4\n%%EOF";
        const draft = new FormData();
        draft.set("operation", "bank");
        draft.set("title", "Bài đánh giá thử");
        draft.set("track", "digital");
        draft.set("assessmentFile", new File([pdf], "de-bai.pdf"));
        await perform(admin, "tests", draft, "smtp");
        const bankId = String(rows("SELECT id FROM ops_banks")[0].id);
        expect(assessmentDocumentResponse(bankId).status).toBe(404);
        const publish = new FormData();
        publish.set("id", bankId);
        publish.set("operation", "approve");
        await perform({ ...admin, id: "reviewer" }, "tests", publish, "smtp");
        publish.set("operation", "bank-publish");
        await perform(admin, "tests", publish, "smtp");
        expect(await assessmentDocumentResponse(bankId).text()).toBe(pdf);
        expect(programRegistrationResponseCount(admin, "events", "second")).toBe(1);
        expect(programRegistrationResponses(admin, "events", "second", { limit: 10, offset: 0 })).toHaveLength(1);
        expect(programRegistrationResponses(admin, "events", "second", { limit: 10, offset: 10 })).toEqual([]);
        await connection.query("UPDATE ops_site_versions SET day='2000-06-03' WHERE site_id='second'");
        const qr = revealProgramQr(admin, "events", "second");
        expect(recordSharedProgramAttendance("check-in", qr.checkInToken, participant.email, "smtp")).toMatchObject({ repeated: false });
        expect(recordSharedProgramAttendance("check-out", qr.checkOutToken, participant.email, "smtp")).toMatchObject({ repeated: false });
        expect(revealProgramQr(admin, "events", "second")).toEqual(qr);
      } finally {
        await connection.end();
      }
    } finally {
      await management.query(`DROP DATABASE "${testDatabaseName}" WITH (FORCE)`);
    }
  } finally {
    await management.end();
  }
}, 90_000);

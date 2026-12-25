import { assignReviewer } from "../../lib/assessment-store";
import sharp from "sharp";
import { register, upload, submit, evidence, mine } from "../../lib/experience";
import { listPeople, activityStats } from "../../lib/experience-list";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { personalQrPayload, participantActivities, libraryFiles, libraryFileBytes, assessmentDocumentResponse, participantProgramRegistrations, perform, programRegistrationResponseCount, programRegistrationResponses, recordSharedProgramAttendance, revealProgramQr, rows, submitProgramRegistration, type Viewer } from "../../lib/admin-operations";
import { countVerified, db, listVerified } from "../../lib/store";
import { assessmentDemos } from "../../lib/assessment-demo";
import { assessmentVersions, assessmentAttempts, assessmentAttemptReview, deleteOnlineVersion, renameOnlineVersion, grantOnlineAttempt, latestReleasedAssessments, onlineAssessmentAttempt, onlineAssessmentCatalog,
  onlineAssessmentDashboard, persistOnlineAssessment, releaseOnlineAttempts, saveOnlineDefinition, setOnlineState, startOnlineAssessment } from "../../lib/assessment-store";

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
      VALUES('second',1,'{"registrationMode":"internal","registrationQuestions":"[]","agenda":"08:00|Cụm A"}');
    INSERT INTO ops_tracks(id,title,rules,quota) VALUES('track','Robot','Thể lệ',1);
    INSERT INTO ops_track_approvals(track_id,author,deadline,approved_at) VALUES('track','admin',1,1);
    INSERT INTO ops_track_editorial(track_id,details,published_at) VALUES('track','{}',1);
    INSERT INTO ops_program_registrations(site_id,track_id,email,participant_name,answers,submitted_at,registration_code) VALUES
      ('first',NULL,'an@example.com','Lê An','[]',1,'0123456789abcdef0123456789abcdef'),
      (NULL,'track','an@example.com','Lê An','[]',2,NULL);
  `);
}

function exerciseOnlineAssessment() {
  const admin = { id: "administrator", role: "administrator" };
  const email = "an@example.com";
  const definition = assessmentDemos[0];
  const version = saveOnlineDefinition(admin, definition, undefined, undefined, [], true);
  expect(saveOnlineDefinition(admin, definition, undefined, undefined, [], true)).toBe(version);
  expect(onlineAssessmentCatalog()).toEqual([]);
  const disposable = saveOnlineDefinition(admin, definition);
  expect(() => deleteOnlineVersion({ ...admin, role: "operations" }, disposable)).toThrow();
  deleteOnlineVersion(admin, disposable);
  renameOnlineVersion(admin, version, "Đánh giá chính thức");
  expect(()=>setOnlineState(admin,version,"published")).toThrow("Cần người khác");
  assignReviewer(admin,version,"reviewer");
  setOnlineState({id:"reviewer",role:"super"},version,"published");

  expect(() => renameOnlineVersion(admin, version, "Tên mới")).toThrow("bản nháp");
  expect(() => saveOnlineDefinition(admin, definition, undefined, version)).toThrow("bản nháp");
  const id = startOnlineAssessment(version, email);

  expect(onlineAssessmentCatalog()[0].title).toBe("Đánh giá chính thức");
  expect(onlineAssessmentAttempt(id, email)?.title).toBe("Đánh giá chính thức");
  expect(startOnlineAssessment(version, email)).toBe(id);
  const active = onlineAssessmentAttempt(id, email);
  expect(active?.status).toBe("active");
  expect(active?.questions?.[0]).not.toHaveProperty("answer");
  expect(onlineAssessmentAttempt(id, "someone-else@example.com")).toBeUndefined();
  expect(() => persistOnlineAssessment(id, "someone-else@example.com", 0, { answers: {}, flags: [], position: 0 })).toThrow();
  const question = definition.questions[0];
  const correctLabel = question.options.find(option => question.answer.includes(option.id))!.label;
  const opaqueOption = active!.questions![0].options.find(option => option.label === correctLabel)!.id;
  expect(opaqueOption).not.toBe(question.answer[0]);
  const draft = { answers: { [question.id]: [opaqueOption] }, flags: [question.id], position: 1 };
  const draftWithClientScore = { ...draft, total: 100 };
  expect(persistOnlineAssessment(id, email, 0, draftWithClientScore)).toEqual({ revision: 1 });
  expect(onlineAssessmentAttempt(id, email)?.draft).toEqual(draft);
  expect(assessmentAttemptReview(version, id)?.answers[question.id]).toEqual(question.answer);
  expect(assessmentAttemptReview(disposable, id)).toBeUndefined();
  expect(persistOnlineAssessment(id, email, 0, { ...draft, position: 0 })).toEqual({ conflict: true, revision: 1 });
  expect(persistOnlineAssessment(id, email, 1, draft, true)).toEqual({ submitted: true, revision: 2 });
  expect(persistOnlineAssessment(id, email, 1, draft, true)).toEqual({ submitted: true, revision: 2 });
  expect(onlineAssessmentAttempt(id, email)?.result).toBeUndefined();
  expect(latestReleasedAssessments(email)).toEqual([]);
  expect(() => startOnlineAssessment(version, email)).toThrow();
  expect(assessmentAttempts(version, "@example.com", "submitted").rows).toHaveLength(1);
  expect(onlineAssessmentDashboard(version, "smtp")).toMatchObject({ people: 1, completed: 1, unstarted: 0, released: 0 });
  expect(releaseOnlineAttempts(admin, version, id)).toBe(1);
  expect(releaseOnlineAttempts(admin, version)).toBe(0);
  expect(onlineAssessmentAttempt(id, email)?.result).toMatchObject({ track: "digital" });
  expect(onlineAssessmentAttempt(id, email)?.result).not.toMatchObject({ total: 100 });
  expect(onlineAssessmentDashboard(version, "smtp")).toMatchObject({ released: 1, digitalAverage: expect.any(Number), levels: { "Nền tảng": 1 } });
  expect(latestReleasedAssessments(email)).toMatchObject([{ id }]);
  grantOnlineAttempt(admin, version, id);
  const fresh = startOnlineAssessment(version, email);
  expect(fresh).not.toBe(id);
  const deadline = Number(onlineAssessmentAttempt(fresh, email)?.deadline);
  vi.spyOn(Date, "now").mockReturnValue(deadline + 1);
  try {
    expect(onlineAssessmentAttempt(fresh, email)).toMatchObject({ status: "submitted", submittedAt: deadline, answered: 0 });
  } finally {
    vi.restoreAllMocks();
  }
  const next = saveOnlineDefinition(admin, { ...definition, title: "Phiên bản mới" }, version);
  assignReviewer(admin,next,"reviewer");
  setOnlineState({id:"reviewer",role:"super"},next,"published");
  expect(() => renameOnlineVersion(admin, version, "Tên mới")).toThrow("bản nháp");
  deleteOnlineVersion(admin, version);
  expect(assessmentVersions(admin).find(item => item.id === version)?.hidden).toBeTruthy();
  expect(() => renameOnlineVersion(admin, version, "Tên mới")).toThrow("bản nháp");
  expect(onlineAssessmentCatalog().map(item => item.id)).toEqual([next]);
  expect(onlineAssessmentAttempt(id, email)?.result).toMatchObject({ track: "digital" });
  const career = saveOnlineDefinition(admin, assessmentDemos[1]);
  assignReviewer(admin,career,"reviewer");
  setOnlineState({id:"reviewer",role:"super"},career,"published");
  const careerAttempt = startOnlineAssessment(career, email);
  const likert = assessmentDemos[1].questions[0];
  const careerDraft = { answers: { [likert.id]: ["5"] }, flags: [], position: 0 };
  expect(persistOnlineAssessment(careerAttempt, email, 0, careerDraft)).toEqual({ revision: 1 });
  expect(onlineAssessmentAttempt(careerAttempt, email)?.draft).toEqual(careerDraft);
  expect(persistOnlineAssessment(careerAttempt, email, 1, careerDraft, true)).toEqual({ submitted: true, revision: 2 });
  expect(releaseOnlineAttempts(admin, career, careerAttempt)).toBe(1);
  expect(onlineAssessmentAttempt(careerAttempt, email)?.result).toMatchObject({ track: "career", holland: "R" });
  expect(latestReleasedAssessments(email)).toHaveLength(2);
}

it("stores versioned online attempts and releases results privately in SQLite", () => {
  seedPrograms(initializeSqlite());
  exerciseOnlineAssessment();
});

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
  const categories = Array.from({ length: 7 }, (_, index) => ({ id: `category-${index}` }));
  const insertCategory = db().prepare("INSERT INTO ops_article_categories(id,name,name_key) VALUES(?,?,?)");
  for (const { id } of categories) insertCategory.run(id, id, id);
  db().prepare("INSERT INTO ops_day_reminders VALUES(?,?,?,?)").run("0123456789abcdef0123456789abcdef","2027-01-01",1,2);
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
        expect(rows("SELECT event_day,sent FROM ops_day_reminders")).toEqual([{event_day:"2027-01-01",sent:2}]);
        expect(participantProgramRegistrations("an@example.com").map(record => record.kind)).toEqual(["contest", "event"]);
        expect(rows("SELECT id FROM ops_sites ORDER BY rowid DESC")).toEqual([{ id: "second" }, { id: "first" }]);
        const before = await connection.query("SELECT id,rowid FROM ops_sites ORDER BY rowid");
        await connection.query(`ALTER TABLE ops_article_categories DROP COLUMN rowid;
          ALTER TABLE ops_program_registrations DROP COLUMN form_version;
          ALTER TABLE ops_banks DROP COLUMN document, DROP COLUMN published_at;
          DROP TABLE ops_experience_marks,ops_experience_photos,ops_experience_versions,ops_experience_images,
            ops_experience_members,ops_experience_work,ops_experience_mentors,ops_experiences;
          DROP TABLE ops_activity_visits,ops_activity_qr,ops_personal_qr;
          DROP TABLE ops_program_guest_attendance;
          DROP TABLE ops_program_qr;
          UPDATE techfest_schema SET version=14`);
        delete globals.techfestDb;
        const restored = rows("SELECT id FROM ops_article_categories ORDER BY rowid DESC");
        expect(restored).toHaveLength(categories.length);
        expect(restored).toEqual(expect.arrayContaining(categories));
        delete globals.techfestDb;
        expect(rows("SELECT version FROM techfest_schema")).toEqual([{ version: 24 }]);
        await connection.query(`CREATE UNIQUE INDEX ops_banks_published_track ON ops_banks(track) WHERE published_at IS NOT NULL;
          DROP TABLE ops_experience_marks,ops_experience_photos,ops_experience_versions,ops_experience_images,
            ops_experience_members,ops_experience_work,ops_experience_mentors,ops_experiences;
          DROP TABLE ops_activity_visits,ops_activity_qr,ops_personal_qr;
          DROP TABLE ops_assessment_question_use,ops_assessment_attempts,ops_assessment_grants,
            ops_assessment_questions,ops_assessment_media,ops_assessment_versions;
          UPDATE techfest_schema SET version=17`);
        await migratePostgres(connection, sqlitePath);
        expect((await connection.query("SELECT to_regclass('ops_banks_published_track') AS old_index")).rows)
          .toEqual([{ old_index: null }]);
        expect((await connection.query("SELECT to_regclass('ops_assessment_attempts') AS assessment_table")).rows)
          .toEqual([{ assessment_table: "ops_assessment_attempts" }]);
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
        await connection.query("DROP TABLE ops_media_details");
        await migratePostgres(connection, sqlitePath);
        const media = new FormData();
        media.set("operation", "media-upload");
        media.set("resource", "on");
        media.append("mediaFile", new File(["%PDF-1.4"], "check.pdf", { type: "application/pdf" }));
        await perform(admin, "content", media, "smtp");
        const [file] = libraryFiles(true);
        expect(file).toMatchObject({ format: "PDF", size: 8, resource: true });
        expect(Buffer.from(libraryFileBytes(file.id, 1, 3)!).toString()).toBe("PDF");
        exerciseOnlineAssessment();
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
        publish.set("operation", "bank-publish");
        await perform(admin, "tests", publish, "smtp");
        expect(await assessmentDocumentResponse(bankId).text()).toBe(pdf);
        expect(programRegistrationResponseCount(admin, "events", "second")).toBe(1);
        expect(programRegistrationResponses(admin, "events", "second", { limit: 10, offset: 0 })).toHaveLength(1);
        expect(programRegistrationResponses(admin, "events", "second", { limit: 10, offset: 10 })).toEqual([]);
        await connection.query("UPDATE ops_site_versions SET day='2000-06-03' WHERE site_id='second'");
        const qr = revealProgramQr(admin, "events", "second");
        expect(recordSharedProgramAttendance("check-in", qr.checkInToken, participant.email, "smtp")).toMatchObject({ repeated: false });
        expect(personalQrPayload(participant.email)).toMatch(/^TF-USER-[a-f0-9]{32}$/);
        expect(recordSharedProgramAttendance("activity", qr.activities[0].token, participant.email, "smtp").message).toContain("hoàn thành");
        expect(participantActivities("events", "second", participant.email)[0].scannedAt).toEqual(expect.any(Number));
        expect(recordSharedProgramAttendance("check-out", qr.checkOutToken, participant.email, "smtp")).toMatchObject({ repeated: false });
        expect(revealProgramQr(admin, "events", "second")).toEqual(qr);
        const work=register(participant.email,"poster","","smtp",0);
        const proof=await sharp({create:{width:25,height:15,channels:3,background:"red"}}).png().toBuffer();
        const image=await upload(participant.email,work,new File([new Uint8Array(proof)],"proof.png",{type:"image/png"}));
        const form=new FormData();
        form.set("intent","submit");form.set("revision","0");form.set("image",image);
        submit(participant.email,work,form);
        delete globals.techfestDb;
        expect(mine(participant.email)[0].state).toBe("sent");
        expect(activityStats(admin)[0].waiting).toBe(1);
        expect(listPeople(admin,{xp:"poster"}).total).toBe(1);
        expect(evidence(image,false,undefined,admin).length).toBeGreaterThan(0);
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

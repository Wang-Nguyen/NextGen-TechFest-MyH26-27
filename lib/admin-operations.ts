import { permitted, eligible, type Capability } from "./access-policy";
import { defaults, navigation, publicPaths, type SiteOptions } from "./site-options";
import { sameProgramUnit } from "./program-unit";
import { accountSchema } from "./account-schema.cjs";
import { assessmentSchema } from "./assessment-schema.cjs";
import { bookingSchema } from "./booking-schema.cjs";
import { experienceSchema } from "./experience-schema.cjs";
import { activitySchema } from "./activity-schema.cjs";
import { adminPath } from "./admin-path";
import { randomBytes, randomUUID } from "node:crypto";
import type { SQLInputValue } from "node:sqlite";
import sharp from "sharp";
import { articleAttachmentId, articleAttachmentIds, articleAttachmentPath, articleImageMaxBytes, articleImageUrl, encodeArticleDocument, maxArticleUploads, readArticleDocument } from "./article-document";
import { articleFormat, parseArticleDate } from "./article-editorial";
import { articleFileError, readArticleFile } from "./article-file-server";
import { categoryKey } from "./page-categories";
import { assessmentChoices, assessmentLetters, recognizedQuestionLimit, assessmentImportColumns, enrolmentImportColumns, legacyEnrolmentColumns } from "./admin-import-columns";
import { readAdminWorkbook, type WorkbookLayout } from "./admin-workbook";
import { encodeAssessmentMcq } from "./assessment-mcq";
import { assessmentPdfText, parseAssessmentText, readAssessmentDocx } from "./assessment-docx";
import { participantFilter, ownerAuthenticator, adminCredentials, ownerSettings, ownerUsername, administratorEmail, adminSessionKind, clearParticipantAccountAccess, db, hash, newToken, participantSearch, revokeAdminSessions, sessionDuration, type AdminSessionKind } from "./store";
import { isValidEmail, normalizePhone, readRegistration, type DeliveryMode } from "./registration";
import { normalizeTotpSecret } from "./totp";

import { pageWindow } from "./admin-pagination";
import { readAttendancePassCode, readPersonalCode, readProgramAttendanceCode, sharedAttendanceTarget, type SharedAttendanceTarget } from "./program-attendance-code";
import { contestTeamRegistration, readTeamRegistration, type TeamRegistration } from "./team-registration";
import { programWordError, contestFields, contestFormats, editorialData, eventFields, eventRegistrationDeadline, localProgramDateTime, maxProgramCapacity, missingProgramFields, programRegistrationStatus, programSchedule, programTimePattern, registrationAnswerLimits, registrationQuestions, teamSizeError, validProgramDay, type ProgramKind } from "./program-editorial";

export const roles = {
  super: "Super Admin",
  administrator: "Admin",
  editor: "Agency",
  operations: "Ban điều hành",
  coordinator: "Điều phối điểm",
  checkin: "Nhân viên check-in",
  school: "Đại diện trường",
  mentor: "Mentor",
  judge: "Giám khảo",

  approver: "Người duyệt nội dung",
  auditor: "Kiểm tra báo cáo",
} as const;
// Other role codes remain for displaying historical audits only.
export const activeRoles = {super:roles.super, administrator:roles.administrator, editor:roles.editor};
export function activeRole(value:unknown): value is keyof typeof activeRoles {
  return typeof value==="string" && Object.hasOwn(activeRoles,value);
}
export function isSuperAdmin(viewer:Viewer | undefined) {
  return viewer?.role==="super";
}
export type Role = keyof typeof roles;
export type Viewer = { directoryRole?: "super" | "operations"; revoked?: Capability[]; id: string; name: string; role: Role; scope: string | null };

export const permissions = {
  events: ["operations", "coordinator"],
  sites: ["operations", "coordinator"],
  schools: ["operations"],
  attendance: ["operations", "coordinator", "checkin", "school", "mentor"],
  tests: ["operations", "coordinator", "mentor", "school"],
  contests: ["operations", "judge"],
  content: ["operations","editor","approver"],
  reports: ["operations","coordinator","school","auditor"],
  staff: [],
  participants: [],
  audit: [],
} satisfies Record<string, Role[]>;
export type Module = keyof typeof permissions;

export function can(viewer: Viewer, module: Module) {
  if (!Object.hasOwn(permissions,module)) return false;
  if (module==="staff" || module==="audit") return isSuperAdmin(viewer);
  if (module==="schools") return (globalOperator(viewer) || !!viewer.directoryRole) && !viewer.revoked?.includes("schools");
  if (module==="reports") return permitted(viewer,"reports") && (viewer.role!=="school" || !!viewer.scope);
  if (module==="content") return permitted(viewer,"author") || permitted(viewer,"moderate");
  return hasAdminAccess(viewer) || (permissions[module] as Role[]).includes(viewer.role);
}

export function hasAdminAccess(viewer: Viewer | undefined): viewer is Viewer & { role: AdminSessionKind } {
  return viewer?.role === "administrator" || viewer?.role === "super";
}

// Operational administration is shared. System settings and security require isSuperAdmin.
export function isAdministrator(viewer: Viewer | undefined):boolean { return hasAdminAccess(viewer); }

let initialized: ReturnType<typeof db> | undefined;

const retiredKeys = ["Giới thiệu", "Trang chủ", "Ngày hội", "Cuộc thi", "Đánh giá năng lực", "Hướng dẫn", "Trường học"].map(categoryKey);

function initializePageCategories(connection: ReturnType<typeof db>) {
  // The foreign key cascades only to category links, preserving the articles.
  connection.prepare("DELETE FROM ops_article_categories WHERE name_key IN (" + retiredKeys.map(() => "?").join(",") + ")").run(...retiredKeys);
  initialized = connection;
  return connection;
}

function requireCustomCategory(id: string) {
  const category = articleCategory(id);
  requireRule(category, "Danh mục không còn tồn tại.");
}

function storage() {
  const connection = db();
  if (initialized === connection) return connection;
  if (process.env.TECHFEST_DATABASE_URL) return initializePageCategories(connection);
  connection.exec(`
    CREATE TABLE IF NOT EXISTS ops_sites(
      id TEXT PRIMARY KEY, label TEXT NOT NULL, venue TEXT NOT NULL, day TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK(capacity > 0), status TEXT NOT NULL DEFAULT 'draft'
        CHECK(status IN ('draft','published'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_site_versions(
      site_id TEXT NOT NULL REFERENCES ops_sites(id), version INTEGER NOT NULL,
      label TEXT NOT NULL, venue TEXT NOT NULL, day TEXT NOT NULL, capacity INTEGER NOT NULL,
      author TEXT, saved_at INTEGER, published_at INTEGER, published_by TEXT,
      PRIMARY KEY(site_id,version)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_site_editorial(
      site_id TEXT NOT NULL, version INTEGER NOT NULL, details TEXT NOT NULL,
      PRIMARY KEY(site_id,version), FOREIGN KEY(site_id,version) REFERENCES ops_site_versions(site_id,version)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_site_reviews(
      site_id TEXT NOT NULL, version INTEGER NOT NULL, submitted_by TEXT NOT NULL, submitted_at INTEGER NOT NULL,
      approved_by TEXT, approved_at INTEGER,
      CHECK(approved_by IS NULL OR approved_by<>submitted_by),
      PRIMARY KEY(site_id,version), FOREIGN KEY(site_id,version) REFERENCES ops_site_versions(site_id,version)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_program_images(
      id TEXT PRIMARY KEY, mime TEXT NOT NULL, content BLOB NOT NULL
    ) STRICT;
    INSERT OR IGNORE INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
      SELECT s.id,1,s.label,s.venue,s.day,s.capacity,CASE WHEN s.status='published' THEN 0 END
      FROM ops_sites s WHERE NOT EXISTS (SELECT 1 FROM ops_site_versions v WHERE v.site_id=s.id);
    CREATE TABLE IF NOT EXISTS ops_slots(
      id TEXT PRIMARY KEY, site_id TEXT NOT NULL REFERENCES ops_sites(id),
      team TEXT NOT NULL, starts TEXT NOT NULL, ends TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK(capacity > 0), UNIQUE(site_id,team,starts)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_schools(id TEXT PRIMARY KEY, label TEXT NOT NULL COLLATE NOCASE UNIQUE) STRICT;
    CREATE TABLE IF NOT EXISTS ops_school_members(
      email TEXT PRIMARY KEY REFERENCES registrations(email), school_id TEXT NOT NULL REFERENCES ops_schools(id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_zones(
      id TEXT PRIMARY KEY, label TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('site','school'))
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS ops_zones_label_kind ON ops_zones(LOWER(label), kind);
    CREATE TABLE IF NOT EXISTS ops_zone_sites(
      zone_id TEXT NOT NULL REFERENCES ops_zones(id) ON DELETE CASCADE,
      site_id TEXT NOT NULL REFERENCES ops_sites(id),
      PRIMARY KEY(zone_id, site_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_zone_schools(
      zone_id TEXT NOT NULL REFERENCES ops_zones(id) ON DELETE CASCADE,
      school_id TEXT NOT NULL REFERENCES ops_schools(id),
      PRIMARY KEY(zone_id, school_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_groups(
      id TEXT PRIMARY KEY, site_id TEXT NOT NULL REFERENCES ops_sites(id),
      school_id TEXT NOT NULL REFERENCES ops_schools(id), expected INTEGER NOT NULL CHECK(expected > 0),
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved')), UNIQUE(site_id,school_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_group_details(
      group_id TEXT PRIMARY KEY REFERENCES ops_groups(id), contact_name TEXT, contact_email TEXT, contact_phone TEXT, closed_at INTEGER
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_roster(
      id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES ops_groups(id),
      site_id TEXT NOT NULL REFERENCES ops_sites(id), email TEXT NOT NULL REFERENCES registrations(email),
      code TEXT NOT NULL UNIQUE, checked_at INTEGER, UNIQUE(site_id,email)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_progress(
      member_id TEXT NOT NULL REFERENCES ops_roster(id), track TEXT NOT NULL CHECK(track IN ('digital','career')),
      status TEXT NOT NULL CHECK(status IN ('paper','done')), source TEXT NOT NULL, score INTEGER CHECK(score BETWEEN 0 AND 100),
      PRIMARY KEY(member_id,track)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_progress_history(
      id INTEGER PRIMARY KEY, member_id TEXT NOT NULL REFERENCES ops_roster(id),
      track TEXT NOT NULL, status TEXT NOT NULL, source TEXT NOT NULL, score INTEGER,
      actor TEXT NOT NULL, recorded INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_career_paper_answers(
      history_id INTEGER PRIMARY KEY REFERENCES ops_progress_history(id), answers TEXT NOT NULL CHECK(json_valid(answers))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_banks(
      id TEXT PRIMARY KEY, track TEXT NOT NULL CHECK(track IN ('digital','career')), version INTEGER NOT NULL,
      title TEXT NOT NULL, questions TEXT NOT NULL, author TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'review' CHECK(status IN ('review','approved')),
      document BLOB, published_at INTEGER, UNIQUE(track,version)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_bank_answer_keys(
      bank_id TEXT PRIMARY KEY REFERENCES ops_banks(id) ON DELETE CASCADE, answers TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_profiles(
      member_id TEXT PRIMARY KEY REFERENCES ops_roster(id), summary TEXT NOT NULL, author TEXT NOT NULL,
      released INTEGER
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_profile_editors(
      member_id TEXT PRIMARY KEY REFERENCES ops_profiles(member_id) ON DELETE CASCADE, editor_id TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_tracks(
      id TEXT PRIMARY KEY, title TEXT NOT NULL UNIQUE, rules TEXT NOT NULL,
      quota INTEGER NOT NULL DEFAULT 0 CHECK(quota >= 0)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_removed_tracks(
      track_id TEXT PRIMARY KEY REFERENCES ops_tracks(id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_track_approvals(
      track_id TEXT PRIMARY KEY REFERENCES ops_tracks(id), author TEXT NOT NULL, deadline INTEGER NOT NULL,
      approved_by TEXT, approved_at INTEGER, CHECK(approved_by IS NULL OR approved_by<>author)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_track_editorial(
      track_id TEXT PRIMARY KEY REFERENCES ops_tracks(id), details TEXT NOT NULL, published_at INTEGER
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_program_endings(
      site_id TEXT UNIQUE REFERENCES ops_sites(id), track_id TEXT UNIQUE REFERENCES ops_tracks(id),
      ended_at INTEGER NOT NULL, CHECK((site_id IS NULL) <> (track_id IS NULL))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_removed_sites(
      site_id TEXT PRIMARY KEY REFERENCES ops_sites(id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_program_registrations(
      site_id TEXT REFERENCES ops_sites(id), track_id TEXT REFERENCES ops_tracks(id),
      email TEXT NOT NULL REFERENCES registrations(email) ON DELETE CASCADE,
      participant_name TEXT NOT NULL, answers TEXT NOT NULL, submitted_at INTEGER NOT NULL, form_version TEXT,
      CHECK((site_id IS NULL) <> (track_id IS NULL)),
      UNIQUE(site_id,email), UNIQUE(track_id,email)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ops_program_registrations_email ON ops_program_registrations(email);
    CREATE TABLE IF NOT EXISTS ops_entries(
      id TEXT PRIMARY KEY, track_id TEXT NOT NULL REFERENCES ops_tracks(id), alias TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL, submission TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'review' CHECK(status IN ('review','approved','published')),
      result INTEGER CHECK(result BETWEEN 0 AND 100), finalist INTEGER NOT NULL DEFAULT 0 CHECK(finalist IN (0,1))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_contest_submissions(
      entry_id TEXT NOT NULL REFERENCES ops_entries(id), version INTEGER NOT NULL,
      content TEXT NOT NULL, recorded INTEGER, author TEXT, PRIMARY KEY(entry_id, version)
    ) STRICT;
    INSERT OR IGNORE INTO ops_contest_submissions(entry_id,version,content)
      SELECT e.id,1,e.submission FROM ops_entries e
      WHERE NOT EXISTS (SELECT 1 FROM ops_contest_submissions x WHERE x.entry_id=e.id);
    CREATE TABLE IF NOT EXISTS ops_assignments(
      entry_id TEXT NOT NULL REFERENCES ops_entries(id), judge_id TEXT NOT NULL,
      PRIMARY KEY(entry_id,judge_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_marks(
      entry_id TEXT NOT NULL, judge_id TEXT NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
      PRIMARY KEY(entry_id,judge_id),
      FOREIGN KEY(entry_id,judge_id) REFERENCES ops_assignments(entry_id,judge_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_content(
      id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','approved','published','archived')),
      published_at INTEGER
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_article_editorial(
      article_id TEXT PRIMARY KEY REFERENCES ops_content(id) ON DELETE CASCADE,
      slug TEXT NOT NULL, excerpt TEXT NOT NULL, featured INTEGER NOT NULL CHECK(featured IN (0,1))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_article_presentation(
      article_id TEXT PRIMARY KEY REFERENCES ops_content(id) ON DELETE CASCADE,
      display_at INTEGER, byline TEXT NOT NULL DEFAULT '',
      format TEXT NOT NULL DEFAULT 'rich' CHECK(format IN ('rich','document','video')),
      media_url TEXT NOT NULL DEFAULT '',
      show_on_home INTEGER NOT NULL DEFAULT 1 CHECK(show_on_home IN (0,1)),
      sitewide INTEGER NOT NULL DEFAULT 0 CHECK(sitewide IN (0,1))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_article_files(
      id TEXT PRIMARY KEY,
      article_id TEXT NOT NULL UNIQUE REFERENCES ops_content(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK(kind IN ('document','video')),
      name TEXT NOT NULL, mime TEXT NOT NULL, content BLOB NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_content_reviewers(
      content_id TEXT PRIMARY KEY REFERENCES ops_content(id), reviewer_id TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_article_categories(
      id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_article_category_links(
      article_id TEXT NOT NULL REFERENCES ops_content(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES ops_article_categories(id) ON DELETE CASCADE,
      PRIMARY KEY(article_id,category_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_article_covers(
      article_id TEXT PRIMARY KEY REFERENCES ops_content(id) ON DELETE CASCADE,
      alt TEXT NOT NULL, content BLOB NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_article_images(
      id TEXT PRIMARY KEY,
      article_id TEXT NOT NULL REFERENCES ops_content(id) ON DELETE CASCADE,
      content BLOB NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ops_article_images_by_article ON ops_article_images(article_id);
    CREATE TABLE IF NOT EXISTS ops_media_library(
      id TEXT PRIMARY KEY, name TEXT NOT NULL, author TEXT NOT NULL, created_at INTEGER NOT NULL, content BLOB NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_media_details(
      media_id TEXT PRIMARY KEY REFERENCES ops_media_library(id) ON DELETE CASCADE,
      mime TEXT NOT NULL, format TEXT NOT NULL, resource INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_staff (
      id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, label TEXT NOT NULL,
      password_hash TEXT NOT NULL, role TEXT NOT NULL, scope TEXT, active INTEGER NOT NULL DEFAULT 1
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_staff_sessions (
      token_hash TEXT PRIMARY KEY, staff_id TEXT NOT NULL REFERENCES ops_staff(id), expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS staff_authenticators (
      staff_id TEXT PRIMARY KEY REFERENCES ops_staff(id) ON DELETE CASCADE,
      secret TEXT NOT NULL, last_tick INTEGER NOT NULL, recovery_codes TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_super_admins (
      staff_id TEXT PRIMARY KEY REFERENCES ops_staff(id), totp_secret TEXT NOT NULL,
      approved_at INTEGER, approved_by TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_locked_bootstrap_admins (
      username TEXT PRIMARY KEY COLLATE NOCASE
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_bootstrap_admin_overrides (
      username TEXT PRIMARY KEY COLLATE NOCASE, label TEXT,
      deleted INTEGER NOT NULL DEFAULT 0 CHECK(deleted IN (0,1))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_audit (
      id INTEGER PRIMARY KEY, recorded INTEGER NOT NULL, actor TEXT NOT NULL, role TEXT NOT NULL,
      action TEXT NOT NULL, target TEXT NOT NULL
    ) STRICT;
    ${accountSchema()}
    CREATE TABLE IF NOT EXISTS ops_totp (account TEXT PRIMARY KEY, tick INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS ops_program_qr (
      id TEXT PRIMARY KEY NOT NULL,
      site_id TEXT UNIQUE REFERENCES ops_sites(id) ON DELETE CASCADE, track_id TEXT UNIQUE REFERENCES ops_tracks(id) ON DELETE CASCADE,
      check_in_token TEXT NOT NULL UNIQUE, check_out_token TEXT NOT NULL UNIQUE,
      enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
      CHECK((site_id IS NULL) <> (track_id IS NULL))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_program_guest_attendance (
      qr_id TEXT NOT NULL REFERENCES ops_program_qr(id) ON DELETE CASCADE,
      email TEXT NOT NULL REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      checked_in_at INTEGER NOT NULL, checked_out_at INTEGER CHECK(checked_out_at IS NULL OR checked_out_at >= checked_in_at),
      PRIMARY KEY(qr_id,email)
    ) STRICT;
  `);
  connection.exec(assessmentSchema());
  connection.exec(activitySchema());
  connection.exec(experienceSchema());
  connection.exec(bookingSchema());
  const hasSitewide = () => connection.prepare("PRAGMA table_info(ops_article_presentation)").all()
    .some(column => column.name === "sitewide");
  if (!hasSitewide()) {
    connection.exec("BEGIN IMMEDIATE");
    try {
      if (!hasSitewide()) connection.exec("ALTER TABLE ops_article_presentation ADD COLUMN sitewide INTEGER NOT NULL DEFAULT 0 CHECK(sitewide IN (0,1))");
      connection.exec("COMMIT");
    } catch (error) {
      connection.exec("ROLLBACK");
      throw error;
    }
  }
  const registrationColumns = () => new Set(connection.prepare("PRAGMA table_info(ops_program_registrations)").all()
    .map(column => column.name));
  const columns = registrationColumns();
  if (!columns.has("registration_code") || !columns.has("form_version") ||
      !connection.prepare("SELECT 1 FROM sqlite_schema WHERE type='index' AND name='ops_program_registration_code'").get() ||
      connection.prepare("SELECT 1 FROM ops_program_registrations WHERE registration_code IS NULL LIMIT 1").get()) {
    connection.exec("BEGIN IMMEDIATE");
    try {
      const current = registrationColumns();
      if (!current.has("registration_code")) {
        connection.exec("ALTER TABLE ops_program_registrations ADD COLUMN registration_code TEXT");
      }
      if (!current.has("form_version")) {
        connection.exec("ALTER TABLE ops_program_registrations ADD COLUMN form_version TEXT");
      }
      connection.exec(`CREATE UNIQUE INDEX IF NOT EXISTS ops_program_registration_code ON ops_program_registrations(registration_code);
        UPDATE ops_program_registrations SET registration_code=LOWER(HEX(RANDOMBLOB(16))) WHERE registration_code IS NULL;`);
      connection.exec("COMMIT");
    } finally {
      if (connection.isTransaction) connection.exec("ROLLBACK");
    }
  }
  connection.exec(`CREATE TABLE IF NOT EXISTS ops_program_attendance(
    registration_code TEXT PRIMARY KEY REFERENCES ops_program_registrations(registration_code) ON DELETE CASCADE,
    checked_in_at INTEGER NOT NULL, checked_out_at INTEGER CHECK(checked_out_at IS NULL OR checked_out_at >= checked_in_at)
  ) STRICT`);
  const bankColumns = () => new Set(connection.prepare("PRAGMA table_info(ops_banks)").all().map(column => column.name));
  const existingBankColumns = bankColumns();
  if (["published_at", "document", "settings", "opens_at", "closes_at"].some(key => !existingBankColumns.has(key))) {
    connection.exec("BEGIN IMMEDIATE");
    try {
      const columns = bankColumns();
      if (!columns.has("settings")) connection.exec("ALTER TABLE ops_banks ADD COLUMN settings TEXT");
      if (!columns.has("opens_at")) connection.exec("ALTER TABLE ops_banks ADD COLUMN opens_at INTEGER");
      if (!columns.has("closes_at")) connection.exec("ALTER TABLE ops_banks ADD COLUMN closes_at INTEGER");
      if (!columns.has("document")) connection.exec("ALTER TABLE ops_banks ADD COLUMN document BLOB");
      if (!columns.has("published_at")) connection.exec("ALTER TABLE ops_banks ADD COLUMN published_at INTEGER");
      connection.exec("COMMIT");
    } finally {
      if (connection.isTransaction) connection.exec("ROLLBACK");
    }
  }
  connection.exec("DROP INDEX IF EXISTS ops_banks_published_track");
  return initializePageCategories(connection);
}

type Row = Record<string, string | number | null>;
export const rows = (sql: string, ...values: SQLInputValue[]) => storage().prepare(sql).all(...values) as Row[];
const one = (sql: string, ...values: SQLInputValue[]) => storage().prepare(sql).get(...values) as Row | undefined;
const run = (sql: string, ...values: SQLInputValue[]) => storage().prepare(sql).run(...values);

// Session kind selects a credential source. Both configured accounts have the Super Admin role.
export function configuredAdmin(kind: AdminSessionKind) {
  if (kind === "administrator") return { id: "administrator", role:"super" as const, username: ownerUsername, label: ownerSettings()?.label ?? ownerUsername, active: true };
  const { username, passwordHash, password, totpSecret } = adminCredentials(kind);
  if (!username || !(passwordHash || password || totpSecret)) return;
  const override = one("SELECT label,deleted FROM ops_bootstrap_admin_overrides WHERE username=?", username);
  if (override?.deleted) return;
  const active = !one("SELECT 1 FROM ops_locked_bootstrap_admins WHERE username=?", username);
  return { id: "bootstrap", role:"super" as const, username, label: String(override?.label ?? username), active };
}

export function adminViewer(token?: string): Viewer | undefined {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return;
  const kind = adminSessionKind(token);
  if (kind) {
    const account = configuredAdmin(kind);
    if (account?.active) return { id: account.id, name: account.label, role: account.role, scope: null };
    return;
  }
  const row = one(`SELECT a.id,a.label,a.role,a.scope FROM ops_staff_sessions s
    JOIN ops_staff a ON a.id=s.staff_id JOIN ops_super_admins p ON p.staff_id=a.id
    WHERE s.token_hash=? AND s.expires>? AND a.active=1 AND (a.role<>'super' OR p.approved_at IS NOT NULL)`,
    hash("password-totp-v2:"+token), Date.now());
  if (row && activeRole(row.role)) {
    const revoked=row.role==="editor" ? rows("SELECT capability FROM ops_role_restrictions WHERE role='editor'").map(r=>r.capability as Capability) : [];
    return {id:String(row.id),name:String(row.label),role:row.role,scope:null,...(revoked.length?{revoked}:{})};
  }
}

export function staffAccount(username: string) {
  const row = one(`SELECT a.id,a.role,a.password_hash,p.totp_secret FROM ops_staff a
    LEFT JOIN ops_super_admins p ON p.staff_id=a.id
    WHERE a.username=? AND a.active=1 AND (a.role<>'super' OR p.approved_at IS NOT NULL)`, username);
  if (!row || !activeRole(row.role)) return;
  return { id: String(row.id), role: row.role as Role, passwordHash: String(row.password_hash), totpSecret: row.totp_secret as string | null };
}

export function activeSchoolAccount(id: string) {
  return activeRole("school") && !!one("SELECT 1 FROM ops_staff WHERE id=? AND role='school' AND active=1",id);
}

export function schoolSignInPath(id: string) {
  return `${adminPath}/truong/${id}`;
}

export function startStaffSession(id: string) {
  const token = newToken();
  run("DELETE FROM ops_staff_sessions WHERE expires<=?", Date.now());
  run("INSERT INTO ops_staff_sessions VALUES(?,?,?)", hash("password-totp-v2:"+token), id, Date.now() + sessionDuration);
  const staff = one("SELECT role,label,scope FROM ops_staff WHERE id=?", id);
  if (staff) audit({ id, name: String(staff.label), role: staff.role as Role, scope: staff.scope as string | null }, "auth.login", id);
  return token;
}

export function endStaffSession(token?: string) {
  if (token && /^[a-f0-9]{64}$/.test(token)) run("DELETE FROM ops_staff_sessions WHERE token_hash=?", hash("password-totp-v2:"+token));
}

export function redeemTotp(account: string, tick: number) {
  return Boolean(run(`INSERT INTO ops_totp VALUES(?,?)
    ON CONFLICT(account) DO UPDATE SET tick=excluded.tick WHERE excluded.tick>ops_totp.tick`, account, tick).changes);
}

export function notifyAccount(recipient:string,message:string) {
  run("INSERT INTO ops_notifications(id,recipient,message,created) VALUES(?,?,?,?)",randomUUID(),recipient,message,Date.now());
}

function notifyAuthor(id:string,result:string) {
  const article=one("SELECT author,title FROM ops_content WHERE id=?",id);
  if(article) notifyAccount(String(article.author),result+" — "+article.title);
}

export function audit(viewer: Viewer, action: string, target: string) {
  run("INSERT INTO ops_audit(recorded,actor,role,action,target) VALUES(?,?,?,?,?)", Date.now(), viewer.id, viewer.role, action, target);
}

const scopedSites = new Set<Role>(["coordinator", "checkin", "mentor"]);
export function siteScope(viewer: Viewer) {
  if (globalOperator(viewer) && !isAdministrator(viewer)) return "operator:"+viewer.id;
  if (!scopedSites.has(viewer.role) && viewer.role !== "auditor") return null;
  return viewer.scope && one("SELECT 1 FROM ops_schools WHERE id=?",viewer.scope) ? "unit:"+viewer.scope : "";
}
// Use immutable creation records, never the last editor or publisher.
const protectedIds = {
  events: "SELECT site_id FROM ops_site_versions WHERE version=1 AND author='administrator'",
  contests: "SELECT target FROM ops_audit WHERE action='contests.track' AND role='administrator' UNION SELECT track_id FROM ops_track_approvals WHERE author='administrator'",
  schools: "SELECT target FROM ops_audit WHERE action='schools.school' AND role='administrator'",
  groups: "SELECT target FROM ops_audit WHERE action='schools.group' AND role='administrator'",
  participants: "SELECT target FROM ops_audit WHERE action='participants.invite' AND role='administrator'",
  staff: "SELECT target FROM ops_audit WHERE action='staff.add' AND role='administrator'",
  articles: "SELECT id FROM ops_content WHERE author='administrator'",
  media: "SELECT id FROM ops_media_library WHERE author='administrator'",
  categories: "SELECT target FROM ops_audit WHERE action='content.category-add' AND role='administrator'",
  banks: "SELECT id FROM ops_banks WHERE author='administrator'",
  versions: "SELECT id FROM ops_assessment_versions WHERE author='administrator'",
  mentors: "SELECT target FROM ops_audit WHERE action='mentor.create' AND role='administrator'",
  experiences: "SELECT target FROM ops_audit WHERE action='experience.configure' AND role='administrator'",
  entries: "SELECT entry_id FROM ops_contest_submissions WHERE version=1 AND author='administrator'",
  incidents: "SELECT id FROM ops_incidents WHERE reporter='administrator'",
} as const;
type Resource = keyof typeof protectedIds;

// Ownership is independent of visibility. Unattributed records are read-only.
const firstCreator = (action:string) =>
  "SELECT actor FROM ops_audit WHERE action='"+action+"' AND target=? ORDER BY id LIMIT 1";
export const mentorOwnerSql = "COALESCE((SELECT account FROM ops_mentor_owners WHERE mentor=m.id),(SELECT actor FROM ops_audit WHERE action='mentor.create' AND target=m.id ORDER BY id LIMIT 1))";
const owners = {
  events: "SELECT author FROM ops_site_versions WHERE site_id=? AND version=1",
  contests: firstCreator("contests.track"),
  schools: firstCreator("schools.school"),
  groups: firstCreator("schools.group"),
  categories: firstCreator("content.category-add"),
  participants: firstCreator("participants.invite"),
  staff: firstCreator("staff.add"),
  articles: "SELECT author FROM ops_content WHERE id=?",
  media: "SELECT author FROM ops_media_library WHERE id=?",
  banks: "SELECT author FROM ops_banks WHERE id=?",
  versions: "SELECT author FROM ops_assessment_versions WHERE id=?",
  entries: "SELECT author FROM ops_contest_submissions WHERE entry_id=? AND version=1",
  incidents: "SELECT reporter FROM ops_incidents WHERE id=?",
  experiences: firstCreator("experience.configure"),
  mentors: "SELECT "+mentorOwnerSql+" FROM ops_mentors m WHERE m.id=?",
} satisfies Record<Resource,string>;

const programKinds: Partial<Record<Resource,string>> = {events:"events", contests:"contests", banks:"tests", versions:"online"};

export function viewerRoleLabel(viewer:Viewer) {
  const role=roles[viewer.directoryRole ?? viewer.role];
  if (viewer.role!=="administrator" && viewer.role!=="editor") return role;
  const unit=programUnits(viewer)[0];
  return unit ? `${role} (${unit.label})` : role;
}

// Keep existing unassigned directory entries accessible until a unit is assigned.
export function directoryUnitScope(viewer:Viewer) {
  if (viewer.role!=="administrator") return schoolScope(viewer);
  return String(programUnits(viewer)[0]?.id ?? "unassigned:");
}

export function unitDetails(viewer:Viewer,id:string) {
  if (!can(viewer,"schools") || !isAdministrator(viewer)) return;
  const unit=one(`SELECT h.id,h.label FROM ops_schools h WHERE h.id=? AND ${scopeFilter("h.id","school")}`,id,directoryUnitScope(viewer));
  if (!unit) return;
  const programs=rows(`SELECT p.kind,p.id,p.title FROM (
      ${workProgramsSql}
      UNION ALL SELECT 'online',id,title,NULL,NULL FROM ops_assessment_versions WHERE state<>'archived'
    ) p JOIN ops_program_units u ON u.program=p.id AND u.kind=p.kind
    WHERE u.school_id=? ORDER BY p.kind,p.title`,id);
  const accounts=rows(`SELECT a.id,a.username,a.label,a.active FROM ops_staff a
    JOIN ops_staff_units u ON u.staff=a.id WHERE u.school_id=? AND a.role IN ('administrator','editor') ORDER BY a.label,a.username`,id);
  return {unit,programs,accounts};
}

export function programUnits(viewer:Viewer) {
  if (!isAdministrator(viewer) && viewer.role!=="editor") return [];
  return rows(`SELECT id,label FROM ops_schools WHERE ?=1 OR id IN
    (SELECT school_id FROM ops_staff_units WHERE staff=?) ORDER BY label`,Number(isSuperAdmin(viewer)),viewer.id);
}

function outsideUnit(viewer:Pick<Viewer,"id"|"role">, kind:string, id:string) {
  return viewer.role!=="super" && !!id && !!one(`SELECT 1 WHERE NOT (${sameProgramUnit("?","?","?")})`,kind,id,viewer.id);
}

function saveStaffUnit(viewer:Viewer, staff:string, role:string, form:FormData) {
  requireRule(isSuperAdmin(viewer));
  const eligible=role==="administrator" || role==="editor";
  if (eligible && !form.has("staffUnit")) return;
  const units=[...new Set(form.getAll("staffUnit").map(String).filter(Boolean))].slice(0, role === "super" ? undefined : 1);
  for (const unit of units) requireRule(eligible && one("SELECT 1 FROM ops_schools WHERE id=?",unit),"Chọn đơn vị hợp lệ cho tài khoản quản trị.","staffUnit");
  run("DELETE FROM ops_staff_units WHERE staff=?",staff);
  for (const unit of units) run("INSERT INTO ops_staff_units VALUES(?,?)",staff,unit);
}

export function ownsResource(v: Pick<Viewer,"id"|"role">, kind:Resource, id:string) {
  const kindKey=programKinds[kind];
  if (kindKey && outsideUnit(v,kindKey,id)) return false;
  if (v.role==="administrator" || v.role==="super") return true;
  const owner=one("SELECT ("+owners[kind]+") AS owner",id)?.owner;
  // Built-in activities start without an author until their first configuration.
  return owner===v.id || (kind==="experiences" && owner==null);
}

// Column expressions are fixed by the calling query. User-supplied IDs are bound separately.
export function visibleResource(viewer: Pick<Viewer,"role"|"id">, resource: Resource, column: string) {
  const kind=programKinds[resource];
  if (kind && viewer.role!=="super") {
    const restriction = viewer.role==="administrator" ? "" : " AND "+column+" NOT IN ("+protectedIds[resource]+")";
    const staff=viewer.id.replaceAll("'","''");
    return `(${sameProgramUnit(`'${kind}'`,column,`'${staff}'`)}${restriction})`;
  }
  return viewer.role === "administrator" || viewer.role==="super" ? "1=1" : column+" NOT IN ("+protectedIds[resource]+")";
}

export function protectedResource(viewer: Pick<Viewer,"role"|"id">, resource: Resource, id: string) {
  const kind=programKinds[resource];
  if (kind && outsideUnit(viewer,kind,id)) return true;
  return viewer.role !== "administrator" && viewer.role!=="super" && !!id && !!one("SELECT 1 WHERE ? IN ("+protectedIds[resource]+")",id);
}

export function canModerateArticle(v:Viewer,id:string) {
  return isAdministrator(v) || v.role==="approver" || ownsResource(v,"articles",id) ||
    !!one("SELECT 1 FROM ops_content_reviewers WHERE content_id=? AND reviewer_id=?",id,v.id);
}

export function directoryScope(viewer: Viewer) {
  return isAdministrator(viewer) ? undefined : { actor:viewer.id, limited:!!viewer.scope };
}

export function schoolScope(viewer: Viewer) {
  if (isAdministrator(viewer)) return null;
  if (viewer.directoryRole || globalOperator(viewer)) return "manager:"+viewer.id;
  if (viewer.role === "school") return viewer.scope || "";
  return viewer.scope && one("SELECT 1 FROM ops_schools WHERE id=?",viewer.scope) ? viewer.scope : "";
}
export const globalOperator = (viewer: Viewer) => hasAdminAccess(viewer) || viewer.role === "operations";

// Older admin-authored documents were saved as pending. Use the recorded role at creation.
export const assessmentBankStatus = `CASE WHEN b.status='review' AND EXISTS (
  SELECT 1 FROM ops_audit a WHERE a.target=b.id AND a.action='tests.bank'
    AND a.actor=b.author AND a.role IN ('administrator','super')
) THEN 'approved' ELSE b.status END`;

const schoolDeletionStatus = `CASE
  WHEN EXISTS (SELECT 1 FROM ops_groups WHERE school_id=h.id) THEN 'delegation'
  WHEN EXISTS (SELECT 1 FROM ops_staff_units WHERE school_id=h.id)
    OR EXISTS (SELECT 1 FROM ops_program_units WHERE school_id=h.id)
    OR EXISTS (SELECT 1 FROM ops_school_members WHERE school_id=h.id)
    OR EXISTS (SELECT 1 FROM ops_zone_schools WHERE school_id=h.id)
    OR EXISTS (SELECT 1 FROM ops_staff WHERE scope=h.id) THEN 'linked'
  END`;

export function schoolsFor(viewer: Viewer) {
  if (!can(viewer,"schools")) return [];
  const totals = isSuperAdmin(viewer) ? `,
    (SELECT COUNT(*) FROM ops_groups g WHERE g.school_id=h.id) AS group_count,
    (SELECT COUNT(*) FROM ops_roster r JOIN ops_groups g ON g.id=r.group_id WHERE g.school_id=h.id) AS issued_count` : "";
  const creator = isAdministrator(viewer) ? `,(SELECT manager.username FROM ops_zone_schools member
    JOIN ops_staff manager ON manager.scope=member.zone_id AND manager.active=1
    WHERE member.school_id=h.id AND manager.role IN ('super','administrator')
    ORDER BY CASE WHEN manager.role='super' THEN 0 ELSE 1 END,manager.username LIMIT 1) AS manager,
    (SELECT COALESCE(a.username,CASE log.actor
    WHEN 'administrator' THEN ? WHEN 'bootstrap' THEN ? ELSE log.actor END)
    FROM ops_audit log LEFT JOIN ops_staff a ON a.id=log.actor
    WHERE log.target=h.id AND log.action='schools.school' ORDER BY log.recorded LIMIT 1) AS creator` : "";
  return rows(`SELECT h.id,h.label,CASE WHEN ? IN ('super','administrator') OR ?=(SELECT actor FROM ops_audit WHERE target=h.id AND action='schools.school' ORDER BY id LIMIT 1) THEN 1 ELSE 0 END AS editable,${schoolDeletionStatus} AS deletion_status${creator}${totals} FROM ops_schools h
    WHERE ${scopeFilter("h.id","school")} ORDER BY h.rowid DESC`,
    viewer.role,viewer.id,...(creator ? [ownerUsername,configuredAdmin("super")?.username ?? "Super Admin"] : []),directoryUnitScope(viewer));
}

function requireParticipantUnit(viewer: Viewer, email: string) {
  if (isAdministrator(viewer)) return;
  const member = one("SELECT school_id FROM ops_school_members WHERE email=?",email);
  requireRule(member);
  requireUnit(viewer,String(member.school_id));
}

function requireUnit(viewer: Viewer, id: string) {
  requireRule(one(`SELECT 1 FROM ops_schools h WHERE h.id=? AND ${scopeFilter("h.id","school")}`, id, directoryUnitScope(viewer)),
    "Trường hoặc đơn vị ngoài phạm vi được giao.", "scope");
}

export type ZoneKind = "site" | "school";
const zoneTargets = {
  site: { table: "ops_zone_sites", column: "site_id" },
  school: { table: "ops_zone_schools", column: "school_id" },
} as const;

export function scopeFilter(column: string, kind: ZoneKind = "site") {
  const target = zoneTargets[kind];
  return `EXISTS (SELECT 1 FROM (SELECT CAST(? AS TEXT) AS scope_id) AS current_scope
    WHERE current_scope.scope_id IS NULL OR current_scope.scope_id=${column}
      OR ${kind === "site" ? `(current_scope.scope_id LIKE 'operator:%' AND ${column} NOT IN (${protectedIds.events})) OR` : ""}
      ${kind === "school" ? `(current_scope.scope_id='unassigned:'
        AND ${column} NOT IN (SELECT school_id FROM ops_staff_units)
        AND ${column} NOT IN (SELECT school_id FROM ops_program_units))
        OR EXISTS (SELECT 1 FROM ops_audit creator WHERE creator.action='schools.school'
          AND creator.target=${column} AND 'manager:' || creator.actor=current_scope.scope_id)
        OR EXISTS (SELECT 1 FROM ops_staff manager WHERE 'manager:' || manager.id=current_scope.scope_id
          AND (manager.scope=${column} OR EXISTS(SELECT 1 FROM ops_zone_schools units
            WHERE units.zone_id=manager.scope AND units.school_id=${column})))`
      : `EXISTS (SELECT 1 FROM ops_groups unit_group WHERE unit_group.site_id=${column}
          AND 'unit:' || unit_group.school_id=current_scope.scope_id AND unit_group.status='approved')`}
      OR EXISTS (SELECT 1 FROM ${target.table} AS member
        WHERE member.zone_id=current_scope.scope_id AND member.${target.column}=${column}))`;
}

function matchesScope(scope: string | null, targetId: string | undefined, kind: ZoneKind = "site") {
  if (scope === null) return true;
  if (!scope || !targetId) return false;
  if (scope.startsWith("operator:") || scope.startsWith("unit:") || scope.startsWith("manager:"))
    return !!one(`SELECT 1 FROM (SELECT ? AS target_id) requested WHERE ${scopeFilter("requested.target_id",kind)}`, targetId,scope);
  const target = zoneTargets[kind];
  return scope === targetId || Boolean(one(`SELECT 1 FROM ${target.table} WHERE zone_id=? AND ${target.column}=?`, scope, targetId));
}

export function profileMentors(site: string, viewer: Viewer) {
  return rows(`SELECT s.id,s.label,s.username FROM ops_staff s JOIN ops_schools h ON h.id=s.scope
    WHERE s.active=1 AND s.role='mentor' AND ${scopeFilter("h.id","school")} AND (?='' OR EXISTS (
      SELECT 1 FROM ops_groups g WHERE g.school_id=s.scope AND g.site_id=? AND g.status='approved'))
    ORDER BY s.label,s.id`, schoolScope(viewer),site,site);
}

export function availableScopeTargets(kind: ZoneKind) {
  const data = kind === "site" ? rows(`SELECT id,label,day FROM ops_sites
    WHERE id NOT IN (SELECT site_id FROM ops_removed_sites) ORDER BY label,day,id`) :
    rows("SELECT id,label FROM ops_schools ORDER BY label,id");
  return data.filter(row => {
    const label = String(row.label).trim().toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ");
    return label !== "test" && label !== "test ngay hoi";
  });
}

class RuleError extends Error {
  constructor(message: string, readonly field?: string) { super(message); }
}
function requireRule(condition: unknown, message = "Bạn không có quyền thực hiện thao tác này.", field?: string): asserts condition {
  if (!condition) throw new RuleError(message, field);
}

function scopeAllowed(viewer: Viewer, site: string, school?: string) {
  requireRule(!outsideUnit(viewer,"events",site) && matchesScope(siteScope(viewer), site));
  if (school !== undefined) requireUnit(viewer,school);
  requireRule(zoneEventAccess(viewer)?.has(site) !== false);
}

const programColumn = { events: "site_id", contests: "track_id" } as const;

export function isProgramQrEnabled(kind: ProgramKind, id: string, target: SharedAttendanceTarget) {
  return enabledSharedAttendanceQr(target)?.[programColumn[kind]] === id;
}

function ensureProgramQr(kind: ProgramKind, id: string) {
  run(`INSERT INTO ops_program_qr(id,${programColumn[kind]},check_in_token,check_out_token)
    VALUES(?,?,?,?) ON CONFLICT(${programColumn[kind]}) DO NOTHING`,
    randomUUID(), id, randomBytes(24).toString("hex"), randomBytes(24).toString("hex"));
}

export function personalQrPayload(email: string) {
  let row = one("SELECT code FROM ops_personal_qr WHERE email=?", email);
  if (!row) {
    run("INSERT INTO ops_personal_qr(email,code) VALUES(?,?) ON CONFLICT(email) DO NOTHING", email, randomBytes(16).toString("hex"));
    row = one("SELECT code FROM ops_personal_qr WHERE email=?", email);
  }
  requireRule(row, "Không tìm thấy tài khoản.");
  return `TF-USER-${row.code}`;
}

function activityList(kind: ProgramKind, program: Row) {
  const info = editorialData(program.details);
  return programSchedule(kind === "events" ? info.agenda : info.rounds)
    .map((item, index) => ({ ...item, activityId: item.activityId ?? `legacy-${index}`,
      day: item.day || String(program.day ?? "") }))
    .filter(item => item.title)
    .sort((a,b) => `${a.day}T${a.time}`.localeCompare(`${b.day}T${b.time}`));
}

function ensureActivityCodes(kind: ProgramKind, id: string, program: Row) {
  const items = activityList(kind, program);
  if (!items.length) return [];
  ensureProgramQr(kind, id);
  const qr = one(`SELECT id FROM ops_program_qr WHERE ${programColumn[kind]}=?`, id);
  requireRule(qr, "Không tìm thấy QR chương trình.");
  const tokens = new Map(rows("SELECT activity_id,token FROM ops_activity_qr WHERE qr_id=?", qr.id)
    .map(row => [row.activity_id, String(row.token)]));
  return items.map(item => {
    let token = tokens.get(item.activityId);
    if (!token) {
      token = randomBytes(24).toString("hex");
      run("INSERT INTO ops_activity_qr(token,qr_id,activity_id) VALUES(?,?,?)", token, qr.id, item.activityId);
    }
    return { title: item.title, day: item.day, time: item.time, token };
  });
}

function openAssessment(id: string, online: boolean) {
  if (!online) return publishedAssessment(id);
  const row = one("SELECT title,definition FROM ops_assessment_versions WHERE id=? AND state='published'", id);
  if (!row) return;
  const { opensAt, closesAt } = JSON.parse(String(row.definition));
  if ((!opensAt || Date.now() >= opensAt) && (!closesAt || Date.now() < closesAt)) return row;
}

export function revealAssessmentQr(viewer: Viewer, id: string, online = false) {
  requireRule(globalOperator(viewer));
  requireRule(!protectedResource(viewer,online ? "versions" : "banks",id));
  requireRule(openAssessment(id, online), "Bài đánh giá chưa mở hoặc đã đóng.");
  const column = online ? "version_id" : "bank_id";
  run(`INSERT INTO ops_activity_qr(token,${column},activity_id) VALUES(?,?,'assessment') ON CONFLICT(${column}) DO NOTHING`,
    randomBytes(24).toString("hex"), id);
  const qr = one(`SELECT token FROM ops_activity_qr WHERE ${column}=?`, id);
  requireRule(qr, "Không tìm thấy mã QR bài đánh giá.");
  return String(qr.token);
}

export function assessmentVisits(email: string) {
  return rows(`SELECT COALESCE(b.title,a.title) AS title,COALESCE(b.id,a.id) AS id,v.scanned_at
    FROM ops_activity_visits v JOIN ops_activity_qr q USING(token)
    LEFT JOIN ops_banks b ON b.id=q.bank_id LEFT JOIN ops_assessment_versions a ON a.id=q.version_id
    WHERE v.email=? AND q.qr_id IS NULL ORDER BY v.scanned_at DESC`, email);
}

function activityProgress(kind: ProgramKind, program: Row, email: string) {
  const visits = new Map(rows(`SELECT a.activity_id, v.scanned_at FROM ops_program_qr q
    JOIN ops_activity_qr a ON a.qr_id=q.id JOIN ops_activity_visits v ON v.token=a.token
    WHERE q.${programColumn[kind]}=? AND v.email=?`, program.id, email).map(row => [row.activity_id, Number(row.scanned_at)]));
  return activityList(kind, program).map(item => ({ ...item, scannedAt: visits.get(item.activityId) }));
}

export function participantActivities(kind: ProgramKind, id: string, email: string) {
  const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
  return program ? activityProgress(kind, program, email) : [];
}

export function revealProgramQr(viewer: Viewer, kind: ProgramKind, id: string) {
  requireRule(globalOperator(viewer));
  requireRule(!protectedResource(viewer,kind,id));
  const column = programColumn[kind];
  const connection = storage();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
    requireRule(program && !program.ended_at, "Chỉ có thể hiện QR của chương trình đã công bố và chưa kết thúc.");
    let qr = one(`SELECT check_in_token,check_out_token FROM ops_program_qr WHERE ${column}=?`, id);
    if (!qr) {
      ensureProgramQr(kind, id);
      qr = one(`SELECT check_in_token,check_out_token FROM ops_program_qr WHERE ${column}=?`, id);
    }
    requireRule(qr, "Không tìm thấy mã QR chương trình.");
    if (run(`UPDATE ops_program_qr SET enabled=1 WHERE ${column}=? AND enabled=0`, id).changes) {
      audit(viewer, "attendance.program-qr-reveal", id);
    }
    const activities = ensureActivityCodes(kind, id, program);
    connection.exec("COMMIT");
    return { activities, checkInToken: String(qr.check_in_token), checkOutToken: String(qr.check_out_token) };
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}
const removedProgramTable = { events: "ops_removed_sites", contests: "ops_removed_tracks" } as const;

function contestEntryForScoring(id: string, status: "review" | "approved", message: string) {
  const entry = one(`SELECT e.track_id,e.status,x.track_id AS removed FROM ops_entries e
    LEFT JOIN ops_removed_tracks x ON x.track_id=e.track_id WHERE e.id=?`, id);
  requireRule(!entry?.removed, "Hạng mục đã bị xóa.");
  requireRule(entry?.status === status, message);
  return entry;
}

function requireProgramActive(kind: ProgramKind, id: string) {
  requireRule(!one(`SELECT 1 FROM ${removedProgramTable[kind]} WHERE ${programColumn[kind]}=?`, id), "Chương trình đã bị xóa.");
  requireRule(!one(`SELECT 1 FROM ops_program_endings WHERE ${programColumn[kind]}=?`, id), "Chương trình đã kết thúc.");
}

function requireProgramUnpublished(kind: ProgramKind, id: string) {
  const published = kind === "events"
    ? one("SELECT published_at FROM ops_site_versions WHERE site_id=? AND published_at IS NOT NULL ORDER BY published_at DESC LIMIT 1", id)
    : one("SELECT published_at FROM ops_track_editorial WHERE track_id=? AND published_at IS NOT NULL", id);
  requireRule(Number(published?.published_at ?? 0) <= Date.now(), "Chương trình đang có lịch công bố. Hãy hủy lịch trước khi chỉnh sửa.");
  const label = kind === "events" ? "Ngày hội" : "Hạng mục cuộc thi";
  const replacement = kind === "events" ? "ngày hội mới" : "hạng mục mới";
  requireRule(!published, `${label} đã được công khai và không thể chỉnh sửa hoặc xuất bản phiên bản mới. Hãy xóa và tạo ${replacement}.`);
}

function contestDeadline(local: string) {
  const deadline = localProgramDateTime(local);
  requireRule(deadline > Date.now(), "Hạn nộp phải là ngày giờ hợp lệ trong tương lai (giờ Việt Nam).", "deadline");
  return deadline;
}


function validateStaffUsername(username: string, staffId?: string) {
  const reserved = [administratorEmail, ownerUsername, adminCredentials("administrator").username, adminCredentials("super").username];
  requireRule(/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/.test(username) &&
    !reserved.some(name => name?.toLowerCase() === username.toLowerCase()) &&
    !one("SELECT id FROM ops_staff WHERE username=? AND id<>?", username, staffId ?? ""),
  "Tên đăng nhập không hợp lệ hoặc không khả dụng.", "username");
}

function requireProgramEditorial(info: Record<string,string>, contest: boolean, rules?: unknown) {
  const missing = missingProgramFields(info, contest);
  if (contest && !rules) missing.push("thể lệ");
  requireRule(!missing.length, `Cần bổ sung ${missing.join(", ")}.`);
  if (!contest) return;
  requireRule(contestFormats.some(item=>item.value===info.format),"Chọn hình thức dự thi.");
}

function normalizeSchedule(value: string, firstDay = "", lastDay = firstDay) {
  const field = firstDay ? "agenda" : "rounds";
  let items;
  try {
    items = programSchedule(value);
  } catch {
    throw new RuleError("Lịch chương trình chưa hợp lệ.", field);
  }
  const keys = new Set<string>();
  requireRule(items.length <= 50, "Lịch chương trình tối đa 50 mục.", field);
  for (const [index, item] of items.entries()) {
    if (!item.activityId || !/^(?:legacy-\d{1,2}|[a-f0-9-]{36})$/.test(item.activityId) || keys.has(item.activityId)) {
      item.activityId = randomUUID();
    }
    keys.add(item.activityId);
    const row = `${field}.${index}`;
    requireRule(item.title && item.title.length <= 250, "Nhập tên dài tối đa 250 ký tự.", row + ".title");
    requireRule(item.location.length <= 120, "Địa điểm hoặc hình thức chỉ dài tối đa 120 ký tự.", row + ".location");
    requireRule(item.day ? validProgramDay(item.day) && (!firstDay || (item.day >= firstDay && item.day <= lastDay)) : firstDay,
      firstDay ? "Chọn ngày trong thời gian diễn ra ngày hội." : "Chọn ngày của mốc thi.", row + ".day");
    requireRule(!firstDay && !item.time || programTimePattern.test(item.time), "Nhập giờ từ 00:00 đến 23:59.", row + ".time");
  }
  items.sort((a,b) => `${a.day || firstDay}T${a.time}`.localeCompare(`${b.day || firstDay}T${b.time}`));
  return items.length ? JSON.stringify(items) : "";
}

async function readProgramImage(value: FormDataEntryValue | null, field = "coverFile") {
  if (!(value instanceof File) || (!value.name && value.size === 0)) return null;
  const label = field === "body" ? "Ảnh trong bài" : "Ảnh bìa";
  requireRule(value.size > 0, `${label} đang rỗng.`, field);
  requireRule(value.size <= articleImageMaxBytes, `${label} tối đa 750 KB.`, field);
  const bytes = Buffer.from(await value.arrayBuffer());
  const mime = bytes.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex")) ? "image/png" :
    bytes.subarray(0,3).equals(Buffer.from("ffd8ff","hex")) ? "image/jpeg" :
    bytes.toString("ascii",0,4)==="RIFF" && bytes.toString("ascii",8,12)==="WEBP" ? "image/webp" : "";
  requireRule(mime && mime===value.type, `${label} cần là JPG, PNG hoặc WebP hợp lệ.`, field);
  let content: Buffer;
  try {
    content = await sharp(bytes, { failOn: "warning", limitInputPixels: 20_000_000 })
      .rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer();
  } catch {
    throw new RuleError(`Không đọc được ${label.toLowerCase()} hoặc ảnh vượt quá 20 triệu điểm ảnh.`, field);
  }
  requireRule(content.length <= articleImageMaxBytes, "Ảnh sau khi xử lý vượt quá 750 KB. Hãy dùng ảnh nhỏ hơn.", field);
  return { bytes: content, mime: "image/webp" };
}

function pruneUnusedProgramImages() {
  // A cover in any event version remains available to history and editorial previews.
  run(`DELETE FROM ops_program_images WHERE '/media-chuong-trinh/' || id NOT IN (
    SELECT cover_url FROM (
      SELECT json_extract(e.details,'$.coverUrl') AS cover_url FROM ops_site_editorial e
      UNION
      SELECT json_extract(e.details,'$.coverUrl') AS cover_url FROM ops_track_editorial e
    ) AS covers WHERE cover_url IS NOT NULL
  )`);
}

const workProgramsSql = `
  SELECT 'events' AS kind,id,label AS title,day,venue FROM ops_sites WHERE id NOT IN (SELECT site_id FROM ops_removed_sites)
  UNION ALL SELECT 'contests',id,title,NULL,NULL FROM ops_tracks WHERE id NOT IN (SELECT track_id FROM ops_removed_tracks)
  UNION ALL SELECT 'tests',id,title,NULL,NULL FROM ops_banks`;

export function zoneManagers(viewer: Viewer) {
  if (!hasAdminAccess(viewer)) return [];
  return rows(`SELECT s.id,s.label,s.username,s.role,s.scope FROM ops_staff s
    WHERE s.active=1 AND (s.role='administrator' OR
      (?=1 AND s.role='super' AND EXISTS (SELECT 1 FROM ops_super_admins a
        WHERE a.staff_id=s.id AND a.approved_at IS NOT NULL)))
    AND s.id<>? ORDER BY s.label,s.username`,Number(isAdministrator(viewer)),viewer.id);
}

function resetScopeAccess(id: string) {
  run("DELETE FROM ops_staff_sessions WHERE staff_id=?",id);
  run("DELETE FROM ops_work_access WHERE staff=?",id);
  run("DELETE FROM ops_experience_mentors WHERE mentor=?", id);
  run(`INSERT INTO ops_archived_work(task) SELECT id FROM ops_program_work
    WHERE assignee=? ON CONFLICT(task) DO NOTHING`,id);
  run("UPDATE ops_notifications SET recipient=? WHERE recipient=?","archived:"+id,id);
}

function eligibleUnitStaff(kind:string,program:string) {
  const unit=one("SELECT school_id FROM ops_program_units WHERE kind=? AND program=?",kind,program);
  if (!unit) return;
  return new Set(rows("SELECT staff FROM ops_staff_units WHERE school_id=?",unit.school_id).map(r=>r.staff));
}

export function workStaff(viewer: Viewer, kind="",program="") {
  const members=kind ? eligibleUnitStaff(kind,program) : undefined;
  return rows(`SELECT id,label,username,role,scope,
    (SELECT z.label FROM ops_zones z WHERE z.id=ops_staff.scope) AS zone_label
    FROM ops_staff WHERE active=1
    AND NOT EXISTS (SELECT 1 FROM ops_role_restrictions r
      WHERE r.capability='work' AND r.role=ops_staff.role)
    AND (role NOT IN ('super','auditor') OR (role='super'
      AND EXISTS (SELECT 1 FROM ops_super_admins a WHERE a.staff_id=ops_staff.id AND a.approved_at IS NOT NULL)))
    ORDER BY label,username`).filter(r => {
      if (members && r.role!=="super" && !members.has(r.id)) return false;
      if (!Object.hasOwn(roles,String(r.role)) || !eligible(r.role as Role,"work")) return false;
      if (r.role === "administrator") return isAdministrator(viewer) && r.id !== viewer.id;
      if (isAdministrator(viewer)) return true;
      if (r.role === "super" && !r.scope) return false;
      return r.id !== viewer.id && r.scope === viewer.scope;
    });
}

export function canManageWorkAccess(viewer: Viewer) {
  return isAdministrator(viewer) && permitted(viewer, "work") && permitted(viewer, "delegate");
}

export function workAccessAccounts(viewer: Viewer, kind="",program="") {
  if (!canManageWorkAccess(viewer)) return [];
  const accounts = rows(`SELECT s.id,s.label,s.username,s.role,z.label AS zone_label
    FROM ops_staff s LEFT JOIN ops_zones z ON z.id=s.scope
    WHERE s.active=1 AND (s.role<>'super' OR EXISTS (
      SELECT 1 FROM ops_super_admins a WHERE a.staff_id=s.id AND a.approved_at IS NOT NULL))
    AND NOT EXISTS (SELECT 1 FROM ops_role_restrictions r
      WHERE r.role=s.role
        AND r.capability IN ('work','delegate'))
    ORDER BY s.label,s.username`);
  if (isSuperAdmin(viewer)) {
    const account = configuredAdmin("administrator");
    if (account?.active && account.id !== viewer.id) accounts.push({id:account.id, label:account.label, username:account.username, role:account.role});
  }
  const members=kind ? eligibleUnitStaff(kind,program) : undefined;
  return accounts.filter(person => {
    if (members && person.role!=="super" && !members.has(person.id)) return false;
    const role = person.role as Role;
    if (role === "administrator") return isSuperAdmin(viewer) && person.id !== viewer.id;
    if (role === "super") return isSuperAdmin(viewer) && person.id !== viewer.id;
    return person.id !== viewer.id && eligible(role, "delegate") && eligible(role, "work");
  });
}

// Site-scoped and school-scoped accounts must never review each other's tasks.
const activeTask = "NOT EXISTS (SELECT 1 FROM ops_archived_work x WHERE x.task=w.id)";
const sameTaskScope = `COALESCE(a.scope,'')=COALESCE(CAST(? AS TEXT),'')`;

export function workPrograms(viewer: Viewer) {
  if (!permitted(viewer,"work")) return [];
  const owner = Number(isAdministrator(viewer));
  const delegate = Number(permitted(viewer,"delegate"));
  return rows(`WITH grants AS (
      SELECT kind,program,permission FROM ops_work_access WHERE staff=? AND ?=1
    ), visible AS (
      SELECT w.* FROM ops_program_work w JOIN ops_staff a ON a.id=w.assignee
      WHERE ${activeTask} AND (?=1 OR ${sameTaskScope})
    )
    SELECT p.*,
      (SELECT COUNT(*) FROM visible t WHERE t.kind=p.kind AND t.program=p.id
        AND t.assignee=? AND t.status IN ('assigned','returned')) AS mine,
      (SELECT COUNT(*) FROM visible t WHERE t.kind=p.kind AND t.program=p.id AND t.status='submitted'
        AND t.assignee<>? AND (?=1 OR EXISTS (SELECT 1 FROM grants g WHERE g.kind=p.kind
          AND g.program=p.id AND g.permission='approve'))) AS pending
    FROM (${workProgramsSql}) p WHERE (?=1 OR ${sameProgramUnit("p.kind","p.id","?")})
      AND (?=1 OR EXISTS (SELECT 1 FROM ops_staff_units WHERE staff=?)
      OR EXISTS (SELECT 1 FROM grants g WHERE g.kind=p.kind AND g.program=p.id)
      OR EXISTS (SELECT 1 FROM visible w WHERE w.kind=p.kind AND w.program=p.id AND w.assignee=?))
    ORDER BY mine DESC,pending DESC,p.kind,p.title,p.id`,
    viewer.id,delegate,owner,viewer.scope,viewer.id,viewer.id,owner,Number(isSuperAdmin(viewer)),viewer.id,owner,viewer.id,viewer.id);
}

export function workPermissions(viewer: Viewer, kind: string, program: string) {
  if (outsideUnit(viewer,kind,program)) return {assign:false,approve:false};
  const grants = rows("SELECT permission FROM ops_work_access WHERE kind=? AND program=? AND staff=?",kind,program,viewer.id);
  const allowed = (permission:string) => isAdministrator(viewer) || (permitted(viewer,"work") && permitted(viewer,"delegate") && grants.some(g=>g.permission===permission));
  return { assign:allowed("assign"), approve:allowed("approve") };
}

export function programTasks(viewer:Viewer, kind:string, program:string) {
  if (!permitted(viewer,"work")) return [];
  if (outsideUnit(viewer,kind,program)) return [];
  const rights=workPermissions(viewer,kind,program);
  return rows(`SELECT w.*,a.label FROM ops_program_work w LEFT JOIN ops_staff a ON a.id=w.assignee
    WHERE w.kind=? AND w.program=? AND ${activeTask} AND (?=1 OR (${sameTaskScope}
      AND (w.assignee=? OR (?=1 AND w.creator=?) OR (?=1 AND w.status='submitted'))))
    ORDER BY w.updated DESC,w.id`,kind,program,Number(isAdministrator(viewer)),viewer.scope,
    viewer.id,Number(rights.assign),viewer.id,Number(rights.approve));
}

// Read-only expansion for program lists and previews. Never use it to authorize writes.
export function departmentPrograms(viewer:Viewer, kind:ProgramKind, column:string) {
  if (viewer.role!=="super" || !viewer.scope) return {sql:"1=0",values:[]};
  const source = kind==="events"
    ? "SELECT site_id AS program, author FROM ops_site_versions WHERE version=1"
    : "SELECT target AS program, actor AS author FROM ops_audit WHERE action='contests.track'";
  const groups = kind==="events" ? "UNION SELECT site_id FROM ops_groups WHERE school_id IN (SELECT id FROM units)" : "";
  return {sql: `${column} IN (
    WITH department AS (SELECT CAST(? AS TEXT) AS scope_id),
    units AS (
      SELECT id FROM ops_schools WHERE id=(SELECT scope_id FROM department)
      UNION SELECT school_id FROM ops_zone_schools WHERE zone_id=(SELECT scope_id FROM department)
    ), peers AS (
      SELECT id FROM ops_staff WHERE active=1 AND (scope IN (SELECT id FROM units)
        OR scope IN (SELECT id FROM ops_zones WHERE id=(SELECT scope_id FROM department) AND kind='school'))
    )
    SELECT program FROM (${source}) creators WHERE author IN (SELECT id FROM peers)
    UNION SELECT program FROM ops_work_access WHERE kind=? AND staff IN (SELECT id FROM peers)
    UNION SELECT program FROM ops_program_work w WHERE kind=? AND assignee IN (SELECT id FROM peers) AND ${activeTask}
    ${groups}
  )`,values:[viewer.scope,kind,kind]};
}

function sharedProgram(viewer:Viewer,kind:ProgramKind,id:string) {
  const shared=departmentPrograms(viewer,kind,"CAST(? AS TEXT)");
  return shared.values.length>0 && !!one("SELECT 1 WHERE "+shared.sql,id,...shared.values);
}

export function zoneEventAccess(viewer: Viewer) {
  if ((viewer.role !== "school" && !viewer.directoryRole) || !one("SELECT 1 FROM ops_zones WHERE kind='school' AND id=?",viewer.scope)) return null;
  return new Set(workPrograms(viewer).filter(p=>p.kind==="events").map(p=>String(p.id)));
}

export function groupAccess(viewer: Viewer) {
  const events = zoneEventAccess(viewer);
  if (!events) return {sql:viewer.role==="administrator" ? visibleResource(viewer,"events","g.site_id") : "1=1",values:[]};
  if (!events.size) return {sql:"1=0",values:[]};
  return {
    sql: `g.site_id IN (${Array.from(events,()=>"?").join(",")})
      AND NOT EXISTS (SELECT 1 FROM ops_audit log WHERE log.action='schools.group'
        AND log.target=g.id AND log.role IN ('school','operations','super') AND log.actor<>?)`,
    values: [...events,viewer.id],
  };
}

export function workAccessSnapshot(viewer: Viewer, kind: string, program: string) {
  requireRule(canManageWorkAccess(viewer));
  requireRule(!outsideUnit(viewer,kind,program));
  const grants = rows("SELECT staff,permission FROM ops_work_access WHERE kind=? AND program=? ORDER BY permission,staff",kind,program);
  return JSON.stringify({ kind, program, grants: grants.map(g => [String(g.permission), String(g.staff)]) });
}

function saveWorkAccess(viewer: Viewer, kind: string, program: string, form: FormData) {
  requireRule(canManageWorkAccess(viewer));
  const staff = new Set(workAccessAccounts(viewer,kind,program).map(r=>r.id));
  const parent = one(`SELECT title FROM (${workProgramsSql}) p WHERE kind=? AND id=?`,kind,program);
  requireRule(parent,"Không tìm thấy chương trình.");
  for (const permission of ["assign","approve"]) {
    const selected = new Set(form.getAll("work-"+permission).map(String));
    const previous = rows("SELECT staff FROM ops_work_access WHERE kind=? AND program=? AND permission=?",kind,program,permission);
    for (const id of selected) {
      requireRule(staff.has(id), "Chọn tài khoản đang hoạt động trong phạm vi chương trình.");
      requireRule(id!==viewer.id || isAdministrator(viewer),"Bạn không thể tự cấp quyền cho mình.");
      if (!previous.some(r=>r.staff===id)) {
        run("INSERT INTO ops_work_access VALUES(?,?,?,?)",kind,program,id,permission);
        notifyAccount(id,"Bạn được cấp quyền "+(permission==="assign"?"giao":"duyệt")+" việc trong "+parent.title+". Mở chương trình để xem công việc.");
        audit(viewer,"work.grant."+permission,kind+"/"+program+"/"+id);
      }
    }
    // Preserve grants outside the current administrator’s editable list.
    for (const row of previous) if (staff.has(row.staff) && !selected.has(String(row.staff))) {
      run("DELETE FROM ops_work_access WHERE kind=? AND program=? AND staff=? AND permission=?",kind,program,row.staff,permission);
      audit(viewer,"work.revoke."+permission,kind+"/"+program+"/"+row.staff);
    }
  }
}

export async function perform(viewer: Viewer, module: Module, form: FormData, mode: string, passwordHash?: string, id = randomUUID(), sms?: {phone:string; sid:string; sessionHash:string}) {
  const text = (key: string, max = 160, required = true) => {
    const input = form.get(key);
    const value = typeof input === "string" ? input.trim() : "";
    requireRule(!required || value.length > 0, "Không được để trống", key);
    requireRule(value.length <= max && !value.includes("\0"), `Nhập tối đa ${max} ký tự hợp lệ.`, key);
    return value;
  };
  const num = (key: string, min: number, max: number) => {
    const raw = text(key, 9);
    const value = Number(raw);
    requireRule(/^[0-9]+$/.test(raw) && Number.isInteger(value) && value >= min && value <= max, `Chỉ nhập số nguyên từ ${min} đến ${max}.`, key);
    return value;
  };
  function selectedContentIds() {
    const values = form.getAll("selectedId");
    requireRule(values.length > 0, "Chọn ít nhất một mục để xóa.");
    const ids = values.map(value => {
      requireRule(typeof value === "string" && value.length > 0 && value.length <= 64 && value.trim() === value &&
        !value.includes("\0"), "Mã mục đã chọn không hợp lệ.");
      return value;
    });
    return [...new Set(ids)].sort();
  }
  function editorial(fields: readonly (readonly [string, number | "words"])[], existing?: unknown) {
    const values = Object.fromEntries(fields.map(([key, limit]) => {
      if (limit !== "words") return [key, text(key, limit, false)];
      const input = form.get(key);
      const value = typeof input === "string" ? input.trim() : "";
      const error = programWordError(value);
      if (error) throw new RuleError(error, key);
      return [key, value];
    }));
    values.registrationMode = text("registrationMode", 8, false);
    requireRule(["", "external", "internal"].includes(values.registrationMode), "Chọn hình thức đăng ký hợp lệ.", "registrationMode");
    if (values.registrationMode === "internal") {
      values.registrationUrl = "";
      const raw = text("registrationQuestions", 12000, false);
      try {
        values.registrationQuestions = JSON.stringify(registrationQuestions(raw));
      } catch {
        throw new RuleError("Kiểm tra nội dung và loại câu trả lời của các câu hỏi.", "registrationQuestions");
      }
    }
    requireRule(!values.fee || /^[0-9]+$/.test(values.fee), "Nhập số tiền bằng chữ số. Nhập 0 nếu miễn phí.", "fee");
    const currentCover = editorialData(existing).coverUrl || "";
    const removeCover = form.get("removeCover")==="on";
    if (removeCover && values.coverUrl === currentCover) values.coverUrl = "";
    for (const [key, value] of Object.entries(values)) {
      if (!key.endsWith("Url") || !value) continue;
      const url = URL.parse(value);
      requireRule(url?.protocol === "https:" && !url.username && !url.password,
        "Nhập liên kết HTTPS hợp lệ.", key);
    }
    requireRule(!removeCover || (!image && !values.coverUrl), "Bỏ chọn xóa ảnh trước khi thêm ảnh mới.", "removeCover");
    if (image) {
      requireRule(!values.coverUrl,"Chỉ chọn một cách thêm ảnh bìa.", "coverFile");
      const imageId = randomUUID();
      run("INSERT INTO ops_program_images VALUES(?,?,?)",imageId,image.mime,image.bytes);
      values.coverUrl = "/media-chuong-trinh/" + imageId;
    } else if (!values.coverUrl && !removeCover) {
      values.coverUrl = currentCover;
    }
    requireRule(!values.coverUrl || values.coverAlt, "Nhập mô tả ảnh bìa để hỗ trợ người dùng trình đọc màn hình.", "coverAlt");
    return { ...values, editorialVersion: "2" } as Record<string,string>;
  }
  function contestEditorial(deadline: number, previous?: unknown) {
    const info = editorial(contestFields, previous);
    requireRule(!info.format || contestFormats.some(item => item.value === info.format), "Chọn hình thức dự thi hợp lệ.", "format");
    const sizeError = teamSizeError(info);
    requireRule(!sizeError, sizeError, info.teamMin && !/^[1-9][0-9]{0,2}$/.test(info.teamMin) ? "teamMin" : "teamMax");
    const open = localProgramDateTime(info.registrationOpen);
    const close = localProgramDateTime(info.registrationClose);
    requireRule(!info.registrationOpen || open <= deadline, "Ngày giờ mở đăng ký phải hợp lệ và nằm trước hạn nộp.", "registrationOpen");
    requireRule(!info.registrationClose || (close <= deadline && (!info.registrationOpen || close >= open)),
      "Hạn đăng ký phải hợp lệ, từ lúc mở đăng ký đến hạn nộp.", "registrationClose");
    info.rounds = normalizeSchedule(info.rounds);
    info.reviewState = "draft";
    return info;
  }
  const richArticle = form.get("bodyFormat") === "rich";
  const contentFormat = articleFormat(form.get("articleFormat"));
  function articleBody() {
    const value = text("body", richArticle ? 36_000 : 12_000);
    if (!richArticle) return value;
    try { return encodeArticleDocument(value, contentFormat !== "rich"); }
    catch { throw new RuleError("Nhập nội dung bài viết và kiểm tra định dạng hoặc mô tả ảnh đã chèn.", "body"); }
  }
  function saveArticlePublication(articleId: string) {
    const day = text("publicationDate", 10, false);
    const timestamp = day ? parseArticleDate(day) : undefined;
    requireRule(!day || timestamp !== undefined, "Chọn ngày xuất bản hợp lệ.", "publicationDate");
    const byline = text("editorByline", 120, false);
    run(`INSERT INTO ops_article_presentation(article_id,display_at,byline) VALUES(?,?,?)
      ON CONFLICT(article_id) DO UPDATE SET display_at=excluded.display_at,byline=excluded.byline`,
    articleId, timestamp ?? null, byline);
  }
  function saveArticleExtras(articleId: string, body: string) {
    const references = new Set(articleAttachmentIds(readArticleDocument(body)));
    requireRule(references.size <= maxArticleUploads, `Mỗi bài viết tải tối đa ${maxArticleUploads} ảnh từ máy.`, "body");
    const existingImages = new Set(rows("SELECT id FROM ops_article_images WHERE article_id=?", articleId).map(row => String(row.id)));
    for (const id of references) {
      if (existingImages.has(id)) continue;
      const bytes = articleUploads.get(id);
      requireRule(bytes, "Có ảnh trong bài không còn khả dụng. Hãy chèn lại ảnh.", "body");
      run("INSERT INTO ops_article_images(id,article_id,content) VALUES(?,?,?)", id, articleId, bytes);
    }
    for (const id of existingImages) {
      if (!references.has(id)) run("DELETE FROM ops_article_images WHERE article_id=? AND id=?", articleId, id);
    }
    if (!richArticle) return;
    if (form.has("publicationDate") || form.has("editorByline")) saveArticlePublication(articleId);
    if (form.has("articleFormat")) {
      requireRule(form.get("articleFormat") === contentFormat, "Chọn định dạng nội dung hợp lệ.", "articleFormat");
      let url = "";
      if (contentFormat !== "rich" && !articleFile) {
        const stored = one("SELECT id FROM ops_article_files WHERE article_id=? AND kind=?", articleId, contentFormat);
        const previous = one("SELECT media_url FROM ops_article_presentation WHERE article_id=? AND format=?", articleId, contentFormat);
        url = stored ? "" : articleImageUrl(text("mediaUrl",1000,false) || previous?.media_url) || "";
        requireRule(stored || url, "Chọn tệp để đính kèm bài viết.", "articleFile");
      }
      run(`INSERT INTO ops_article_presentation(article_id,format,media_url,show_on_home,sitewide) VALUES(?,?,?,?,?)
        ON CONFLICT(article_id) DO UPDATE SET format=excluded.format,media_url=excluded.media_url,show_on_home=excluded.show_on_home,sitewide=excluded.sitewide`,
      articleId, contentFormat, url, 0, 0);
      if (articleFile) {
        run(`INSERT INTO ops_article_files(id,article_id,kind,name,mime,content) VALUES(?,?,?,?,?,?)
          ON CONFLICT(article_id) DO UPDATE SET id=excluded.id,kind=excluded.kind,name=excluded.name,mime=excluded.mime,content=excluded.content`,
        randomUUID(), articleId, articleFile.kind, articleFile.name, articleFile.mime, articleFile.bytes);
      } else {
        run("DELETE FROM ops_article_files WHERE article_id=? AND kind<>?", articleId, contentFormat);
      }
    }
    if (form.has("slug") || form.has("excerpt")) {
      const slug = text("slug", 42, false);
      requireRule(!slug || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), "Dùng chữ thường, số và dấu gạch ngang.", "slug");
      run(`INSERT INTO ops_article_editorial(article_id,slug,excerpt,featured) VALUES(?,?,?,?)
        ON CONFLICT(article_id) DO UPDATE SET slug=excluded.slug,excerpt=excluded.excerpt,featured=excluded.featured`,
      articleId, slug, text("excerpt", 160, false), Number(form.get("featured") === "on"));
    }
    const categoryIds = [...new Set(form.getAll("category"))];
    requireRule(categoryIds.length <= 20 && categoryIds.every(category => typeof category === "string" &&
      /^[a-f0-9-]{36}$/.test(category) && one("SELECT 1 FROM ops_article_categories WHERE id=?", category)),
    "Chọn tối đa 20 chuyên mục đang tồn tại.", "category");
    run("DELETE FROM ops_article_category_links WHERE article_id=?", articleId);
    for (const category of categoryIds as string[]) run("INSERT INTO ops_article_category_links VALUES(?,?)", articleId, category);
    const remove = form.get("removeCover") === "on";
    requireRule(!remove || !image, "Bỏ chọn xóa ảnh trước khi tải ảnh mới.", "coverFile");
    if (remove) run("DELETE FROM ops_article_covers WHERE article_id=?", articleId);
    else if (image) {
      run(`INSERT INTO ops_article_covers(article_id,alt,content) VALUES(?,?,?)
        ON CONFLICT(article_id) DO UPDATE SET alt=excluded.alt,content=excluded.content`, articleId, text("coverAlt",160), image.bytes);
    } else if (one("SELECT 1 FROM ops_article_covers WHERE article_id=?", articleId)) {
      run("UPDATE ops_article_covers SET alt=? WHERE article_id=?", text("coverAlt",160), articleId);
    }
  }
  const operation = text("operation", 40);
  const work = module==="content" && operation.startsWith("work-");
  const moderation = module==="content" && ["approve","return","publish","archive"].includes(operation);
  const access = work ? permitted(viewer,"work") : !can(viewer,module) ? false :
    module==="content" ? permitted(viewer,moderation?"moderate":"author") :
    module==="reports" ? hasAdminAccess(viewer) :
    module==="attendance" ? permitted(viewer,"check") :
    module==="tests" && operation==="progress" ? permitted(viewer,"progress") :
    module==="contests" && ["mark","mark-draft"].includes(operation) ? permitted(viewer,"grade") : true;
  if (!access) {
    audit(viewer,"permission.denied",module+"."+(/^[a-z-]+$/.test(operation)?operation:"unknown"));
    requireRule(false);
  }
  const uploads: { name: string; mime: string; format: string; bytes: Buffer }[] = [];
  if (module === "content" && operation === "media-upload") {
    const files = form.getAll("mediaFile");
    requireRule(files.length > 0 && files.length <= 24, "Chọn từ 1 đến 24 tệp.", "mediaFile");
    let total = 0;
    for (const file of files) {
      requireRule(file instanceof File && file.size > 0, "Tệp rỗng.", "mediaFile");
      total += file.size;
      requireRule(total <= 24000000, "Tổng dung lượng vượt quá 24 MB.", "mediaFile");
      const name = file.name.split(/[\\/]/).pop()?.replace(/[\x00-\x1F\x7F]/g, "").trim().slice(-160);
      const format = name?.match(/\.([a-z0-9]+)$/i)?.[1].toUpperCase();
      requireRule(name && format, "Tên tệp cần có phần mở rộng.", "mediaFile");
      const kind = format === "JPG" ? "jpeg" : format.toLowerCase();
      if (["jpeg","png","gif","webp"].includes(kind)) {
        requireRule(file.size <= 8000000, "Ảnh tối đa 8 MB.", "mediaFile");
        try {
          const image = sharp(Buffer.from(await file.arrayBuffer()), { animated: true, limitInputPixels: 40000000, failOn: "warning" });
          const info = await image.metadata();
          if (info.format !== kind || file.type && file.type !== "image/" + kind) throw new Error();
          const bytes = await image.rotate().toBuffer();
          if (bytes.length > 8000000) throw new Error();
          uploads.push({ name, format, mime: "image/" + kind, bytes });
        } catch {
          throw new RuleError(`Không đọc được ${name}. Kiểm tra định dạng và dung lượng ảnh.`, "mediaFile");
        }
      } else {
        const type = format === "MP4" ? "video" : "document";
        const data = await readArticleFile(file, type);
        requireRule(data, articleFileError(type), "mediaFile");
        uploads.push({ ...data, format });
      }
    }
  }
  const articleSave = module === "content" && richArticle && ["draft", "edit"].includes(operation);
  const file = articleSave ? form.get("articleFile") : null;
  let articleFile: Awaited<ReturnType<typeof readArticleFile>>;
  if (file && contentFormat !== "rich") {
    requireRule(file instanceof File, articleFileError(contentFormat), "articleFile");
    if (file.size > 0) {
      articleFile = await readArticleFile(file, contentFormat);
      requireRule(articleFile, articleFileError(contentFormat), "articleFile");
    }
  }
  const articleUploads = new Map<string, Buffer>();
  if (articleSave) {
    const files = form.getAll("bodyImages").filter(file => !(file instanceof File && !file.name && file.size === 0));
    requireRule(files.length <= maxArticleUploads, `Mỗi bài viết tải tối đa ${maxArticleUploads} ảnh từ máy.`, "body");
    for (const file of files) {
      const uploadId = file instanceof File && articleAttachmentId(articleAttachmentPath + file.name);
      requireRule(uploadId && !articleUploads.has(uploadId), "Tệp ảnh trong bài không hợp lệ.", "body");
      const upload = await readProgramImage(file, "body");
      requireRule(upload, "Tệp ảnh trong bài không hợp lệ.", "body");
      articleUploads.set(uploadId, upload.bytes);
    }
  }
  const image = articleSave || (module==="events" && operation==="save") ||
    (module==="contests" && ["track","track-edit"].includes(operation))
    ? await readProgramImage(form.get("coverFile")) : null;
  const savingAssessment = module === "tests" && operation === "bank";
  if (savingAssessment) requireRule(globalOperator(viewer));
  const assessmentFile = savingAssessment ? await readAssessmentFile(form.get("assessmentFile")) : undefined;
  const rosterFile = module === "schools" && operation === "enrol" ? form.get("studentsFile") : null;
  const importedStudents = rosterFile instanceof File && rosterFile.name
    ? await readEnrolmentWorkbook(rosterFile)
    : undefined;
  const connection = storage();
  connection.exec("BEGIN IMMEDIATE");
  try {
    if(moderation && !hasAdminAccess(viewer)) requireRule(one("SELECT 1 FROM ops_content WHERE id=? AND author<>? AND status IN ('review','approved','published')",text("id",64),viewer.id));
    if (!isAdministrator(viewer)) {
      const key = (field="id") => String(form.get(field) ?? "").trim();
      const guard = (kind: Resource, value = key()) => requireRule(!protectedResource(viewer,kind,value));
      const own = (kind:Resource, value=key()) => requireRule(ownsResource(viewer,kind,value),"Bạn chỉ được xem nội dung của tài khoản khác.");
      if (module==="events" && key()) own("events");
      if (module==="sites") own("events",key("site"));
      if (module==="schools" && operation.startsWith("school-")) own("schools");
      if (module==="schools" && ["approve","close","delete"].includes(operation)) own("groups");
      if (module==="staff" && key()) own("staff");
      if (module==="reports" && operation==="resolve") own("incidents");
      if (module==="tests" && (operation.startsWith("bank-") || operation==="approve")) own("banks");
      if (module==="tests" && operation==="link-event") own("events",key("site"));
      if (module==="contests" && ["track-edit","track-submit","track-approve","track-review","track-publish","schedule-publication","cancel-publication","delete","end"].includes(operation)) own("contests");
      if (module==="contests" && operation==="revise") own("entries");
      if (module==="contests" && ["assign","unassign","approve","publish"].includes(operation)) own("entries",key("entry"));
      if (module==="events") guard("events");
      if (module==="sites") guard("events",key("site"));
      if (module==="schools") {
        if (operation.startsWith("school-")) guard("schools");
        if (["approve","close","delete"].includes(operation)) guard("groups");
      }
      if (module==="staff") guard("staff");
      if (module==="participants") {
        if (operation!=="delete") own("participants",key().toLowerCase());
        const filter=participantFilter(directoryScope(viewer));
        requireRule(one("SELECT 1 FROM registrations WHERE email=?"+filter.sql,key().toLowerCase(),...filter.args));
      }
      if (module==="reports") {
        guard("incidents");
        guard("events",key("site"));
        const incident = one("SELECT site_id FROM ops_incidents WHERE id=?",key());
        if (incident) guard("events",String(incident.site_id));
      }
      if (module==="tests") {
        if (["profile-transfer","release"].includes(operation))
          requireRule(one("SELECT 1 FROM ops_profiles WHERE member_id=? AND author=?",key(),viewer.id));
        guard("banks");
        if (operation==="link-event") {
          guard("events",key("site"));
          for (const field of ["career","digital"]) guard("versions",key(field));
        }
      }
      if (module==="contests" && !["mark","mark-draft"].includes(operation)) {
        guard("contests");
        guard("contests",key("track"));
        for (const entryId of new Set([key("entry"),key()])) {
          if (!entryId) continue;
          guard("entries",entryId);
          const entry = one("SELECT track_id FROM ops_entries WHERE id=?",entryId);
          if (entry) guard("contests",String(entry.track_id));
        }
      }
      if (module==="content" && !work) {
        const kind = operation.startsWith("category-") ? "categories" : operation.startsWith("media-") ? "media" : "articles";
        if (["approve","return","publish"].includes(operation)) requireRule(canModerateArticle(viewer,key()));
        else {
          if (key()) own(kind);
          for (const value of form.getAll("selectedId")) own(kind,String(value).trim());
        }
        guard(kind);
        for (const value of form.getAll("selectedId")) guard(kind,String(value));
        for (const value of form.getAll("category")) guard("categories",String(value));
      }
    }
    // Enforce unit boundaries even for administrators with global module permissions.
    const record=String(form.get("id") ?? "").trim();
    const site=String(form.get("site") ?? "").trim();
    if (site) requireRule(!outsideUnit(viewer,"events",site));
    if (module==="events" || (module==="tests" && (operation.startsWith("bank-") || operation==="approve"))
      || (module==="contests" && (operation.startsWith("track-") || ["delete","end","schedule-publication","cancel-publication"].includes(operation))))
      requireRule(!outsideUnit(viewer,module,record));
    if (module==="contests") {
      requireRule(!outsideUnit(viewer,"contests",String(form.get("track") ?? "").trim()));
      const entry=String(form.get("entry") ?? "").trim();
      for (const item of new Set([record,entry])) {
        const track=item && one("SELECT track_id FROM ops_entries WHERE id=?",item);
        if (track) requireRule(!outsideUnit(viewer,"contests",String(track.track_id)));
      }
    }
    if (module==="tests" && operation==="link-event") {
      for (const field of ["career","digital"]) requireRule(!outsideUnit(viewer,"online",String(form.get(field) ?? "").trim()));
    }
    const staffState=(key:string)=>one("SELECT role,scope,active,(SELECT school_id FROM ops_staff_units WHERE staff=ops_staff.id) AS unit FROM ops_staff WHERE id=?",key);
    const previousStaff=module==="staff" && operation!=="policy" ? staffState(String(form.get("id")??"")) : undefined;
    if (module==="staff" && !isAdministrator(viewer) && !["add","policy"].includes(operation)) {
      requireRule(previousStaff && previousStaff.role!=="super" && previousStaff.scope);
      requireUnit(viewer,String(previousStaff.scope));
    }
    if (module==="tests" && operation==="release") {
      const roster = one("SELECT g.school_id,g.site_id FROM ops_roster r JOIN ops_groups g ON g.id=r.group_id WHERE r.id=?",text("id",64));
      requireRule(roster && !protectedResource(viewer,"events",String(roster.site_id)));
      requireUnit(viewer,String(roster.school_id));
    }
    if (module==="schools" && ["school-edit","school-delete"].includes(operation)) requireUnit(viewer,text("id",64));
    if (module==="schools" && ["approve","close","delete"].includes(operation)) {
      const access = groupAccess(viewer);
      const group = one(`SELECT g.school_id,g.site_id FROM ops_groups g WHERE g.id=? AND ${access.sql}`, text("id",64),...access.values);
      requireRule(group && !protectedResource(viewer,"events",String(group.site_id)));
      requireUnit(viewer,String(group.school_id));
    }
    if (module==="staff" && operation==="disable") requireRule(text("id",64)!==viewer.id);
    if (module==="staff" && operation==="delete")
      requireRule(text("id",64)!==viewer.id,"Bạn không thể xóa tài khoản của mình.");
    if(module==="staff" && ["disable","delete","edit"].includes(operation) && !(operation==="edit" && (!form.get("role") || form.get("role")==="super"))){
      const key=text("id",64);
      const bootstrap=configuredAdmin("super");
      const enabled=rows("SELECT s.id FROM ops_staff s JOIN ops_super_admins a ON a.staff_id=s.id WHERE s.active=1 AND s.role='super' AND a.approved_at IS NOT NULL").map(r=>r.id);
      if(bootstrap?.active) enabled.push(bootstrap.id);
      if(ownerAuthenticator() && adminCredentials("administrator").passwordHash) enabled.push("administrator");
      requireRule(!enabled.includes(key) || enabled.length>1,"Không thể khóa hoặc xóa Super Admin cuối cùng đang hoạt động.");
    }
    let target: string = id;
    let auditTarget: string | undefined;
    let enrolmentMessage: string | undefined;
    let replacedContestCover = false;
    switch (`${module}/${operation}`) {
      case "events/cancel-publication":
      case "contests/cancel-publication": {
        requireRule(globalOperator(viewer));
        target = text("id", 64);
        requireProgramActive(module as ProgramKind, target);
        const now = Date.now();
        const error = "Lịch không còn khả dụng để hủy. Hãy tải lại trang.";
        if (module === "events") {
          const version = num("version", 1, 999_999_999);
          requireRule(run(`UPDATE ops_site_versions SET published_at=NULL,published_by=NULL
            WHERE site_id=? AND version=? AND published_at>?`, target, version, now).changes, error);
          run("UPDATE ops_sites SET status='draft' WHERE id=?", target);
        } else {
          const schedule = one("SELECT published_at FROM ops_track_editorial WHERE track_id=? AND published_at>?", target, now);
          requireRule(schedule, error);
          run("UPDATE ops_track_editorial SET published_at=NULL WHERE track_id=?", target);
          run("UPDATE ops_track_approvals SET approved_at=NULL WHERE track_id=? AND approved_by IS NULL AND approved_at=?", target, schedule.published_at);
        }
        break;
      }
      case "events/end":
      case "contests/end": {
        requireRule(globalOperator(viewer));
        target = text("id", 64);
        const site = module === "events";
        const [published] = site ? publishedSites(target) : publishedTracks(target);
        requireRule(published, "Chỉ có thể kết thúc chương trình đã công khai.");
        const column = programColumn[site ? "events" : "contests"];
        if (!run(`INSERT INTO ops_program_endings(${column},ended_at) VALUES(?,?) ON CONFLICT(${column}) DO NOTHING`,
          target, Date.now()).changes) {
          connection.exec("COMMIT");
          return "Chương trình đã kết thúc.";
        }
        break;
      }
      case "events/save": {
        const currentId = text("id", 64, false);
        requireRule(globalOperator(viewer) || currentId);
        if (currentId) {
          scopeAllowed(viewer, currentId);
          requireProgramActive("events", currentId);
          requireProgramUnpublished("events", currentId);
        }
        const day = text("day", 10);
        requireRule(validProgramDay(day), "Ngày tổ chức không hợp lệ.", "day");
        const capacity = num("capacity", 1, maxProgramCapacity);
        if (currentId) {
          requireRule(one("SELECT id FROM ops_sites WHERE id=?", currentId), "Không tìm thấy điểm.");
          const actual = one("SELECT COUNT(*) AS n FROM ops_roster WHERE site_id=?", currentId);
          const maxSlot = one("SELECT MAX(capacity) AS n FROM ops_slots WHERE site_id=?", currentId);
          requireRule(capacity >= Math.max(Number(actual?.n), Number(maxSlot?.n)), "Sức chứa thấp hơn số suất đã cấp hoặc sức chứa của khung giờ.", "capacity");
          run("UPDATE ops_sites SET label=?,venue=?,day=?,capacity=?,status='draft' WHERE id=?", text("label"), text("venue", 300), day, capacity, currentId);
          target = currentId;
        } else {
          run("INSERT INTO ops_sites(id,label,venue,day,capacity) VALUES(?,?,?,?,?)", id, text("label"), text("venue", 300), day, capacity);
          ensureProgramQr("events", id);
        }
        run(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,author,saved_at)
          SELECT id,1+(SELECT COALESCE(MAX(version),0) FROM ops_site_versions WHERE site_id=ops_sites.id),
            label,venue,day,capacity,?,? FROM ops_sites WHERE id=?`, viewer.id, Date.now(), target);
        const previous = currentId ? one("SELECT details FROM ops_site_editorial WHERE site_id=? ORDER BY version DESC LIMIT 1",currentId) : undefined;
        const info = editorial(eventFields,previous?.details);
        requireRule(!info.endDay || (validProgramDay(info.endDay) && info.endDay >= day), "Ngày kết thúc phải từ ngày bắt đầu trở đi.", "endDay");
        requireRule(!info.registrationClose || localProgramDateTime(info.registrationClose) <= eventRegistrationDeadline(day, info.endDay),
          "Hạn đăng ký phải là ngày giờ hợp lệ và nằm trước khi ngày hội kết thúc.", "registrationClose");
        info.agenda = normalizeSchedule(info.agenda, day, info.endDay || day);
        ensureActivityCodes("events", target, { details: JSON.stringify(info), day });
        run(`INSERT INTO ops_site_editorial SELECT site_id,MAX(version),? FROM ops_site_versions WHERE site_id=? GROUP BY site_id`,
          JSON.stringify(info),target);
        break;
      }
      case "events/delete": {
        requireRule(isAdministrator(viewer));
        target = text("id", 64);
        if (one("SELECT 1 FROM ops_removed_sites WHERE site_id=?", target)) {
          connection.exec("COMMIT");
          return "Ngày hội đã được xóa khỏi danh sách và website.";
        }
        requireRule(one("SELECT id FROM ops_sites WHERE id=?", target), "Không tìm thấy ngày hội.");
        run("INSERT INTO ops_program_endings(site_id,ended_at) VALUES(?,?) ON CONFLICT(site_id) DO NOTHING", target, Date.now());
        run("INSERT INTO ops_removed_sites(site_id) VALUES(?)", target);
        break;
      }
      case "events/submit":
      case "events/approve":
      case "events/schedule-publication":
      case "events/publish": {
        target = text("id", 64);
        if (operation === "submit") scopeAllowed(viewer, target);
        else requireRule(globalOperator(viewer));
        requireProgramActive("events", target);
        requireProgramUnpublished("events", target);
        const version = num("version", 1, 999_999_999);
        const draft = one(`SELECT v.version,v.author,v.published_at,v.day,e.details FROM ops_site_versions v
          LEFT JOIN ops_site_editorial e USING(site_id,version) WHERE v.site_id=? ORDER BY v.version DESC LIMIT 1`, target);
        requireRule(draft && draft.version === version && draft.published_at === null,
          "Bản nháp đã thay đổi hoặc đã được công bố. Tải lại trang để kiểm tra.");
        requireProgramEditorial(editorialData(draft.details), false);
        if (operation === "submit") {
          requireRule(run(`INSERT INTO ops_site_reviews(site_id,version,submitted_by,submitted_at) VALUES(?,?,?,?)
            ON CONFLICT(site_id,version) DO NOTHING`, target, version, viewer.id, Date.now()).changes, "Phiên bản này đã được gửi duyệt.");
          break;
        }
        if (operation === "approve") {
          requireRule(draft.author !== viewer.id, "Người duyệt phải khác người soạn ngày hội.");
          requireRule(run(`UPDATE ops_site_reviews SET approved_by=?,approved_at=?
            WHERE site_id=? AND version=? AND approved_at IS NULL AND submitted_by<>?`,
          viewer.id, Date.now(), target, version, viewer.id).changes, "Cần bản nháp đã gửi duyệt và người duyệt khác người gửi.");
          break;
        }
        requireRule(isAdministrator(viewer) || one("SELECT 1 FROM ops_site_reviews WHERE site_id=? AND version=? AND approved_at IS NOT NULL", target, version),
          "Phiên bản này cần được duyệt trước khi công bố.");
        const now = Date.now();
        const publishedAt = operation === "schedule-publication" ? localProgramDateTime(text("publishAt", 16)) : now;
        if (operation === "schedule-publication") {
          requireRule(publishedAt > now && publishedAt <= eventRegistrationDeadline(String(draft.day), editorialData(draft.details).endDay),
            "Giờ công bố phải ở tương lai và trước khi ngày hội kết thúc.", "publishAt");
        }
        requireRule(run("UPDATE ops_sites SET status='published' WHERE id=? AND status='draft'", target).changes, "Điểm đã được công bố hoặc không tồn tại.");
        requireRule(run(`UPDATE ops_site_versions SET published_at=?,published_by=? WHERE site_id=?
          AND version=? AND published_at IS NULL`, publishedAt, viewer.id, target, version).changes);
        break;
      }
      case "sites/slot": {
        const site = text("site", 64);
        scopeAllowed(viewer, site);
        const parent = one("SELECT capacity FROM ops_sites WHERE id=? AND id NOT IN (SELECT site_id FROM ops_removed_sites)", site);
        requireRule(parent, "Không tìm thấy điểm.");
        const start = text("starts", 5); const end = text("ends", 5);
        requireRule(programTimePattern.test(start), "Nhập giờ từ 00:00 đến 23:59.", "starts");
        requireRule(programTimePattern.test(end), "Nhập giờ từ 00:00 đến 23:59.", "ends");
        requireRule(start < end, "Giờ kết thúc phải sau giờ bắt đầu.", "ends");
        const team = text("team", 1);
        requireRule(["A","B","C"].includes(team), "Cụm không hợp lệ.");
        requireRule(!one("SELECT id FROM ops_slots WHERE site_id=? AND team=? AND starts<? AND ends>?", site, team, end, start), "Cụm đã có khung giờ bị trùng.", "starts");
        run("INSERT INTO ops_slots VALUES(?,?,?,?,?,?)", id, site, team, start, end, num("capacity", 1, Number(parent.capacity)));
        break;
      }
      case "schools/zone": {
        requireRule(isSuperAdmin(viewer));
        target = text("id",64,false) || id;
        const label = text("label");
        const schools = [...new Set(form.getAll("schools").map(String))];
        requireRule(schools.length, "Chọn ít nhất một trường hoặc đơn vị.");
        requireRule(!one("SELECT 1 FROM ops_zones WHERE kind='school' AND LOWER(label)=LOWER(?) AND id<>?",label,target),
          "Tên vùng đã tồn tại.", "label");
        if (target === id) run("INSERT INTO ops_zones(id,label,kind) VALUES(?,?,'school')",id,label);
        else {
          requireRule(run("UPDATE ops_zones SET label=? WHERE id=? AND kind='school'",label,target).changes);
          run("DELETE FROM ops_zone_schools WHERE zone_id=?",target);
        }
        for (const school of schools) {
          requireRule(one("SELECT id FROM ops_schools WHERE id=?",school),"Trường hoặc đơn vị không hợp lệ.");
          requireRule(!one("SELECT 1 FROM ops_zone_schools WHERE school_id=?",school),"Đơn vị đã thuộc vùng khác.");
          run("INSERT INTO ops_zone_schools(zone_id,school_id) VALUES(?,?)",target,school);
        }
        break;
      }
      case "schools/zone-delete": {
        requireRule(isSuperAdmin(viewer));
        target=text("id",64);
        requireRule(one("SELECT 1 FROM ops_zones WHERE id=? AND kind='school'",target),"Vùng không còn tồn tại.");
        run("UPDATE ops_staff SET scope=NULL WHERE scope=?",target);
        run("DELETE FROM ops_zone_schools WHERE zone_id=?",target);
        requireRule(run("DELETE FROM ops_zones WHERE id=? AND kind='school'",target).changes);
        break;
      }
      case "schools/zone-assign": {
        requireRule(isSuperAdmin(viewer));
        target = text("zone",64);
        requireRule(one("SELECT 1 FROM ops_zones WHERE id=? AND kind='school'",target),"Chọn vùng hợp lệ.");
        const accounts = new Set(form.getAll("accounts").map(String));
        requireRule(accounts.size, "Chọn tài khoản phụ trách vùng.");
        const managers = zoneManagers(viewer);
        for (const account of accounts) {
          const manager = managers.find(m=>m.id===account);
          requireRule(manager, "Tài khoản không hợp lệ.");
          if (manager.scope===target) continue;
          run("UPDATE ops_staff SET scope=? WHERE id=?",target,account);
          resetScopeAccess(account);
          audit(viewer,"schools.zone-member",target+"/"+account);
        }
        break;
      }
      case "schools/school":
        requireRule(can(viewer,"schools"));
        run("INSERT INTO ops_schools VALUES(?,?)", id, text("label"));
        break;
      case "schools/school-edit": {
        requireRule(globalOperator(viewer));
        target = text("id", 64);
        const label = text("label");
        requireRule(!one("SELECT 1 FROM ops_schools WHERE LOWER(label)=LOWER(?) AND id<>?", label, target),
          "Tên trường hoặc đơn vị đã tồn tại.", "label");
        requireRule(run("UPDATE ops_schools SET label=? WHERE id=?", label, target).changes,
          "Không tìm thấy trường hoặc đơn vị.");
        break;
      }
      case "schools/school-delete": {
        requireRule(isSuperAdmin(viewer));
        target = text("id", 64);
        const school = one(`SELECT ${schoolDeletionStatus} AS deletion_status FROM ops_schools h WHERE h.id=?`, target);
        requireRule(school, "Không tìm thấy trường hoặc đơn vị.");
        requireRule(school.deletion_status !== "delegation",
          "Trường hoặc đơn vị còn đoàn đã đăng ký. Hãy xử lý các đoàn trước khi xóa.");
        requireRule(school.deletion_status !== "linked", "Trường hoặc đơn vị đang liên kết với tài khoản hoặc phạm vi quản lý.");
        run("DELETE FROM ops_schools WHERE id=?", target);
        break;
      }
      case "schools/group": {
        const site = text("site", 64); const school = text("school", 64);
        scopeAllowed(viewer, site, school);
        requireProgramActive("events", site);
        const selected = one("SELECT EXISTS(SELECT 1 FROM ops_site_versions WHERE site_id=ops_sites.id AND published_at<=?) AS published FROM ops_sites WHERE id=?", Date.now(), site);
        requireRule(selected && (viewer.role !== "school" || selected.published) &&
          one("SELECT id FROM ops_schools WHERE id=?", school), "Điểm hoặc trường chưa sẵn sàng.");
        requireRule(!one("SELECT id FROM ops_groups WHERE site_id=? AND school_id=?", site, school), "Trường đã có đoàn đăng ký tại điểm này.");
        const contact = text("contact",100).normalize("NFC").replace(/ +/g," ");
        const email = text("email",254,false).toLowerCase();
        const phone = normalizePhone(text("phone",24,false));
        requireRule(/^\p{L}[\p{L}\p{M} .’'-]{1,99}$/u.test(contact), "Nhập họ tên người đại diện từ 2 đến 100 ký tự.");
        requireRule((email || phone) && (!email || isValidEmail(email)) && (!phone || /^\+84[1-9]\d{8,9}$/.test(phone)),
          "Nhập email hoặc số điện thoại Việt Nam hợp lệ của người đại diện.");
        const expected = form.has("expected") ? num("expected",1,100000) : 1;
        run("INSERT INTO ops_groups(id,site_id,school_id,expected) VALUES(?,?,?,?)", id, site, school, expected);
        run("INSERT INTO ops_group_details(group_id,contact_name,contact_email,contact_phone) VALUES(?,?,?,?)",id,contact,email || null,phone || null);
        break;
      }
      case "schools/approve": {
        requireRule(globalOperator(viewer));
        target = text("id", 64);
        requireRule(run(`UPDATE ops_groups SET status='approved' WHERE id=? AND status='pending'
          AND site_id NOT IN (SELECT site_id FROM ops_removed_sites)`, target).changes, "Đoàn chưa sẵn sàng để duyệt.");
        for(const staff of rows(`SELECT a.id,a.scope,s.label FROM ops_staff a JOIN ops_groups g ON g.id=?
          JOIN ops_sites s ON g.site_id=s.id WHERE a.active=1 AND a.role IN ('school','operations','super') AND
          (a.scope=g.school_id OR EXISTS(SELECT 1 FROM ops_zone_schools z WHERE z.school_id=g.school_id AND z.zone_id=a.scope))`,target)){
          const account: Viewer = {id:String(staff.id),role:"school",name:"",scope:String(staff.scope)};
          const access = groupAccess(account);
          if (!one(`SELECT 1 FROM ops_groups g WHERE g.id=? AND ${access.sql}`,target,...access.values)) continue;
          notifyAccount(String(staff.id),"Đoàn của trường đã được xác nhận tại "+staff.label+".");
        }
        break;
      }
      case "schools/close": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireRule(one(`SELECT id FROM ops_groups WHERE id=? AND status='approved'
          AND site_id NOT IN (SELECT site_id FROM ops_removed_sites)`,target), "Chỉ đóng đoàn đã xác nhận tại ngày hội còn trong danh sách.");
        requireRule(run(`INSERT INTO ops_group_details(group_id,closed_at) VALUES(?,?)
          ON CONFLICT(group_id) DO UPDATE SET closed_at=excluded.closed_at WHERE ops_group_details.closed_at IS NULL`,target,Date.now()).changes,
          "Đoàn đã đóng.");
        break;
      }
      case "schools/delete": {
        requireRule(globalOperator(viewer));
        target = text("id", 64);
        requireRule(one(`SELECT id FROM ops_groups WHERE id=?
          AND site_id NOT IN (SELECT site_id FROM ops_removed_sites)`, target), "Không tìm thấy đoàn.");
        requireRule(!one("SELECT 1 FROM ops_roster WHERE group_id=? LIMIT 1", target),
          "Đoàn đã cấp suất tham gia. Bạn có thể đóng cấp suất để giữ các suất đã cấp.");
        run("DELETE FROM ops_group_details WHERE group_id=?", target);
        run("DELETE FROM ops_groups WHERE id=?", target);
        break;
      }
      case "schools/enrol": {
        target = text("group", 64);
        const access = groupAccess(viewer);
        const group = one(`SELECT g.*,s.capacity,h.closed_at FROM ops_groups g JOIN ops_sites s ON s.id=g.site_id
          LEFT JOIN ops_group_details h ON h.group_id=g.id WHERE g.id=? AND ${access.sql}`, target,...access.values);
        requireRule(group, "Không tìm thấy đoàn.");
        scopeAllowed(viewer, String(group.site_id), String(group.school_id));
        requireProgramActive("events", String(group.site_id));
        requireRule(group.status === "approved", "Đoàn cần được xác nhận trước khi cấp suất.");
        requireRule(group.closed_at === null, "Đoàn đã đóng cấp suất.");
        const entered = text("students", 26_000, false);
        requireRule(!importedStudents || !entered, "Chỉ dùng một cách nhập danh sách.", "students");
        if (importedStudents && !importedStudents[0].legacy) {
          const errors = new Map<string,number[]>();
          function skip(line:number, reason:string) {
            const lines=errors.get(reason) ?? [];
            lines.push(line);
            errors.set(reason,lines);
          }
          const existing=Number(one("SELECT COUNT(*) AS n FROM ops_roster WHERE site_id=?",group.site_id)?.n);
          let issued=0;
          for(let offset=0;offset<importedStudents.length;offset+=150){
            const batch=importedStudents.slice(offset,offset+150);
            const emails=batch.filter(row=>!row.issue).map(row=>row.email);
            const accounts=new Map((emails.length ? rows(`SELECT a.email,m.school_id,r.id AS pass FROM registrations a
              LEFT JOIN ops_school_members m ON m.email=a.email
              LEFT JOIN ops_roster r ON r.email=a.email AND r.site_id=?
              WHERE a.verified_at IS NOT NULL AND a.delivery_mode=? AND a.deleted_at IS NULL AND a.locked_at IS NULL
                AND a.email IN (${emails.map(()=>"?").join(",")})`,group.site_id,mode,...emails) : [])
              .map(row=>[String(row.email).toLowerCase(),row]));
            const members:string[]=[];
            const passes:string[]=[];
            for(const row of batch){
              if(row.issue){skip(row.line,row.issue);continue;}
              const account=accounts.get(row.email);
              if(!account || (account.school_id ? account.school_id!==group.school_id : !globalOperator(viewer)) || account.pass){
                skip(row.line,"không đủ điều kiện hoặc đã có suất");continue;
              }
              if(existing+issued>=Number(group.capacity)){skip(row.line,"hết suất");continue;}
              if(!account.school_id) members.push(String(account.email));
              passes.push(randomUUID(),target,String(group.site_id),String(account.email),"TF-"+randomBytes(9).toString("hex").toUpperCase());
              issued++;
            }
            if(members.length) run("INSERT INTO ops_school_members(email,school_id) VALUES "+members.map(()=>"(?,?)").join(","),...members.flatMap(email=>[email,group.school_id]));
            if(passes.length) run("INSERT INTO ops_roster(id,group_id,site_id,email,code) VALUES "+Array(passes.length/5).fill("(?,?,?,?,?)").join(","),...passes);
          }
          const detail=Array.from(errors,([reason,lines])=>`Dòng ${lines.join(", ")}: ${reason}.`).join(" ");
          requireRule(issued>0,"Không có suất mới. "+detail,"studentsFile");
          enrolmentMessage=`Đã cấp ${issued} suất.`+(detail ? ` Bỏ qua ${importedStudents.length-issued} dòng. ${detail}` : "");
          break;
        }
        const identities = (importedStudents?.map(student => student.email || student.studentId) ?? entered.split(/[\s,;]+/).filter(Boolean))
          .map(value => value.includes("@") ? value.toLowerCase() : value.toUpperCase());
        requireRule(identities.length > 0 && identities.length <= 1500 &&
          identities.every(value => value.includes("@") ? isValidEmail(value) : enrolmentIdPattern.test(value)),
          "Nhập tối đa 1.500 mã số học sinh hoặc email hợp lệ.", importedStudents ? "studentsFile" : "students");
        requireRule(new Set(identities).size === identities.length, "Danh sách có mã số học sinh hoặc email bị trùng.");
        const existing = one("SELECT COUNT(*) AS n FROM ops_roster WHERE site_id=?", group.site_id);
        let issued = 0;
        for (const identity of identities) {
          const lookup = identity.includes("@") ? "email=? AND student_id=''" : "student_id=?";
          const account = one(`SELECT email FROM registrations WHERE ${lookup}
            AND verified_at IS NOT NULL AND delivery_mode=? AND deleted_at IS NULL AND locked_at IS NULL`, identity, mode);
          requireRule(account, "Có tài khoản không hợp lệ, chưa xác nhận hoặc đang bị khóa. Danh sách chưa được cấp suất.");
          const membership = one("SELECT school_id FROM ops_school_members WHERE email=?",account.email);
          requireRule(membership ? membership.school_id === group.school_id : globalOperator(viewer), "Có tài khoản chưa được xác minh thuộc trường này.");
          const hasPass = one("SELECT id FROM ops_roster WHERE site_id=? AND email=?", group.site_id, account.email);
          requireRule(!hasPass, "Có tài khoản đã có suất tại điểm này. Không thêm danh sách.");
          requireRule(Number(existing?.n) + issued < Number(group.capacity), "Điểm tổ chức không còn đủ sức chứa.");
          if (!membership) run("INSERT INTO ops_school_members VALUES(?,?)", account.email, group.school_id);
          run("INSERT INTO ops_roster(id,group_id,site_id,email,code) VALUES(?,?,?,?,?)",
            randomUUID(), target, group.site_id, account.email, "TF-" + randomBytes(9).toString("hex").toUpperCase());
          issued++;
        }
        break;
      }
      case "attendance/check": {
        requireRule(globalOperator(viewer) || viewer.role === "coordinator" || viewer.role === "checkin");
        const event = text("site", 64);
        const site = siteScope(viewer);
        const member = one(`SELECT r.id,r.checked_at FROM ops_roster r JOIN registrations a ON a.email=r.email JOIN ops_groups g ON g.id=r.group_id
          WHERE r.code=? AND r.site_id=? AND ${scopeFilter("r.site_id")} AND ${scopeFilter("g.school_id","school")} AND a.delivery_mode=? AND a.verified_at IS NOT NULL
          AND a.deleted_at IS NULL AND a.locked_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM ops_removed_sites x WHERE x.site_id=r.site_id)`,
          text("code", 40).toUpperCase(), event, site, schoolScope(viewer), mode);
        requireRule(member, "Mã tham gia không hợp lệ.");
        if (member.checked_at !== null) {
          connection.exec("COMMIT");
          return "Suất này đã check-in trước đó.";
        }
        target = String(member.id);
        requireRule(run("UPDATE ops_roster SET checked_at=? WHERE id=? AND checked_at IS NULL", Date.now(), target).changes,"Suất này đã điểm danh trước đó.");
        break;
      }
      case "attendance/program-clear": {
        requireRule(globalOperator(viewer));
        const kind = text("kind", 8);
        requireRule(kind === "events" || kind === "contests");
        target = text("id", 80);
        requireRule(ownsResource(viewer,kind,target));
        const email = text("email", 254);
        requireRule(isValidEmail(email));
        const [program] = kind === "events" ? publishedSites(target) : publishedTracks(target);
        requireRule(program, "Chương trình không còn khả dụng.");
        const { sql, values } = programAttendanceSource(kind, target);
        requireParticipantUnit(viewer,email);
        const attendance = one(`SELECT * FROM (${sql}) AS program_attendees WHERE email=?`, ...values, email);
        if (!attendance || (attendance.checked_in_at === null && attendance.checked_out_at === null)) {
          connection.exec("COMMIT");
          return "Bản ghi điểm danh đã được xóa.";
        }
        requireRule(String(attendance.checked_in_at ?? "") === text("checkedInAt", 20, false) &&
          String(attendance.checked_out_at ?? "") === text("checkedOutAt", 20, false),
        "Điểm danh vừa thay đổi. Hãy làm mới danh sách rồi thử lại.");
        const { registration_code: code, qr_id: qrId } = attendance;
        if (typeof code === "string") run("DELETE FROM ops_program_attendance WHERE registration_code=?", code);
        if (typeof qrId === "string") run("DELETE FROM ops_activity_visits WHERE email=? AND token IN (SELECT token FROM ops_activity_qr WHERE qr_id=?)", email, qrId);
        if (typeof qrId === "string") run("DELETE FROM ops_program_guest_attendance WHERE qr_id=? AND email=?", qrId, email);
        if (kind === "events") run("UPDATE ops_roster SET checked_at=NULL WHERE site_id=? AND email=?", target, email);
        break;
      }
      case "reports/incident": {
        const site=text("site",64);
        requireRule(hasAdminAccess(viewer) && one("SELECT id FROM ops_sites WHERE id=?",site));
        run("INSERT INTO ops_incidents(id,site_id,title,created,reporter) VALUES(?,?,?,?,?)",id,site,text("title",300),Date.now(),viewer.id);
        break;
      }
      case "reports/resolve": {
        target=text("id",64);
        requireRule(hasAdminAccess(viewer) && run("UPDATE ops_incidents SET resolved=?,resolution=? WHERE id=? AND resolved IS NULL",
          Date.now(),text("resolution",500),target).changes,"Không tìm thấy sự cố đang mở.");
        break;
      }
      case "tests/link-event": {
        requireRule(globalOperator(viewer));
        target=text("site",64);
        requireProgramActive("events",target);
        for(const track of ["digital","career"]){
          const version=text(track,64);
          requireRule(one("SELECT 1 FROM ops_assessment_versions WHERE id=? AND track=? AND state='published'",version,track),
            "Chọn đúng bộ đề đang công bố cho từng bài.");
          run(`INSERT INTO ops_event_tests(site_id,track,version_id) VALUES(?,?,?)
            ON CONFLICT(site_id,track) DO UPDATE SET version_id=excluded.version_id`,target,track,version);
        }
        break;
      }
      case "tests/progress": {
        requireRule(viewer.role !== "school");
        target = text("member", 64);
        const member = one("SELECT r.site_id,r.checked_at,g.school_id FROM ops_roster r JOIN ops_groups g ON r.group_id=g.id WHERE r.id=?", target);
        requireRule(member);
        scopeAllowed(viewer, String(member.site_id), String(member.school_id));
        requireRule(member.checked_at, "Cần check-in trước khi ghi nhận bài.");
        const track = text("track", 10); const status = text("status", 10); const source = text("source", 10);
        requireRule(["digital","career"].includes(track) && ["paper","done"].includes(status) && ["paper","device"].includes(source) && (status !== "paper" || source === "paper"), "Trạng thái bài đánh giá không hợp lệ.");
        const previous = one("SELECT status FROM ops_progress WHERE member_id=? AND track=?", target, track);
        requireRule(previous?.status !== "done", "Bài đã hoàn tất được khóa. Cần quy trình đính chính.");
        const score = track === "digital" && status === "done" ? num("score", 0, 100) : null;
        const careerPaper = track === "career" && status === "done" && source === "paper";
        const answers = text("careerAnswers", 3_700, false).split(/\r?\n/u).map(answer => answer.trim());
        requireRule(!careerPaper || (answers.length === 12 && answers.every(answer => answer.length > 0 && answer.length <= 300)),
          "Nhập đủ 12 câu trả lời theo thứ tự, mỗi dòng một câu và tối đa 300 ký tự mỗi dòng.", "careerAnswers");
        requireRule(careerPaper || answers.every(answer => !answer), "Chỉ nhập câu trả lời khi hoàn tất bài nghề từ phiếu giấy.", "careerAnswers");
        run(`INSERT INTO ops_progress VALUES(?,?,?,?,?) ON CONFLICT(member_id,track)
          DO UPDATE SET status=excluded.status,source=excluded.source,score=excluded.score`, target, track, status, source, score);
        const history = one("INSERT INTO ops_progress_history(member_id,track,status,source,score,actor,recorded) VALUES(?,?,?,?,?,?,?) RETURNING id",
          target, track, status, source, score, viewer.id, Date.now());
        if (careerPaper) run("INSERT INTO ops_career_paper_answers VALUES(?,?)", history!.id, JSON.stringify(answers));
        break;
      }
      case "tests/bank": {
        const track = text("track", 10);
        requireRule(["digital","career"].includes(track), "Loại bài không hợp lệ.");
        const entered = text("questions", 18_000, false);
        requireRule(!assessmentFile?.questions && !assessmentFile?.mcq || !entered, "Chỉ dùng một cách nhập câu hỏi.", "questions");
        const questions = assessmentFile?.questions ?? entered;
        const lines = questions.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
        const manual = form.getAll("mcqPrompt");
        const recognized = form.get("questionSource") === "recognized";
        if (recognized) requireRule(manual.length > 0 && manual.length <= recognizedQuestionLimit,
          `Chọn từ 1 đến ${recognizedQuestionLimit} câu.`, "manualQuestions");
        const count = recognized ? manual.length : track === "digital" ? 20 : 12;
        const options = assessmentChoices.map(letter => form.getAll(`mcqOption${letter}`));
        const answers = form.getAll("mcqAnswer");
        const hasManual = [manual, ...options, answers].some(column => column.length > 0);
        if (hasManual) {
          requireRule(!assessmentFile && !entered, "Chỉ dùng một cách nhập câu hỏi.", "manualQuestions");
          requireRule([manual, ...options, answers].every(column => column.length === count),
            `Bài đánh giá này cần đúng ${count} câu.`, "manualQuestions");
        }
        const mcq = hasManual
          ? manual.map((prompt, index) => validatedAssessmentQuestion(
            [prompt, ...options.map(column => column[index]), ...form.getAll(`mcqExtra${index}`), answers[index]], `Câu ${index + 1}`, "manualQuestions"))
          : assessmentFile?.mcq;
        requireRule(mcq ? assessmentFile?.structured || mcq.length === count : (!questions && assessmentFile?.document) ||
          (lines.length === count && lines.every(line => line.length <= 500)),
        "Tải tệp PDF hoặc nhập đúng 20 câu cho bài số, 12 câu cho bài nghề.", entered ? "questions" : "assessmentFile");
        const version = Number(one("SELECT MAX(version) AS v FROM ops_banks WHERE track=?", track)?.v) + 1;
        const schedule = (key: string) => {
          const value = text(key, 16, false);
          if (!value) return null;
          const time = Date.parse(value + ":00+07:00");
          requireRule(Number.isFinite(time) && new Date(time + 7 * 3600000).toISOString().slice(0, 16) === value,
            "Ngày giờ không hợp lệ.", key);
          return time;
        };
        const opensAt = schedule("opensAt"), closesAt = schedule("closesAt");
        requireRule(opensAt === null || closesAt === null || opensAt < closesAt, "Giờ đóng bài phải sau giờ mở bài.", "closesAt");
        const settings = {
          purpose: text("purpose", 1000, false) || undefined, instructions: text("instructions", 2000, false) || undefined,
          minutes: form.has("minutes") ? num("minutes", 1, 180) : 25,
          attemptLimit: form.has("attemptLimit") ? num("attemptLimit", 1, 20) : 1,
          timed: !form.has("minutes") || form.has("timed"), shuffleQuestions: form.has("shuffleQuestions"),
          shuffleOptions: form.has("shuffleOptions"),
        };
        run("INSERT INTO ops_banks(id,track,version,title,questions,author,document,status,settings,opens_at,closes_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
          id, track, version, text("title"), mcq ? encodeAssessmentMcq(mcq) : lines.join("\n"), viewer.id,
          assessmentFile?.document ?? null, hasAdminAccess(viewer) ? "approved" : "review", JSON.stringify(settings), opensAt, closesAt);
        if (mcq?.every(item => item.answer)) run("INSERT INTO ops_bank_answer_keys(bank_id,answers) VALUES(?,?)", id, JSON.stringify(mcq.map(item => item.answer)));
        break;
      }
      case "tests/approve": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireRule(run("UPDATE ops_banks SET status='approved' WHERE id=? AND status='review' AND author<>?", target,viewer.id).changes, "Bộ đề cần một người duyệt khác người soạn.");
        break;
      }
      case "tests/bank-publish": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        const bank = one(`SELECT b.published_at FROM ops_banks b WHERE b.id=? AND (${assessmentBankStatus})='approved'`, target);
        requireRule(bank, "Bài đánh giá cần được duyệt trước khi công bố.");
        if (!bank.published_at) {
          run("UPDATE ops_banks SET status='approved',published_at=? WHERE id=?", Date.now(), target);
        }
        break;
      }
      case "tests/bank-delete": {
        requireRule(hasAdminAccess(viewer));
        target = text("id",64);
        requireRule(run("DELETE FROM ops_banks WHERE id=?", target).changes, "Bài đánh giá không còn tồn tại.");
        run("DELETE FROM ops_program_units WHERE kind='tests' AND program=?",target);
        break;
      }
      case "tests/bank-unpublish": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireRule(run("UPDATE ops_banks SET published_at=NULL WHERE id=? AND published_at IS NOT NULL", target).changes,
          "Bài đánh giá hiện không hiển thị trên website.");
        break;
      }
      case "tests/profile": {
        requireRule(globalOperator(viewer) || viewer.role === "mentor");
        target = text("member",64);
        const member = one("SELECT r.site_id,r.checked_at,g.school_id FROM ops_roster r JOIN ops_groups g ON r.group_id=g.id WHERE r.id=?",target);
        requireRule(member);
        requireUnit(viewer,String(member.school_id));
        if (viewer.role === "mentor") requireRule(profileMentors(String(member.site_id),viewer).some(mentor => mentor.id === viewer.id));
        requireRule(member.checked_at,"Cần check-in trước khi lập hồ sơ.");
        requireRule(Number(one("SELECT COUNT(*) AS n FROM ops_progress WHERE member_id=? AND status='done'",target)?.n) === 2,"Hồ sơ cần đủ hai bài hợp lệ.");
        requireRule(run(`INSERT INTO ops_profiles(member_id,summary,author) VALUES(?,?,?)
          ON CONFLICT(member_id) DO UPDATE SET summary=excluded.summary,author=excluded.author
          WHERE ops_profiles.released IS NULL AND COALESCE(
            (SELECT editor_id FROM ops_profile_editors WHERE member_id=ops_profiles.member_id), ops_profiles.author
          )=excluded.author`,target,text("summary",4000),viewer.id).changes,
          "Chỉ người phụ trách được sửa bản nháp hồ sơ.");
        break;
      }
      case "tests/profile-transfer": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        const recipient = text("mentor",64);
        const draft = one(`SELECT p.released,r.site_id,(SELECT school_id FROM ops_groups WHERE id=r.group_id) AS school_id,COALESCE(e.editor_id,p.author) AS editor
          FROM ops_profiles p JOIN ops_roster r ON r.id=p.member_id
          LEFT JOIN ops_profile_editors e ON e.member_id=p.member_id WHERE p.member_id=?`, target);
        requireRule(draft && !protectedResource(viewer,"events",String(draft.site_id)));
        requireRule(draft?.released === null, "Chỉ có thể chuyển giao hồ sơ chưa phát hành.");
        requireRule(draft.editor === text("editor",64), "Người phụ trách đã thay đổi. Tải lại trang để kiểm tra.");
        requireUnit(viewer,String(draft.school_id));
        requireRule(one("SELECT 1 FROM ops_staff WHERE id=? AND scope=?", recipient,draft.school_id),"Chọn Mentor có quyền tại điểm và thuộc cùng đơn vị.");
        requireRule(recipient !== draft.editor && profileMentors(String(draft.site_id),viewer).some(mentor => mentor.id === recipient),
          "Chọn một Mentor đang hoạt động và có quyền tại điểm này.", "mentor");
        run(`INSERT INTO ops_profile_editors(member_id,editor_id) VALUES(?,?)
          ON CONFLICT(member_id) DO UPDATE SET editor_id=excluded.editor_id`, target, recipient);
        auditTarget = JSON.stringify({ member: target, from: draft.editor, to: recipient });
        break;
      }
      case "tests/release": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireRule(run(`UPDATE ops_profiles SET released=? WHERE member_id=? AND released IS NULL AND author<>?
          AND NOT EXISTS(SELECT 1 FROM ops_profile_editors WHERE member_id=ops_profiles.member_id AND editor_id=?)`,
          Date.now(),target,viewer.id,viewer.id).changes,"Hồ sơ cần người phát hành khác người soạn và người đang phụ trách.");
        break;
      }
      case "contests/track": {
        requireRule(globalOperator(viewer));
        const deadline = contestDeadline(text("deadline",16));
        run("INSERT INTO ops_tracks VALUES(?,?,?,?)", id, text("title"), text("rules",5000,false), num("quota",0,1000));
        ensureProgramQr("contests", id);
        run("INSERT INTO ops_track_approvals(track_id,author,deadline) VALUES(?,?,?)",id,viewer.id,deadline);
        const info = contestEditorial(deadline);
        ensureActivityCodes("contests", id, { details: JSON.stringify(info) });
        run("INSERT INTO ops_track_editorial(track_id,details) VALUES(?,?)",id,JSON.stringify(info));
        break;
      }
      case "contests/track-edit": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireProgramActive("contests", target);
        requireProgramUnpublished("contests", target);
        const approval = one("SELECT approved_at FROM ops_track_approvals WHERE track_id=?",target);
        requireRule(!approval || approval.approved_at===null,"Thể lệ đã được duyệt và đang khóa chỉnh sửa.");
        const deadline = contestDeadline(text("deadline",16));
        requireRule(run("UPDATE ops_tracks SET title=?,rules=?,quota=? WHERE id=?",text("title"),text("rules",5000,false),num("quota",0,1000),target).changes,
          "Không tìm thấy hạng mục.");
        run(`INSERT INTO ops_track_approvals(track_id,author,deadline) VALUES(?,?,?)
          ON CONFLICT(track_id) DO UPDATE SET author=excluded.author,deadline=excluded.deadline`,target,viewer.id,deadline);
        const previous = one("SELECT details FROM ops_track_editorial WHERE track_id=?",target);
        const info = contestEditorial(deadline,previous?.details);
        ensureActivityCodes("contests", target, { details: JSON.stringify(info) });
        run(`INSERT INTO ops_track_editorial(track_id,details) VALUES(?,?)
          ON CONFLICT(track_id) DO UPDATE SET details=excluded.details`,target,JSON.stringify(info));
        replacedContestCover = (editorialData(previous?.details).coverUrl ?? "") !== info.coverUrl;
        break;
      }
      case "contests/track-submit": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireProgramActive("contests", target);
        const draft = one(`SELECT e.details,a.deadline,a.approved_at,t.rules FROM ops_track_editorial e
          JOIN ops_track_approvals a USING(track_id) JOIN ops_tracks t ON t.id=e.track_id WHERE e.track_id=?`,target);
        requireRule(draft && !draft.approved_at && Number(draft.deadline)>Date.now(), "Cần bản nháp có hạn nộp trong tương lai.");
        const info = editorialData(draft.details);
        requireRule(info.reviewState==="draft", "Hạng mục đã được gửi duyệt.");
        requireProgramEditorial(info,true,draft.rules);
        info.reviewState = "review";
        run("UPDATE ops_track_editorial SET details=? WHERE track_id=?",JSON.stringify(info),target);
        break;
      }
      case "contests/track-review": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireProgramActive("contests", target);
        const deadline = contestDeadline(text("deadline",16));
        requireRule(run(`INSERT INTO ops_track_approvals(track_id,author,deadline)
          SELECT id,?,? FROM ops_tracks WHERE id=? ON CONFLICT DO NOTHING`,viewer.id,deadline,target).changes,
          "Hạng mục không tồn tại hoặc đã có yêu cầu duyệt.");
        break;
      }
      case "contests/track-approve": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireProgramActive("contests", target);
        const draft = one("SELECT e.details,t.rules FROM ops_track_editorial e JOIN ops_tracks t ON t.id=e.track_id WHERE e.track_id=?",target);
        if (draft) {
          const info = editorialData(draft.details);
          requireRule(info.reviewState!=="draft","Cần gửi hạng mục duyệt trước.");
          requireProgramEditorial(info,true,draft.rules);
        }
        requireRule(run(`UPDATE ops_track_approvals SET approved_by=?,approved_at=? WHERE track_id=?
          AND approved_at IS NULL AND deadline>? AND author<>?`,viewer.id,Date.now(),target,Date.now(),viewer.id).changes,
          "Thể lệ phải còn hạn và cần người duyệt khác người soạn.");
        break;
      }
      case "contests/schedule-publication":
      case "contests/track-publish": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        requireProgramActive("contests", target);
        const draft = one(`SELECT e.details,t.rules,a.approved_at,a.deadline FROM ops_track_editorial e
          JOIN ops_tracks t ON t.id=e.track_id JOIN ops_track_approvals a USING(track_id) WHERE e.track_id=?`, target);
        requireRule(draft && (isAdministrator(viewer) || draft.approved_at !== null), "Cần duyệt thể lệ trước khi công bố.");
        requireProgramEditorial(editorialData(draft.details), true, draft.rules);
        const now = Date.now();
        const publishedAt = operation === "schedule-publication" ? localProgramDateTime(text("publishAt", 16)) : now;
        if (operation === "schedule-publication") {
          requireRule(publishedAt > now && publishedAt < Number(draft.deadline),
            "Giờ công bố phải ở tương lai và trước hạn nộp.", "publishAt");
        }
        if (draft.approved_at === null) {
          requireRule(Number(draft.deadline) > publishedAt, "Hạn nộp phải còn hiệu lực khi công bố.");
          // A direct publication clears the track without recording an independent reviewer.
          run("UPDATE ops_track_approvals SET approved_at=? WHERE track_id=?", publishedAt, target);
        }
        requireRule(run("UPDATE ops_track_editorial SET published_at=? WHERE track_id=? AND published_at IS NULL",publishedAt,target).changes,
          "Hạng mục đã công bố.");
        break;
      }
      case "contests/delete": {
        requireRule(isAdministrator(viewer));
        target = text("id", 64);
        if (one("SELECT 1 FROM ops_removed_tracks WHERE track_id=?", target)) {
          connection.exec("COMMIT");
          return "Hạng mục đã được xóa khỏi danh sách và website.";
        }
        requireRule(one("SELECT id FROM ops_tracks WHERE id=?", target), "Không tìm thấy hạng mục.");
        run("INSERT INTO ops_program_endings(track_id,ended_at) VALUES(?,?) ON CONFLICT(track_id) DO NOTHING", target, Date.now());
        run("INSERT INTO ops_removed_tracks(track_id) VALUES(?)", target);
        break;
      }
      case "contests/entry": {
        requireRule(globalOperator(viewer));
        const track = text("track",64);
        requireProgramActive("contests", track);
        requireRule(one("SELECT track_id FROM ops_track_approvals WHERE track_id=? AND approved_at IS NOT NULL AND deadline>?",track,Date.now()),
          "Hạng mục chưa được duyệt thể lệ hoặc đã hết hạn nộp.");
        const submission = text("submission",4000);
        run("INSERT INTO ops_entries(id,track_id,alias,label,submission) VALUES(?,?,?,?,?)",id,track,
          "TF-" + randomBytes(5).toString("hex").toUpperCase(),text("label"),submission);
        run("INSERT INTO ops_contest_submissions VALUES(?,?,?,?,?)",id,1,submission,Date.now(),viewer.id);
        break;
      }
      case "contests/revise": {
        requireRule(globalOperator(viewer));
        target = text("id",64);
        const current = one(`SELECT e.submission FROM ops_entries e
          JOIN ops_track_approvals t ON t.track_id=e.track_id
          WHERE e.id=? AND e.status='review' AND t.approved_at IS NOT NULL AND t.deadline>?
          AND NOT EXISTS(SELECT 1 FROM ops_removed_tracks x WHERE x.track_id=e.track_id)
          AND NOT EXISTS(SELECT 1 FROM ops_program_endings p WHERE p.track_id=e.track_id)
          AND NOT EXISTS(SELECT 1 FROM ops_assignments WHERE entry_id=e.id)`,target,Date.now());
        requireRule(current, "Chỉ bổ sung bài còn hạn và chưa phân công chấm.");
        const submission = text("submission",4000);
        if (current.submission === submission) {
          connection.exec("COMMIT");
          return "Bài nộp đã có nội dung này.";
        }
        run(`INSERT INTO ops_contest_submissions(entry_id,version,content,recorded,author)
          SELECT ?,MAX(version)+1,?,?,? FROM ops_contest_submissions WHERE entry_id=?`,target,submission,Date.now(),viewer.id,target);
        run("UPDATE ops_entries SET submission=? WHERE id=?",submission,target);
        break;
      }
      case "contests/assign": {
        requireRule(globalOperator(viewer));
        target = text("entry",64); const judge = text("judge",64);
        contestEntryForScoring(target, "review", "Bài đã khóa hoặc không tồn tại.");
        requireRule(one("SELECT id FROM ops_staff WHERE id=? AND active=1 AND role='judge'",judge), "Giám khảo không hợp lệ.");
        run("INSERT INTO ops_assignments VALUES(?,?)",target,judge);
        auditTarget = JSON.stringify({ entry: target, judge });
        break;
      }
      case "contests/unassign": {
        requireRule(globalOperator(viewer));
        target = text("entry",64);
        const judge = text("judge",64);
        contestEntryForScoring(target, "review", "Bài đã khóa hoặc không tồn tại.");
        requireRule(run(`DELETE FROM ops_assignments WHERE entry_id=? AND judge_id=?
          AND NOT EXISTS(SELECT 1 FROM ops_marks WHERE entry_id=? AND judge_id=?)`, target, judge, target, judge).changes,
          "Chỉ có thể hủy phân công chưa có điểm.");
        run("DELETE FROM ops_judge_reviews WHERE entry_id=? AND judge_id=? AND submitted IS NULL",target,judge);
        auditTarget = JSON.stringify({ entry: target, judge });
        break;
      }
      case "contests/mark-draft":
      case "contests/mark": {
        requireRule(viewer.role === "judge" && one("SELECT 1 FROM ops_staff WHERE id=? AND active=1 AND role='judge'", viewer.id));
        target = text("entry",64);
        contestEntryForScoring(target, "review", "Bài đã khóa hoặc không tồn tại.");
        requireRule(one("SELECT 1 FROM ops_assignments WHERE entry_id=? AND judge_id=?", target,viewer.id), "Bài chưa được phân công.");
        requireRule(!one("SELECT 1 FROM ops_marks WHERE entry_id=? AND judge_id=?",target,viewer.id),"Điểm đã gửi và được khóa.");
        const score=num("score",0,100);
        const final=operation==="mark";
        run("INSERT INTO ops_judge_reviews VALUES(?,?,?,?,?) ON CONFLICT(entry_id,judge_id) DO UPDATE SET score=excluded.score,feedback=excluded.feedback,submitted=excluded.submitted",
          target,viewer.id,score,text("feedback",2000,false),final?Date.now():null);
        if(final) run("INSERT INTO ops_marks VALUES(?,?,?)",target,viewer.id,score);
        break;
      }
      case "contests/approve": {
        requireRule(globalOperator(viewer));
        target = text("entry",64);
        contestEntryForScoring(target, "review", "Bài đã khóa hoặc không tồn tại.");
        const marks = one(`SELECT ROUND(AVG(m.score)) AS average,COUNT(a.judge_id) AS assigned,COUNT(m.score) AS scored
          FROM ops_assignments a LEFT JOIN ops_marks m USING(entry_id,judge_id) WHERE a.entry_id=?`,target);
        requireRule(marks?.average !== null && Number(marks?.assigned) > 0 && marks?.assigned === marks?.scored, "Cần đủ điểm từ các giám khảo đã phân công.");
        requireRule(run("UPDATE ops_entries SET result=?,status='approved' WHERE id=? AND status='review'",marks!.average,target).changes, "Bài đã khóa hoặc không tồn tại.");
        break;
      }
      case "contests/publish": {
        requireRule(globalOperator(viewer));
        target = text("entry",64);
        const finalist = form.get("finalist") === "on" ? 1 : 0;
        const entry = contestEntryForScoring(target, "approved", "Kết quả phải được duyệt trước.");
        const quota = one("SELECT quota FROM ops_tracks WHERE id=?",entry.track_id);
        const count = one("SELECT COUNT(*) AS n FROM ops_entries WHERE track_id=? AND finalist=1",entry.track_id);
        requireRule(!finalist || Number(count?.n) < Number(quota?.quota),"Hạng mục đã hết suất chung kết.");
        run("UPDATE ops_entries SET status='published',finalist=? WHERE id=?", finalist,target);
        break;
      }
      case "content/work-permissions": {
        const kind = text("kind",16), program = text("program",64);
        requireRule(canManageWorkAccess(viewer) && workPrograms(viewer).some(p => p.kind === kind && p.id === program));
        requireRule(form.get("snapshot") === workAccessSnapshot(viewer,kind,program),
          "Phân quyền đã thay đổi. Tải lại trang trước khi lưu.");
        saveWorkAccess(viewer,kind,program,form);
        target = kind + "/" + program;
        break;
      }
      case "content/work-assign":
      case "content/work-submit":
      case "content/work-return":
      case "content/work-approve": {
        const kind=text("kind",16), program=text("program",64);
        const parent=workPrograms(viewer).find(p=>p.kind===kind && p.id===program);
        requireRule(parent,"Không tìm thấy chương trình trong phạm vi được phân công.");
        const rights=workPermissions(viewer,kind,program);
        if (operation==="work-assign") {
          requireRule(rights.assign);
          requireRule(form.getAll("assignee").length === 1,"Chọn một người thực hiện.");
          const assignee=text("assignee",64), title=text("task",500);
          requireRule(workStaff(viewer,kind,program).some(r=>r.id===assignee),"Chọn nhân sự đang hoạt động.");
          run("INSERT INTO ops_program_work VALUES(?,?,?,?,?,?,'assigned','','',NULL,?)",id,kind,program,title,assignee,viewer.id,Date.now());
          notifyAccount(assignee,"Bạn có công việc mới trong "+parent.title+". Mở chương trình để xem công việc.");
        } else {
          target=text("id",64);
          const task=programTasks(viewer,kind,program).find(row=>row.id===target);
          requireRule(task);
          if(operation==="work-submit") {
            requireRule(task.assignee===viewer.id);
            requireRule(run("UPDATE ops_program_work SET result=?,status='submitted',updated=? WHERE id=? AND status IN ('assigned','returned')",
              text("result",2000),Date.now(),target).changes,"Công việc đã được gửi.");
            const reviewers=new Set(["administrator",...rows(`SELECT g.staff FROM ops_work_access g
              JOIN ops_staff a ON a.id=g.staff WHERE g.kind=? AND g.program=? AND g.permission='approve'
              AND a.active=1 AND ${sameTaskScope}`,kind,program,viewer.scope).map(r=>String(r.staff))]);
            for(const recipient of reviewers) if(recipient!==viewer.id && (recipient==="administrator" || !outsideUnit({id:recipient,role:"administrator"},kind,program))) notifyAccount(recipient,"Có công việc chờ duyệt trong "+parent.title+".");
          } else {
            requireRule(rights.approve && task.assignee!==viewer.id,"Bạn không có quyền duyệt hoặc đang duyệt công việc của chính mình.");
            const back=operation==="work-return";
            requireRule(run("UPDATE ops_program_work SET status=?,feedback=?,reviewer=?,updated=? WHERE id=? AND status='submitted' AND updated=?",
              back?"returned":"approved",back?text("feedback",1000):"",viewer.id,Date.now(),target,Number(text("updated",18))).changes,"Kết quả đã thay đổi. Vui lòng tải lại.");
            if (!outsideUnit({id:String(task.assignee),role:"administrator"},kind,program)) notifyAccount(String(task.assignee),"Công việc trong "+parent.title+(back?" cần chỉnh sửa.":" đã được duyệt."));
          }
        }
        break;
      }
      case "content/site-settings": {
        requireRule(isSuperAdmin(viewer));
        const {revision}=siteSettings();
        requireRule(num("baseRevision",0,99999999)===revision,"Cấu hình vừa được cập nhật. Hãy tải lại trang.");
        const restore=text("restore",10,false);
        const snapshot=restore ? one("SELECT settings FROM ops_site_settings WHERE revision=?",num("restore",1,revision)) : undefined;
        requireRule(!restore || snapshot,"Không tìm thấy phiên bản cần khôi phục.");
        const options:SiteOptions=snapshot ? JSON.parse(String(snapshot.settings)) : {
          labels:navigation.map((_,i)=>text("menu"+i,24)),intro:text("intro",280),contact:text("contact",254,false),
          banner:text("banner",64,false),alt:text("alt",160,false),cta:text("cta",48),destination:text("destination",64),
          start:text("start",10,false),end:text("end",10,false),video:text("video",11,false),streamTitle:text("streamTitle",120,false)
        };
        requireRule(!options.contact || isValidEmail(options.contact),"Email liên hệ không hợp lệ.");
        requireRule([...publicPaths,"/ngay-hoi#lich"].includes(options.destination),"Liên kết không hợp lệ.");
        requireRule(!options.banner || (options.alt && libraryFileInfo(options.banner)?.mime.startsWith("image/")),"Chọn ảnh và nhập mô tả ảnh.");
        requireRule(!options.video || (/^[a-zA-Z0-9_-]{11}$/.test(options.video) && options.streamTitle),"Nhập mã video YouTube gồm 11 ký tự và tiêu đề.");
        requireRule(!(options.banner || options.video) || form.has("rights"),"Cần xác nhận quyền sử dụng hình ảnh.");
        requireRule([options.start,options.end].every(day=>!day || validProgramDay(day)) &&
          (!options.start || !options.end || options.start<=options.end),"Kiểm tra thời gian hiển thị.");
        target=String(revision+1);
        run("INSERT INTO ops_site_settings VALUES(?,?,?,?)",revision+1,JSON.stringify(options),viewer.id,Date.now());
        break;
      }
      case "content/category-add":
      case "content/category-edit": {
        requireRule(hasAdminAccess(viewer));
        const name = text("categoryName",80).normalize("NFC").replace(/\s+/g," ");
        const key = categoryKey(name);
        requireRule(!retiredKeys.includes(key), "Trang này không còn sử dụng danh mục tin tức.");
        if (operation === "category-add") run("INSERT INTO ops_article_categories VALUES(?,?,?)",id,name,key);
        else {
          target = text("id",64);
          requireCustomCategory(target);
          requireRule(run("UPDATE ops_article_categories SET name=?,name_key=? WHERE id=?",name,key,target).changes,
            "Chuyên mục không còn tồn tại.");
        }
        break;
      }
      case "content/category-delete":
      case "content/category-delete-many": {
        requireRule(hasAdminAccess(viewer));
        const bulk = operation === "category-delete-many";
        const ids = bulk ? selectedContentIds() : [text("id",64)];
        for (const id of ids) {
          requireCustomCategory(id);
          requireRule(run("DELETE FROM ops_article_categories WHERE id=?", id).changes,"Có danh mục không còn tồn tại. Hãy tải lại danh sách.");
          if (bulk) audit(viewer, "content.category-delete", id);
        }
        target = bulk ? String(ids.length) : ids[0];
        break;
      }
      case "content/media-upload": {
        for (const [index, file] of uploads.entries()) {
          const key = index ? randomUUID() : id;
          run("INSERT INTO ops_media_library(id,name,author,created_at,content) VALUES(?,?,?,?,?)", key, file.name, viewer.id, Date.now(), file.bytes);
          run("INSERT INTO ops_media_details(media_id,mime,format,resource) VALUES(?,?,?,?)", key, file.mime, file.format, Number(form.has("resource")));
          if (index) audit(viewer, "content.media-upload", key);
        }
        break;
      }
      case "content/media-edit": {
        target = text("id", 64);
        const row = one("SELECT author FROM ops_media_library WHERE id=?", target);
        requireRule(row && (hasAdminAccess(viewer) || row.author === viewer.id));
        const name = text("name");
        requireRule(!/[\\/\x00-\x1f\x7f]/.test(name), "Tên tệp không hợp lệ.");
        run("UPDATE ops_media_library SET name=? WHERE id=?", name, target);
        run(`INSERT INTO ops_media_details(media_id,mime,format,resource) VALUES(?,'image/webp','WEBP',?)
          ON CONFLICT(media_id) DO UPDATE SET resource=excluded.resource`, target, Number(form.has("resource")));
        break;
      }
      case "content/media-delete":
      case "content/media-delete-many": {
        requireRule(hasAdminAccess(viewer));
        const ids = operation === "media-delete" ? [text("id", 64)] : selectedContentIds();
        for (const key of ids) {
          requireRule(run("DELETE FROM ops_media_library WHERE id=?", key).changes, "Tệp không còn tồn tại. Hãy tải lại danh sách.");
          if (key !== ids[0]) audit(viewer, "content.media-delete", key);
        }
        target = ids[0];
        break;
      }
      case "content/draft": {
        const body = articleBody();
        const intent = text("articleIntent", 12, false);
        requireRule(!intent || ["draft", "review", "published"].includes(intent), "Trạng thái bài viết không hợp lệ.");
        requireRule(intent !== "published" || hasAdminAccess(viewer), "Bạn chưa có quyền xuất bản trực tiếp.");
        run("INSERT INTO ops_content(id,title,body,author,status,published_at) VALUES(?,?,?,?,?,?)",
          id, text("title"), body, viewer.id, intent || "draft", intent === "published" ? Date.now() : null);
        saveArticleExtras(id, body);
        if (intent === "review") {
          audit(viewer, "content.review", id);
        }
        if (intent === "published") audit(viewer, "content.publish", id);
        break;
      }
      case "content/edit": {
        target = text("id",64);
        const current = one("SELECT status,author,published_at FROM ops_content WHERE id=?", target);
        requireRule(current && (isAdministrator(viewer) || (
          current.status === "draft" && current.author === viewer.id)),
          "Bạn không có quyền sửa bài viết này hoặc bài viết đã bị xóa.");
        requireRule(current.published_at === null && current.status !== "published" && current.status !== "archived",
          "Bài viết đã công khai không thể chỉnh sửa. Hãy xóa bài viết và tạo bài viết mới.");
        const body = articleBody();
        run("UPDATE ops_content SET title=?,body=? WHERE id=?", text("title"), body, target);
        saveArticleExtras(target, body);
        if (form.get("articleIntent")==="review") {
          requireRule(current.author===viewer.id && current.status==="draft");
          run("UPDATE ops_content SET status='review' WHERE id=?",target);
          audit(viewer,"content.review",target);
        }
        break;
      }
      case "content/edit-publication": {
        requireRule(isAdministrator(viewer));
        target = text("id",64);
        requireRule(one("SELECT id FROM ops_content WHERE id=? AND published_at IS NOT NULL",target),
          "Bài viết từng được xuất bản mới có thể cập nhật thông tin công khai.");
        saveArticlePublication(target);
        break;
      }
      case "content/delete":
      case "content/delete-many": {
        requireRule(isAdministrator(viewer));
        const bulk = operation === "delete-many";
        const ids = bulk ? selectedContentIds() : [text("id",64)];
        for (const id of ids) {
          run("DELETE FROM ops_content_reviewers WHERE content_id=?", id);
          requireRule(run("DELETE FROM ops_content WHERE id=?", id).changes, "Có bài viết không còn tồn tại. Hãy tải lại danh sách.");
          if (bulk) audit(viewer, "content.delete", id);
        }
        target = bulk ? String(ids.length) : ids[0];
        break;
      }
      case "content/review": {
        target = text("id",64);
        requireRule(run("UPDATE ops_content SET status='review' WHERE id=? AND status='draft' AND author=?",target,viewer.id).changes,"Chỉ người soạn được gửi duyệt.");
        break;
      }
      case "content/approve":
        target = text("id",64);
        requireRule(permitted(viewer,"moderate"));
        requireRule(run("UPDATE ops_content SET status='published',published_at=? WHERE id=? AND status='review'",
          Date.now(),target).changes,"Bài viết không còn chờ duyệt.");
        notifyAuthor(target,"Bài viết đã được duyệt và xuất bản");
        audit(viewer,"content.publish",target);
        break;
      case "content/return":
        target = text("id",64);
        requireRule(permitted(viewer,"moderate"));
        requireRule(run("UPDATE ops_content SET status='draft' WHERE id=? AND status='review'",target).changes,"Bài viết không còn chờ duyệt.");
        notifyAuthor(target,"Bài viết cần chỉnh sửa. Lý do: "+text("reason",500));
        run("DELETE FROM ops_content_reviewers WHERE content_id=?", target);
        break;
      case "content/publish":
        target = text("id",64);
        requireRule(permitted(viewer,"moderate"));
        requireRule(run(`UPDATE ops_content SET status='published',published_at=? WHERE id=?
          AND (status='approved' OR (?=1 AND author=? AND status IN ('draft','review')))`,
          Date.now(), target, Number(hasAdminAccess(viewer)), viewer.id).changes,
        "Bài viết phải được duyệt hoặc đang chờ công bố.");
        break;
      case "content/restore":
        target=text("id",64);
        requireRule(hasAdminAccess(viewer));
        requireRule(run("UPDATE ops_content SET status='published' WHERE id=? AND status='archived' AND published_at IS NOT NULL",target).changes,
          "Chỉ có thể khôi phục bài viết đã xuất bản và lưu trữ.");
        break;
      case "content/archive":
        target = text("id",64);
        requireRule(permitted(viewer,"moderate"));
        requireRule(run("UPDATE ops_content SET status='archived' WHERE id=? AND status='published'",target).changes,"Bài viết chưa được xuất bản.");
        break;
      case "staff/add": {
        requireRule(hasAdminAccess(viewer));
        requireRule(passwordHash,"Hãy đặt mật khẩu cho tài khoản.","password");
        const username = text("username",64); const role = text("role",24); const scope = text("scope",64,false);
        validateStaffUsername(username);
        requireRule(isSuperAdmin(viewer) && activeRole(role), "Vai trò không hợp lệ.");
        requireRule(!scope);
        const isSuper = role === "super";
        const secret = normalizeTotpSecret(text("totpSecret", 136, false));
        requireRule(secret, "Nhập khóa TOTP Base32 hợp lệ.", "totpSecret");
        requireRule(sms && run(`DELETE FROM ops_staff_sms WHERE actor=? AND phone=? AND sid=? AND session_hash=? AND sent_at>?`,
          viewer.id, sms.phone, sms.sid, sms.sessionHash, Date.now()-600000).changes,
          "Hãy xác minh số điện thoại bằng mã SMS.", "otp");
        run("INSERT INTO ops_staff(id,username,label,password_hash,role,scope,active) VALUES(?,?,?,?,?,?,?)",
          id, username, text("label"), passwordHash, role, scope || null, isSuper ? 0 : 1);
        requireRule(!one("SELECT 1 FROM ops_staff_phones WHERE phone=? UNION ALL SELECT 1 FROM ops_owner_phone WHERE phone=?",sms.phone,sms.phone),
          "Số điện thoại đã liên kết với tài khoản khác.");
        run("INSERT INTO ops_staff_phones VALUES(?,?,?)", id, sms.phone, Date.now());
        saveStaffUnit(viewer,id,role,form);
        if (secret) run("INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES(?,?)", id, secret);
        break;
      }
      case "staff/edit":
      case "staff/delete": {
        requireRule(isAdministrator(viewer));
        target = text("id",64);
        const editing = operation === "edit";
        if (target === "bootstrap") {
          const account = configuredAdmin("super");
          requireRule(account, "Tài khoản không còn tồn tại.");
          if (editing) {
            run(`INSERT INTO ops_bootstrap_admin_overrides(username,label) VALUES(?,?)
              ON CONFLICT(username) DO UPDATE SET label=excluded.label`, account.username, text("label"));
          } else {
            run(`INSERT INTO ops_bootstrap_admin_overrides(username,deleted) VALUES(?,1)
              ON CONFLICT(username) DO UPDATE SET label=NULL,deleted=1`, account.username);
            revokeAdminSessions("super");
          }
          break;
        }
        const staff = one("SELECT username,role,scope FROM ops_staff WHERE id=?", target);
        requireRule(staff, "Tài khoản không còn tồn tại hoặc không thể quản lý.");
        if (editing) {
          requireRule(!form.has("originalScope") || form.get("originalScope") === (staff.scope ?? ""),
            "Phạm vi đã thay đổi. Tải lại trang trước khi lưu.");
          const replacement = text("totpSecret",136,false);
          if (replacement) {
            const secret=normalizeTotpSecret(replacement);
            requireRule(secret,"Khóa TOTP không hợp lệ.","totpSecret");
            run(`INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES(?,?)
              ON CONFLICT(staff_id) DO UPDATE SET totp_secret=excluded.totp_secret`,target,secret);
            run("DELETE FROM ops_recovery WHERE staff_id=?",target);
            run("DELETE FROM ops_staff_sessions WHERE staff_id=?",target);
          }
          const username = text("username", 64);
          const role = text("role", 24, false) || String(staff.role);
          const scope = staff.role===role ? String(staff.scope ?? "") : "";
          requireRule(activeRole(role) && (target!==viewer.id || role===staff.role),
            "Không thể đổi vai trò của chính mình hoặc chọn vai trò đã ngừng sử dụng.", "role");
          if (staff.role!==role) {
            resetScopeAccess(target);
            if (role==="super") requireRule(run("UPDATE ops_super_admins SET approved_at=?,approved_by=? WHERE staff_id=?",Date.now(),viewer.id,target).changes);
          }
          validateStaffUsername(username, target);

          run("UPDATE ops_staff SET username=?,label=?,role=?,scope=?,password_hash=COALESCE(?,password_hash) WHERE id=?",
            username, text("label"), role, scope || null, passwordHash ?? null, target);
          saveStaffUnit(viewer,target,role,form);
          if (passwordHash) run("DELETE FROM ops_recovery WHERE staff_id=?",target);
          if (passwordHash || staff.username !== username || staff.role !== role || staff.scope !== (scope || null)) {
            run("DELETE FROM ops_staff_sessions WHERE staff_id=?", target);
          }
        } else {
          run(`DELETE FROM ops_assignments WHERE judge_id=? AND NOT EXISTS (
            SELECT 1 FROM ops_marks WHERE ops_marks.entry_id=ops_assignments.entry_id AND ops_marks.judge_id=ops_assignments.judge_id)`, target);
          run("DELETE FROM ops_experience_mentors WHERE mentor=?", target);
          run("DELETE FROM ops_content_reviewers WHERE reviewer_id=?", target);
          run("DELETE FROM ops_staff_sessions WHERE staff_id=?", target);
          run("DELETE FROM ops_super_admins WHERE staff_id=?", target);
          run("DELETE FROM ops_totp WHERE account=?", target);
          run("DELETE FROM ops_contacts WHERE account=?",target);
          run("DELETE FROM ops_work_access WHERE staff=?",target);
          run("DELETE FROM ops_notifications WHERE recipient=?",target);
          run("DELETE FROM ops_staff WHERE id=?", target);
        }
        break;
      }
      case "staff/approve": {
        requireRule(isAdministrator(viewer));
        target = text("id",64);
        requireRule(run(`UPDATE ops_super_admins SET approved_at=?,approved_by=? WHERE staff_id=? AND approved_at IS NULL
          AND EXISTS (SELECT 1 FROM ops_staff WHERE id=staff_id AND role='super' AND active=0)`, Date.now(), viewer.id, target).changes,
          "Tài khoản Super Admin không còn chờ duyệt.");
        run("UPDATE ops_staff SET active=1 WHERE id=?", target);
        break;
      }
      case "staff/disable":
      case "staff/enable": {
        target = text("id",64);
        const enable = operation === "enable";
        if (target === "bootstrap") {
          const account = configuredAdmin("super");
          requireRule(isAdministrator(viewer) && account && account.active !== enable,
            "Tài khoản không tồn tại hoặc đã ở trạng thái yêu cầu.");
          if (enable) run("DELETE FROM ops_locked_bootstrap_admins WHERE username=?", account.username);
          else {
            run("INSERT INTO ops_locked_bootstrap_admins(username) VALUES(?)", account.username);
            revokeAdminSessions("super");
          }
          break;
        }
        const staff = one("SELECT role FROM ops_staff WHERE id=?", target);
        requireRule(staff && (!enable || activeRole(staff.role)) && target!==viewer.id);
        if (enable) requireRule(isAdministrator(viewer) && (staff.role !== "super" ||
          one("SELECT 1 FROM ops_super_admins WHERE staff_id=? AND approved_at IS NOT NULL", target)), "Super Admin cần được duyệt trước khi mở khóa.");
        requireRule(run("UPDATE ops_staff SET active=? WHERE id=? AND active=?", enable ? 1 : 0, target, enable ? 0 : 1).changes,
          "Tài khoản không tồn tại hoặc đã ở trạng thái yêu cầu.");
        if (!enable) run("DELETE FROM ops_staff_sessions WHERE staff_id=?", target);
        break;
      }
      case "participants/edit": {
        target = text("id", 254).toLowerCase();
        const current = one(`SELECT last_name,first_name,birth_date,phone,student_id FROM registrations
          WHERE email=? AND delivery_mode=? AND verified_at IS NOT NULL AND deleted_at IS NULL`, target, mode);
        requireRule(current, "Không tìm thấy tài khoản đã xác nhận email.");
        form.set("email", target);
        const { data, errors } = readRegistration(form);
        const original = {
          lastName: String(current.last_name), firstName: String(current.first_name), birthDate: String(current.birth_date),
          phone: String(current.phone), studentId: String(current.student_id),
        };
        const changed = (name: keyof typeof original) => form.get(name) !== (name === "phone" ? original.phone.replace(/^\+84/, "") : original[name]);
        for (const name of ["lastName", "firstName", "birthDate", "phone", "studentId"] as const) {
          requireRule(!changed(name) || !errors[name], errors[name]);
          if (!changed(name)) data[name] = original[name];
        }
        if (changed("lastName") || changed("firstName")) {
          requireRule(`${data.lastName} ${data.firstName}`.length <= 100, "Họ và tên chỉ được dài tối đa 100 ký tự.");
        }
        run(`UPDATE registrations SET last_name=?,first_name=?,birth_date=?,phone=?,student_id=?
          WHERE email=? AND delivery_mode=? AND verified_at IS NOT NULL AND deleted_at IS NULL`,
          data.lastName, data.firstName, data.birthDate, data.phone, data.studentId, target, mode);
        break;
      }
      case "participants/delete": {
        requireRule(isAdministrator(viewer), "Chỉ Admin hoặc Super Admin được xóa tài khoản người tham gia.");
        const email = text("id", 254).toLowerCase();
        requireRule(one(`SELECT 1 FROM registrations
          WHERE email=? AND delivery_mode=? AND verified_at IS NOT NULL AND deleted_at IS NULL`, email, mode),
          "Không tìm thấy tài khoản đã xác nhận email.");

        // Remove records from older schemas whose foreign keys do not cascade.
        run(`DELETE FROM ops_career_paper_answers WHERE history_id IN (
          SELECT h.id FROM ops_progress_history h JOIN ops_roster r ON r.id=h.member_id WHERE r.email=?
        )`, email);
        run("DELETE FROM ops_progress_history WHERE member_id IN (SELECT id FROM ops_roster WHERE email=?)", email);
        run("DELETE FROM ops_progress WHERE member_id IN (SELECT id FROM ops_roster WHERE email=?)", email);
        run("DELETE FROM ops_profiles WHERE member_id IN (SELECT id FROM ops_roster WHERE email=?)", email);
        run("DELETE FROM ops_roster WHERE email=?", email);
        run("DELETE FROM ops_school_members WHERE email=?", email);
        clearParticipantAccountAccess(connection, email, mode);
        run("DELETE FROM registrations WHERE email=?", email);
        target = "—";
        run("UPDATE ops_audit SET target=? WHERE target=? AND action LIKE 'participants.%'", target, email);
        break;
      }
      case "participants/lock":
      case "participants/unlock": {
        target = text("id", 254).toLowerCase();
        const unlock = operation === "unlock";
        requireRule(run(`UPDATE registrations SET locked_at=? WHERE email=? AND delivery_mode=?
          AND verified_at IS NOT NULL AND deleted_at IS NULL AND (CASE WHEN locked_at IS NULL THEN 1 ELSE 0 END)=?`,
          unlock ? null : Date.now(), target, mode, unlock ? 0 : 1).changes,
          "Trạng thái tài khoản đã thay đổi hoặc tài khoản không tồn tại.");
        if (!unlock) {
          run(`UPDATE registrations SET verification_hash=NULL, verification_expires_at=NULL, pending_password_hash=NULL
            WHERE email=? AND delivery_mode=?`, target, mode);
          run("DELETE FROM participant_sessions WHERE email=? AND delivery_mode=?", target, mode);
          run("DELETE FROM participant_password_resets WHERE email=? AND delivery_mode=?", target, mode);
        }
        break;
      }
      default: throw new RuleError("Thao tác không hợp lệ.");
    }
    if(module==="staff" && operation!=="policy"){
      const next=staffState(target);
      if(previousStaff || next) {
        run("INSERT INTO ops_staff_changes VALUES(?,?,?,?,?,?)",randomUUID(),target,viewer.id,Date.now(),
          previousStaff?JSON.stringify(previousStaff):null,next?JSON.stringify(next):null);
        if(previousStaff && (previousStaff.role!==next?.role || previousStaff.scope!==next?.scope || previousStaff.active!==next?.active)){
          if(next && (previousStaff.role!==next.role || previousStaff.scope!==next.scope)) resetScopeAccess(target);
          else run("DELETE FROM ops_staff_sessions WHERE staff_id=?",target);
        }
      }
    }
    const creating = (module==="events" && operation==="save") || (module==="contests" && operation==="track") || (module==="tests" && operation==="bank");
    const requestedUnit = text("programUnit",64,false);
    const unit = requestedUnit || (creating && target===id && !isSuperAdmin(viewer) ? String(programUnits(viewer)[0]?.id ?? "") : "");
    if (unit) {
      requireRule(creating && target===id && programUnits(viewer).some(u=>u.id===unit),"Đơn vị quản lý không hợp lệ.");
      run("INSERT INTO ops_program_units VALUES(?,?,?)",module,id,unit);
    }
    if (form.has("work-access-form")) {
      requireRule(creating && module!=="tests" && target===id && canManageWorkAccess(viewer));
      saveWorkAccess(viewer,module,target,form);
    }
    if ((image && !articleSave) || replacedContestCover) pruneUnusedProgramImages();
    audit(viewer, `${module}.${operation}`, auditTarget ?? target);
    connection.exec("COMMIT");
    if (operation.startsWith("work-")) return "Đã cập nhật công việc chương trình.";
    if (enrolmentMessage) return enrolmentMessage;
    if (module === "content" && operation === "category-delete-many") return `Đã xóa ${target} danh mục.`;
    if (module === "content" && operation === "media-upload") return `Đã tải lên ${uploads.length} tệp.`;
    if (module === "content" && operation === "media-edit") return "Đã lưu thay đổi.";
    if (module === "content" && operation.startsWith("media-delete")) return "Đã xóa tệp khỏi Medias.";
    if (module === "content" && operation === "delete-many") return `Đã xóa ${target} bài viết.`;
    if (module === "participants" && operation === "delete") return "Đã xóa tài khoản người tham gia.";
    if (module === "attendance" && operation === "program-clear") return "Đã xóa bản ghi điểm danh.";
    if (module === "tests" && operation === "bank-publish") return "Đã công bố bài đánh giá.";
    if (module === "tests" && operation === "bank-unpublish") return "Đã gỡ bài đánh giá khỏi website.";
    if (module === "tests" && operation === "bank-delete") return "Đã xóa bài đánh giá.";
    if (module === "tests" && operation === "progress") return "Đã lưu tiến độ tại điểm.";
    if (module === "schools" && operation === "delete") return "Đã xóa đoàn.";
    if (module === "schools" && operation === "school-delete") return "Đã xóa trường hoặc đơn vị.";
    if (operation === "end") return "Đã kết thúc chương trình.";
    if (operation === "track-submit") return "Đã gửi duyệt hạng mục.";
    if (module === "events" && operation === "submit") return "Đã gửi phiên bản ngày hội để duyệt.";
    if (module === "events" && operation === "approve") return "Đã duyệt phiên bản ngày hội.";
    if (module === "events" && operation === "delete") return "Đã xóa ngày hội khỏi danh sách và website.";
    if (module === "contests" && operation === "delete") return "Đã xóa hạng mục khỏi danh sách và website.";
    if (operation === "track-publish" || (module === "events" && operation === "publish")) return "Đã công bố chương trình.";
    if (operation === "schedule-publication") return "Đã hẹn giờ công bố chương trình.";
    if (operation === "cancel-publication") return "Đã hủy lịch công bố.";
    if (operation === "track" || operation === "track-edit" || (module === "events" && operation === "save")) return "Đã lưu bản nháp.";
    return "Đã lưu thay đổi.";
  } catch (error) {
    connection.exec("ROLLBACK");
    if(error instanceof RuleError && /^[a-z-]+$/.test(operation)) audit(viewer,"operation.rejected",module+"."+operation);
    throw error;
  }
}

export function operationError(error: unknown) {
  if (error instanceof RuleError) return { message: error.message, field: error.field };
  if (error instanceof Error && /UNIQUE constraint/.test(error.message)) return { message: "Bản ghi đã tồn tại." };
  return { message: "Chưa lưu được thay đổi. Hãy kiểm tra thông tin và thử lại." };
}

async function importRows(file: File, layouts: WorkbookLayout[], limit: number, field: string) {
  try { return await readAdminWorkbook(file, layouts, limit); }
  catch (error) { throw new RuleError(error instanceof Error ? error.message : "Không đọc được tệp XLSX.", field); }
}

const enrolmentIdPattern = /^[A-Z0-9][A-Z0-9._/-]{0,31}$/;

export async function readEnrolmentWorkbook(file: File) {
  const rows = await importRows(file, [
    { columns: enrolmentImportColumns, headerLine: 5 },
    { columns: enrolmentImportColumns, headerLine: 1 },
    { columns: legacyEnrolmentColumns, headerLine: 1 },
  ], 1500, "studentsFile");
  const seen = new Set<string>();
  return rows.map(({ cells, columns, line }, index) => {
    const legacy = columns === legacyEnrolmentColumns;
    const code = cells[legacy ? 2 : 3];
    const value = typeof code === "string" ? code.trim().toUpperCase()
      : typeof code === "number" && Number.isSafeInteger(code) ? String(code) : "";
    const email = legacy ? "" : String(cells[5] ?? "").trim().toLowerCase();
    const identity = legacy ? value : email;
    const issue = cells.slice(columns.length).some(cell=>cell!=null) ? "thừa cột"
      : !(legacy ? enrolmentIdPattern.test(value) : isValidEmail(email)) ? (legacy ? "mã học sinh không hợp lệ" : "email không hợp lệ")
      : seen.has(identity) ? "trùng trong tệp" : "";
    if (legacy) requireRule(!issue, `Dòng ${line}: ${issue}.`, "studentsFile");
    if (!issue) seen.add(identity);
    const text = (cell: unknown) => {
      if (cell == null) return "";
      if (cell instanceof Date && Number.isFinite(cell.getTime())) {
        return `${String(cell.getDate()).padStart(2, "0")}/${String(cell.getMonth() + 1).padStart(2, "0")}/${cell.getFullYear()}`;
      }
      return String(cell).trim();
    };
    return {
      line, issue, legacy,
      number: text(cells[0]) || String(index + 1),
      name: text(cells[1]),
      studentId: legacy ? value : text(code),
      birthDate: text(cells[legacy ? 3 : 2]),
      phone: legacy ? "" : text(cells[4]),
      email,
      note: text(cells[legacy ? 4 : 6]),
    };
  });
}

function validatedAssessmentQuestion(cells: unknown[], location: string, field: string) {
  const manual = field === "manualQuestions";
  const values = (manual ? cells : cells.slice(0, assessmentImportColumns.length)).map(cell =>
    typeof cell === "string" || typeof cell === "number" ? String(cell).trim() : "");
  const prompt = values[0];
  const options = values.slice(1, -1);
  const answer = values.at(-1)?.toUpperCase() ?? "";
  requireRule(options.length >= assessmentChoices.length && options.length <= assessmentLetters.length &&
    [prompt, ...options].every(value => value && value.length <= 500 && !value.includes("\0")) &&
    assessmentLetters.slice(0, options.length).some(letter => letter === answer) &&
    (manual || cells.slice(assessmentImportColumns.length).every(cell => cell == null)),
  manual ? `${location}: nhập đủ nội dung các đáp án và chọn một đáp án đúng.` :
    `${location}: điền câu hỏi, đủ bốn lựa chọn và đáp án đúng A, B, C hoặc D.`, field);
  return { prompt, options, answer };
}

async function readAssessmentFile(file: FormDataEntryValue | null) {
  if (file === null || (file instanceof File && !file.name)) return;
  requireRule(file instanceof File && file.size > 0 && file.size <= 4 * 1024 * 1024,
    "Chọn tệp DOCX hoặc PDF hợp lệ, tối đa 4 MB.", "assessmentFile");
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  if (extension === "xlsx") {
    const rows = await importRows(file, [{ columns: assessmentImportColumns, headerLine: 1 }], 20, "assessmentFile");
    return { mcq: rows.map(({ cells, line }) => validatedAssessmentQuestion(cells, `Dòng ${line}`, "assessmentFile")) };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (extension === "docx") {
    const parsed = readAssessmentDocx(bytes);
    if (!parsed.questions) throw new RuleError(parsed.error, "assessmentFile");
    return { mcq: parsed.questions, structured: true };
  }
  if (extension === "pdf") {
    requireRule(bytes.subarray(0, 5).toString("ascii") === "%PDF-" && bytes.subarray(-1024).includes("%%EOF"),
      "Tệp PDF không hợp lệ.", "assessmentFile");
    const content = await assessmentPdfText(bytes);
    if (/Đáp án(?: đúng)?\s*:/iu.test(content)) {
      const parsed = parseAssessmentText(content, 150);
      requireRule(parsed.questions?.every(question => question.answer),
        "PDF có đáp án nhưng chưa đúng mẫu. Mỗi câu cần đủ A–D và dòng Đáp án: A, B, C hoặc D.", "assessmentFile");
      return { mcq: parsed.questions, structured: true };
    }
    return { document: bytes };
  }
  requireRule(extension === "txt" && file.size <= 72_000, "Chọn tệp DOCX hoặc PDF hợp lệ.", "assessmentFile");
  let questions: string;
  try {
    questions = new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim();
  } catch {
    throw new RuleError("Lưu tệp TXT với mã hóa UTF-8 rồi thử lại.", "assessmentFile");
  }
  requireRule(questions.length > 0 && questions.length <= 18_000 && !questions.includes("\0"),
    "Tệp TXT cần có nội dung và tối đa 18.000 ký tự.", "assessmentFile");
  return { questions };
}

const publishedAssessmentFilter = `status='approved' AND published_at IS NOT NULL
  AND (opens_at IS NULL OR opens_at<=?) AND (closes_at IS NULL OR closes_at>?)`;

export function publishedAssessments() {
  const now = Date.now();
  return rows(`SELECT id, title, track FROM ops_banks WHERE ${publishedAssessmentFilter} ORDER BY published_at DESC, id`, now, now) as
    { id: string; title: string; track: "digital" | "career" }[];
}

export function publishedAssessment(id: string) {
  const now = Date.now();
  return one(`SELECT title, track, questions, settings, CASE WHEN document IS NULL THEN 0 ELSE 1 END AS has_document
    FROM ops_banks WHERE id=? AND ${publishedAssessmentFilter}`, id, now, now);
}

export function assessmentDocumentResponse(id: string, includeUnpublished = false) {
  const filter = includeUnpublished ? "" : ` AND ${publishedAssessmentFilter}`;
  const now = Date.now();
  const document = storage().prepare(`SELECT document FROM ops_banks WHERE id=?${filter}`).get(id, ...includeUnpublished ? [] : [now, now])?.document;
  if (!(document instanceof Uint8Array)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(document), { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="bai-danh-gia.pdf"',
    "Cache-Control": "private, no-store",
  } });
}

export function canExportSupport(viewer: Viewer) {
  return can(viewer,"reports") && (globalOperator(viewer) || viewer.role === "coordinator" || viewer.role === "school");
}

export function rosterFor(viewer: Viewer, supportOnly = false, siteId?: string) {
  if (!can(viewer,"attendance") || viewer.role === "checkin" || (supportOnly && !canExportSupport(viewer))) return [];
  const site = siteScope(viewer); const school = schoolScope(viewer);
  const access = groupAccess(viewer);
  return rows(`SELECT r.id,r.code,r.checked_at,s.label AS site,s.day,h.label AS school,g.id AS group_id,
    d.status AS digital,c.status AS career, a.student_id, p.member_id AS profile,
    CASE WHEN ?=1 OR p.released IS NOT NULL THEN p.summary END AS summary,p.released,p.author,
    CASE WHEN ?=1 OR p.released IS NOT NULL THEN d.score END AS digital_score
    FROM ops_roster r JOIN ops_groups g ON r.group_id=g.id JOIN ops_sites s ON r.site_id=s.id
    JOIN ops_schools h ON g.school_id=h.id JOIN registrations a ON a.email=r.email
    LEFT JOIN ops_progress d ON d.member_id=r.id AND d.track='digital'
    LEFT JOIN ops_progress c ON c.member_id=r.id AND c.track='career'
    LEFT JOIN ops_profiles p ON p.member_id=r.id
      AND (?=1 OR p.author<>'administrator' OR EXISTS(SELECT 1 FROM ops_profile_editors x WHERE x.member_id=p.member_id AND x.editor_id=?))
    WHERE ${scopeFilter("s.id")} AND ${scopeFilter("h.id", "school")} AND ${access.sql}
      AND (CAST(? AS TEXT) IS NULL OR s.id=?)
      AND a.deleted_at IS NULL AND a.locked_at IS NULL
      AND (?=0 OR (r.checked_at IS NOT NULL AND (d.status IS NULL OR d.status<>'done' OR c.status IS NULL OR c.status<>'done')))
    ORDER BY r.rowid DESC`,Number(viewer.role!=="school"),Number(viewer.role!=="school"),Number(isAdministrator(viewer)),viewer.id,site,school,...access.values,siteId ?? null,siteId ?? null,supportOnly ? 1 : 0);
}

export function reportFor(viewer: Viewer) {
  if(!can(viewer,"reports")) return [];
  const site = siteScope(viewer); const school = schoolScope(viewer);
  const access = groupAccess(viewer);
  return rows(`SELECT s.id AS site_id,s.label AS site,s.day,h.label AS school,COUNT(r.id) AS registered,
    COUNT(r.checked_at) AS checked,
    SUM(CASE WHEN r.checked_at IS NOT NULL AND d.status='done' THEN 1 ELSE 0 END) AS digital,
    SUM(CASE WHEN r.checked_at IS NOT NULL AND c.status='done' THEN 1 ELSE 0 END) AS career,
    SUM(CASE WHEN d.status='done' AND d.source='paper' THEN 1 ELSE 0 END) AS digital_paper,
    SUM(CASE WHEN c.status='done' AND c.source='paper' THEN 1 ELSE 0 END) AS career_paper,
    SUM(CASE WHEN r.checked_at IS NOT NULL AND d.status='done' AND c.status='done' THEN 1 ELSE 0 END) AS complete,
    COUNT(p.member_id) - COUNT(p.released) AS profile_drafts,
    COUNT(p.released) AS released,
    SUM(CASE WHEN d.status='done' AND d.source='paper' THEN 1 ELSE 0 END) +
      SUM(CASE WHEN c.status='done' AND c.source='paper' THEN 1 ELSE 0 END) AS paper
    FROM ops_groups g JOIN ops_sites s ON g.site_id=s.id JOIN ops_schools h ON g.school_id=h.id
    LEFT JOIN ops_roster r ON r.group_id=g.id
    LEFT JOIN ops_progress d ON d.member_id=r.id AND d.track='digital'
    LEFT JOIN ops_progress c ON c.member_id=r.id AND c.track='career'
    LEFT JOIN ops_profiles p ON p.member_id=r.id
    WHERE ${scopeFilter("s.id")} AND ${scopeFilter("h.id", "school")} AND ${access.sql} AND NOT EXISTS (SELECT 1 FROM ops_removed_sites x WHERE x.site_id=s.id)
    GROUP BY g.id,s.id,s.label,s.day,h.label ORDER BY s.day DESC,h.label`, site,school,...access.values);
}

export function publishedSites(id?: string) {
  return rows(`SELECT v.site_id AS id,v.label,v.venue,v.day,v.capacity,e.details,p.ended_at,
    (SELECT COUNT(*) FROM ops_program_registrations r WHERE r.site_id=v.site_id) AS registration_count
    FROM ops_site_versions v
    JOIN ops_sites s ON s.id=v.site_id
    LEFT JOIN ops_site_editorial e USING(site_id,version)
    LEFT JOIN ops_program_endings p ON p.site_id=v.site_id
    WHERE v.version=(SELECT MAX(version) FROM ops_site_versions WHERE site_id=v.site_id AND published_at<=?)
    AND v.site_id NOT IN (SELECT site_id FROM ops_removed_sites)
    AND (? IS NULL OR v.site_id=?) ORDER BY v.published_at DESC,s.rowid DESC`, Date.now(), id ?? null, id ?? null);
}
export function publishedTracks(id?: string) {
  return rows(`SELECT t.id,t.title,t.rules,t.quota,a.deadline,e.details,p.ended_at,
    (SELECT COUNT(*) FROM ops_program_registrations r WHERE r.track_id=t.id) AS registration_count
    FROM ops_tracks t JOIN ops_track_approvals a ON a.track_id=t.id
    JOIN ops_track_editorial e ON e.track_id=t.id
    LEFT JOIN ops_program_endings p ON p.track_id=t.id
    WHERE a.approved_at<=? AND e.published_at<=?
    AND t.id NOT IN (SELECT track_id FROM ops_removed_tracks)
    AND (? IS NULL OR t.id=?) ORDER BY e.published_at DESC,t.title`, Date.now(), Date.now(), id ?? null, id ?? null);
}

export function hasProgramRegistration(kind: ProgramKind, id: string, email: string) {
  return Boolean(one(`SELECT 1 FROM ops_program_registrations WHERE ${programColumn[kind]}=? AND email=?`, id, email));
}

export function programRegistrationCode(kind: ProgramKind, id: string, email: string) {
  const result = one(`SELECT registration_code FROM ops_program_registrations WHERE ${programColumn[kind]}=? AND email=?`, id, email);
  return typeof result?.registration_code === "string" ? result.registration_code : null;
}

export function canManageProgramAttendance(viewer: Viewer, kind: ProgramKind, id: string) {
  return permitted(viewer,"check") && (!globalOperator(viewer) || !protectedResource(viewer,kind,id)) && (globalOperator(viewer) || (kind === "events" && (viewer.role === "checkin" || viewer.role === "coordinator") &&
    matchesScope(siteScope(viewer), id)));
}

const programNotStartedMessage = "Chưa tới thời gian bắt đầu chương trình.";

function isBeforeProgramStart(kind: ProgramKind, program: Row) {
  const info = editorialData(program.details);
  const firstDay = kind === "events" ? String(program.day) : "";
  const schedule = kind === "events" ? info.agenda : info.rounds;
  const starts = programSchedule(schedule)
    .map(({ day, time }) => localProgramDateTime(`${day || firstDay}T${time || "00:00"}`))
    .filter(Number.isFinite);
  const start = starts.length ? Math.min(...starts) : localProgramDateTime(`${firstDay}T00:00`);
  return Date.now() < start;
}

export function programAttendanceNotice(kind: ProgramKind, id: string) {
  const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
  if (!program) return "Bạn có thể ghi nhận điểm danh sau khi chương trình được công bố và bắt đầu.";
  if (isBeforeProgramStart(kind, program)) return programNotStartedMessage;
}

function enabledSharedAttendanceQr(target: SharedAttendanceTarget) {
  if (target.direction === "activity") {
    return one(`SELECT q.id,q.site_id,q.track_id,a.activity_id FROM ops_activity_qr a
      JOIN ops_program_qr q ON a.qr_id=q.id WHERE a.token=? AND q.enabled=1`, target.token);
  }
  const tokenColumn = target.direction === "check-in" ? "check_in_token" : "check_out_token";
  return one(`SELECT id,site_id,track_id FROM ops_program_qr WHERE ${tokenColumn}=? AND enabled=1`, target.token);
}

export function sharedAttendanceEarlyMessage(target: SharedAttendanceTarget) {
  const qr = enabledSharedAttendanceQr(target);
  if (!qr) return;
  const kind = qr.site_id === null ? "contests" : "events";
  const id = String(qr[programColumn[kind]]);
  const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
  if (program && !program.ended_at && isBeforeProgramStart(kind, program)) return programNotStartedMessage;
}

function writeProgramAttendance(kind: ProgramKind, id: string, email: string, direction: "in" | "out",
  attendance: Row | undefined, store: { code: string } | { qrId: string }, missingCheckIn: string) {
  const roster = kind === "events" ? one("SELECT checked_at FROM ops_roster WHERE site_id=? AND email=?", id, email) : undefined;
  const checkedInAt = attendance?.checked_in_at ?? roster?.checked_at;
  if (direction === "out") requireRule(checkedInAt, missingCheckIn);
  const previous = direction === "out" ? attendance?.checked_out_at : attendance?.checked_in_at;
  const time = previous ? Number(previous) : Math.max(Date.now(), Number(checkedInAt ?? 0));
  if (direction === "in" && roster && !roster.checked_at) {
    run("UPDATE ops_roster SET checked_at=? WHERE site_id=? AND email=? AND checked_at IS NULL", checkedInAt ?? time, id, email);
  }
  if (!previous) {
    const checkout = direction === "out" ? time : null;
    if ("code" in store) {
      run(`INSERT INTO ops_program_attendance(registration_code,checked_in_at,checked_out_at) VALUES(?,?,?)
        ON CONFLICT(registration_code) DO UPDATE SET checked_out_at=excluded.checked_out_at`, store.code, checkedInAt ?? time, checkout);
    } else {
      run(`INSERT INTO ops_program_guest_attendance(qr_id,email,checked_in_at,checked_out_at) VALUES(?,?,?,?)
        ON CONFLICT(qr_id,email) DO UPDATE SET checked_out_at=excluded.checked_out_at`, store.qrId, email, checkedInAt ?? time, checkout);
    }
  }
  return { time: direction === "in" ? Number(checkedInAt ?? time) : time, repeated: Boolean(previous) };
}

export function recordProgramAttendance(viewer: Viewer, kind: ProgramKind, id: string, payload: string,
  direction: "in" | "out", mode: DeliveryMode) {
  const personal = readPersonalCode(payload);
  if (personal) {
    requireRule(canManageProgramAttendance(viewer, kind, id));
    const account = one("SELECT email FROM ops_personal_qr WHERE code=?", personal);
    requireRule(account, "Mã cá nhân không hợp lệ.");
    return recordStaffProgramAttendance(viewer, kind, id, { email: String(account.email) }, direction, mode);
  }
  const code = readProgramAttendanceCode(payload);
  if (code) return recordStaffProgramAttendance(viewer, kind, id, { code }, direction, mode);
  const passCode = kind === "events" && readAttendancePassCode(payload);
  requireRule(passCode, "Mã điểm danh không hợp lệ.");
  return recordStaffProgramAttendance(viewer, kind, id, { passCode }, direction, mode);
}

function programAttendanceSource(kind: ProgramKind, id: string) {
  const column = programColumn[kind];
  const eventId = kind === "events" ? id : null;
  return { sql: `
    WITH attendees AS (
      SELECT email FROM ops_program_registrations WHERE ${column}=?
      UNION
      SELECT g.email FROM ops_program_guest_attendance g JOIN ops_program_qr q ON q.id=g.qr_id WHERE q.${column}=?
      UNION
      SELECT email FROM ops_roster WHERE site_id=?
    )
    SELECT a.email, COALESCE(r.participant_name, a.last_name || ' ' || a.first_name) AS name,
      COALESCE(p.checked_in_at, g.checked_in_at, roster.checked_at) AS checked_in_at,
      COALESCE(p.checked_out_at, g.checked_out_at) AS checked_out_at,
      r.registration_code, q.id AS qr_id, roster.code AS pass_code, a.delivery_mode, a.verified_at, a.deleted_at, a.locked_at
    FROM attendees JOIN registrations a USING(email)
    LEFT JOIN ops_program_registrations r ON r.email=a.email AND r.${column}=?
    LEFT JOIN ops_program_attendance p ON p.registration_code=r.registration_code
    LEFT JOIN ops_program_qr q ON q.${column}=?
    LEFT JOIN ops_program_guest_attendance g ON g.qr_id=q.id AND g.email=a.email
    LEFT JOIN ops_roster roster ON roster.email=a.email AND roster.site_id=?
  `, values: [id, id, eventId, id, id, eventId] };
}

export type ProgramAttendanceView = "all" | "check-in" | "check-out";

const attendanceViewCondition = {
  all: "",
  "check-in": "checked_in_at IS NOT NULL",
  "check-out": "checked_out_at IS NOT NULL",
} satisfies Record<ProgramAttendanceView, string>;

export function programAttendanceList(viewer: Viewer, kind: ProgramKind, id: string, query: string, requestedPage: number,
  mode: DeliveryMode, view: ProgramAttendanceView) {
  requireRule(canManageProgramAttendance(viewer, kind, id));
  const { sql, values } = programAttendanceSource(kind, id);
  const { condition, parameters } = participantSearch(storage(), "name || ' ' || email", query);
  const unit = schoolScope(viewer);
  const args = [...values, ...(unit === null ? [] : [unit]), ...parameters];
  const source = unit === null ? `FROM (${sql}) AS program_attendees` :
    `FROM (SELECT attendees.* FROM (${sql}) attendees JOIN ops_school_members sm ON sm.email=attendees.email
      WHERE ${scopeFilter("sm.school_id","school")}) AS program_attendees`;
  const counts = one(`SELECT COUNT(*) AS total, COUNT(checked_in_at) AS checked_in, COUNT(checked_out_at) AS checked_out
    ${source}${condition ? ` WHERE ${condition}` : ""}`, ...args);
  const totals = { all: Number(counts?.total ?? 0), "check-in": Number(counts?.checked_in ?? 0), "check-out": Number(counts?.checked_out ?? 0) };
  const total = totals[view];
  const limit = 10;
  const window = pageWindow(total, requestedPage, limit);
  const filters = [condition, attendanceViewCondition[view]].filter(Boolean).join(" AND ");
  const attendees = rows(`SELECT * ${source}${filters ? ` WHERE ${filters}` : ""} ORDER BY LOWER(name), email LIMIT ? OFFSET ?`,
    ...args, limit, window.start).map(row => ({
    email: String(row.email),
    name: String(row.name),
    checkedInAt: row.checked_in_at === null ? null : Number(row.checked_in_at),
    checkedOutAt: row.checked_out_at === null ? null : Number(row.checked_out_at),
    eligible: row.delivery_mode === mode && Boolean(row.verified_at) && !row.deleted_at && !row.locked_at,
  }));
  return { ...window, totals, attendees };
}

export function recordProgramAttendanceFromList(viewer: Viewer, kind: ProgramKind, id: string, email: string,
  direction: "in" | "out", mode: DeliveryMode) {
  return recordStaffProgramAttendance(viewer, kind, id, { email }, direction, mode);
}

function recordStaffProgramAttendance(viewer: Viewer, kind: ProgramKind, id: string, target: { code: string } | { passCode: string } | { email: string },
  direction: "in" | "out", mode: DeliveryMode) {
  requireRule(canManageProgramAttendance(viewer, kind, id));
  const connection = storage();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
    requireRule(program, "Chương trình không còn khả dụng.");
    let registration: Row | undefined;
    if ("code" in target) {
      registration = one(`SELECT r.email,r.participant_name AS name,r.registration_code,p.checked_in_at,p.checked_out_at
        FROM ops_program_registrations r JOIN registrations a ON a.email=r.email
        LEFT JOIN ops_program_attendance p ON p.registration_code=r.registration_code
        WHERE r.registration_code=? AND r.${programColumn[kind]}=? AND a.delivery_mode=?
        AND a.verified_at IS NOT NULL AND a.deleted_at IS NULL AND a.locked_at IS NULL`, target.code, id, mode);
      requireRule(registration, "Mã QR không thuộc đăng ký hợp lệ của chương trình này.");
    } else {
      const { sql, values } = programAttendanceSource(kind, id);
      const byPass = "passCode" in target;
      registration = one(`SELECT * FROM (${sql}) AS program_attendees
        WHERE ${byPass ? "pass_code" : "email"}=? AND delivery_mode=? AND verified_at IS NOT NULL AND deleted_at IS NULL AND locked_at IS NULL`,
        ...values, byPass ? target.passCode : target.email, mode);
      requireRule(registration, byPass ? "Mã tham gia không hợp lệ cho ngày hội này." : "Người tham gia chưa đủ điều kiện điểm danh trong chương trình này.");
    }
    requireRule(!isBeforeProgramStart(kind, program), programNotStartedMessage);
    requireParticipantUnit(viewer,String(registration.email));
    const name = String(registration.name);
    const action = direction === "out" ? "check-out" : "check-in";
    const code = registration.registration_code;
    let store: { code: string } | { qrId: string };
    if (typeof code === "string") {
      store = { code };
    } else {
      let qrId = registration.qr_id;
      if (!qrId) {
        ensureProgramQr(kind, id);
        qrId = one(`SELECT id FROM ops_program_qr WHERE ${programColumn[kind]}=?`, id)?.id ?? null;
      }
      requireRule(typeof qrId === "string", "Không tìm thấy mã QR chương trình.");
      store = { qrId };
    }
    const result = writeProgramAttendance(kind, id, String(registration.email), direction, registration, store, `${name} chưa check-in.`);
    if (!result.repeated) audit(viewer, `attendance.program-${action}`, id);
    connection.exec("COMMIT");
    return { message: `${name} đã ${action}${result.repeated ? " trước đó" : ""}.`, time: result.time };
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}

export function recordSharedProgramAttendance(direction: string, token: string, email: string, mode: DeliveryMode):
  { title: string; repeated: boolean; time?: number; message?: string } {
  const target = sharedAttendanceTarget(direction, token);
  requireRule(target, "Mã QR chương trình không hợp lệ.");
  const connection = storage();
  connection.exec("BEGIN IMMEDIATE");
  try {
    requireRule(one(`SELECT 1 FROM registrations WHERE email=? AND delivery_mode=?
      AND verified_at IS NOT NULL AND deleted_at IS NULL AND locked_at IS NULL`, email, mode),
      "Vui lòng đăng nhập lại để điểm danh.");
    if (target.direction === "activity") {
      const bank = one("SELECT bank_id,version_id FROM ops_activity_qr WHERE token=? AND qr_id IS NULL", token);
      if (bank) {
        const assessment = openAssessment(String(bank.bank_id ?? bank.version_id), Boolean(bank.version_id));
        requireRule(assessment, "Bài đánh giá chưa mở hoặc đã đóng.");
        const repeated = !run("INSERT INTO ops_activity_visits(token,email,scanned_at) VALUES(?,?,?) ON CONFLICT(token,email) DO NOTHING",
          token, email, Date.now()).changes;
        connection.exec("COMMIT");
        return { title: String(assessment.title), repeated, message: repeated ? "Bạn đã điểm danh bài đánh giá này." : "Đã ghi nhận tham gia bài đánh giá." };
      }
    }
    const arrival = target.direction === "check-in";
    const qr = enabledSharedAttendanceQr(target);
    requireRule(qr, "Mã QR không hợp lệ hoặc chưa được Ban tổ chức công khai.");
    const kind = qr.site_id === null ? "contests" : "events";
    const id = String(qr[programColumn[kind]]);
    const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
    requireRule(program && !program.ended_at, "Chương trình chưa công bố, đã kết thúc hoặc không còn khả dụng.");
    requireRule(!isBeforeProgramStart(kind, program), programNotStartedMessage);
    const registration = one(`SELECT r.registration_code,a.checked_in_at,a.checked_out_at
      FROM ops_program_registrations r LEFT JOIN ops_program_attendance a USING(registration_code)
      WHERE r.${programColumn[kind]}=? AND r.email=?`, id, email);
    const qrId = String(qr.id);
    const code = registration?.registration_code;
    const attendance = typeof code === "string" ? registration :
      one("SELECT checked_in_at,checked_out_at FROM ops_program_guest_attendance WHERE qr_id=? AND email=?", qrId, email);
    if (target.direction === "activity") {
      const items = activityProgress(kind, program, email);
      const item = items.find(entry => entry.activityId === qr.activity_id);
      requireRule(item, "Hoạt động không còn trong lịch chương trình.");
      const checkedIn = attendance?.checked_in_at ?? (kind === "events" && one("SELECT checked_at FROM ops_roster WHERE email=? AND site_id=?", email, id)?.checked_at);
      requireRule(checkedIn, "Bạn cần check-in chương trình trước khi quét hoạt động.");
      const repeated = Boolean(item.scannedAt);
      if (!repeated) {
        requireRule(!attendance?.checked_out_at, "Bạn đã check-out khỏi chương trình.");
        const next = items.find(entry => !entry.scannedAt);
        requireRule(next === item, `Hãy quét “${next?.title}” trước.`);
        item.scannedAt = Date.now();
        run("INSERT INTO ops_activity_visits(token,email,scanned_at) VALUES(?,?,?)", token, email, item.scannedAt);
      }
      const next = items.find(entry => !entry.scannedAt);
      const count = items.filter(entry => entry.scannedAt).length;
      connection.exec("COMMIT");
      return { title: String(program.label ?? program.title), repeated,
        message: `${repeated ? "Đã quét trước đó" : "Đã ghi nhận"} “${item.title}” (${count}/${items.length}). ${next ? `Tiếp theo: ${next.title}.` : "Bạn đã hoàn thành chương trình!"}` };
    }
    const result = writeProgramAttendance(kind, id, email, arrival ? "in" : "out", attendance,
      typeof code === "string" ? { code } : { qrId }, "Bạn cần check-in trước khi check-out.");
    connection.exec("COMMIT");
    return { title: String(kind === "events" ? program.label : program.title), ...result };
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}

export function registeredProgramIds(kind: ProgramKind, email?: string) {
  if (!email) return new Set<string>();
  const column = programColumn[kind];
  return new Set(rows(`SELECT ${column} AS id FROM ops_program_registrations WHERE email=? AND ${column} IS NOT NULL`,
    email).map(row => String(row.id)));
}

export function guestPrograms(email: string): ReturnType<typeof participantProgramRegistrations> {
  const result: ReturnType<typeof participantProgramRegistrations> = [];
  for (const visit of rows(`SELECT q.site_id,q.track_id,g.checked_in_at,g.checked_out_at
      FROM ops_program_guest_attendance g JOIN ops_program_qr q ON q.id=g.qr_id
      WHERE g.email=? AND NOT EXISTS (SELECT 1 FROM ops_roster r WHERE r.site_id=q.site_id AND r.email=g.email)
      ORDER BY g.checked_in_at DESC`, email)) {
    const id = String(visit.site_id ?? visit.track_id);
    const [program] = visit.site_id ? publishedSites(id) : publishedTracks(id);
    if (program) result.push({ id, kind: visit.site_id ? "event" : "contest", label: String(program.label ?? program.title),
      day: visit.site_id ? String(program.day) : null, code: null, checked_in_at: Number(visit.checked_in_at),
      checked_out_at: visit.checked_out_at ? Number(visit.checked_out_at) : null });
  }
  return result;
}

export function participantProgramRegistrations(email: string) {
  const now = Date.now();
  return rows(`SELECT v.site_id AS id, 'event' AS kind, v.label, v.day, r.submitted_at, r.registration_code AS code,
      attendance.checked_in_at, attendance.checked_out_at
    FROM ops_program_registrations r
    LEFT JOIN ops_program_attendance attendance USING(registration_code)
    JOIN ops_site_versions v ON v.site_id=r.site_id AND v.version=(
      SELECT MAX(version) FROM ops_site_versions WHERE site_id=r.site_id AND published_at<=?)
    WHERE r.email=? AND r.site_id NOT IN (SELECT site_id FROM ops_removed_sites)
    UNION ALL
    SELECT t.id, 'contest', t.title, NULL, r.submitted_at, r.registration_code, attendance.checked_in_at, attendance.checked_out_at
    FROM ops_program_registrations r
    LEFT JOIN ops_program_attendance attendance USING(registration_code)
    JOIN ops_tracks t ON t.id=r.track_id
    JOIN ops_track_approvals a ON a.track_id=t.id AND a.approved_at<=?
    JOIN ops_track_editorial e ON e.track_id=t.id AND e.published_at<=?
    WHERE r.email=? AND t.id NOT IN (SELECT track_id FROM ops_removed_tracks)
    ORDER BY submitted_at DESC, kind, id`, now, email, now, now, email) as {
      id: string; kind: "event" | "contest"; label: string; day: string | null; code: string | null;
      checked_in_at: number | null; checked_out_at: number | null;
    }[];
}

type ProgramAnswer = { label: string; answer: string };

export function canReadProgramResponses(viewer: Viewer, kind: ProgramKind, id: string) {
  return !protectedResource(viewer,kind,id) && can(viewer, kind) && (globalOperator(viewer) || (kind === "events" && matchesScope(siteScope(viewer), id)));
}

function responseScope(viewer: Viewer) {
  const unit = schoolScope(viewer);
  return unit === null ? {sql:"", values:[]} : {
    sql:` AND EXISTS (SELECT 1 FROM ops_school_members m WHERE m.email=ops_program_registrations.email
      AND ${scopeFilter("m.school_id","school")})`, values:[unit]
  };
}

export function programRegistrationResponseCount(viewer: Viewer, kind: ProgramKind, id: string) {
  if (!canReadProgramResponses(viewer, kind, id)) return undefined;
  const scope=responseScope(viewer);
  return Number(one(`SELECT COUNT(*) AS total FROM ops_program_registrations WHERE ${programColumn[kind]}=?${scope.sql}`, id,...scope.values)?.total ?? 0);
}

export function programRegistrationResponses(viewer: Viewer, kind: ProgramKind, id: string, page?: { limit: number; offset: number }) {
  if (!canReadProgramResponses(viewer, kind, id)) return [];
  const scope=responseScope(viewer);
  return rows(`SELECT email,participant_name,answers,submitted_at FROM ops_program_registrations
    WHERE ${programColumn[kind]}=?${scope.sql} ORDER BY submitted_at DESC,email${page ? " LIMIT ? OFFSET ?" : ""}`,
    id, ...scope.values, ...(page ? [page.limit, page.offset] : [])).map(row => ({
    email: String(row.email),
    name: String(row.participant_name),
    submittedAt: Number(row.submitted_at),
    answers: JSON.parse(String(row.answers)) as ProgramAnswer[],
  }));
}

export function submitProgramRegistration(kind: ProgramKind, id: string, schema: string,
  participant: { email: string; firstName: string; lastName: string }, form: FormData, expectedTeam?: TeamRegistration) {
  const connection = storage();
  // Use the same write lock as publication to validate and save against one published version.
  connection.exec("BEGIN IMMEDIATE");
  try {
    if (hasProgramRegistration(kind, id, participant.email)) return { ok: true, message: "Bạn đã đăng ký chương trình này." };
    const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
    const info = editorialData(program?.details);
    const deadline = kind === "events" ? eventRegistrationDeadline(String(program?.day), info.endDay) : Number(program?.deadline);
    if (!program || program.ended_at || info.registrationMode !== "internal" || programRegistrationStatus(info, deadline) !== "open") {
      return { ok: false, message: "Biểu mẫu hiện không nhận đăng ký." };
    }
    const team = kind === "contests" ? contestTeamRegistration(info) : undefined;
    if (info.registrationQuestions !== schema || team?.format !== expectedTeam?.format ||
        team?.min !== expectedTeam?.min || team?.max !== expectedTeam?.max) {
      return { ok: false, message: "Biểu mẫu đã thay đổi. Vui lòng tải lại trang để xem câu hỏi mới." };
    }
    const answers: ProgramAnswer[] = [];
    const participantName = `${participant.lastName} ${participant.firstName}`;
    if (team) {
      const result = readTeamRegistration(team, form, { name: participantName, email: participant.email });
      if (!result.ok) return result;
      answers.push(...result.answers);
    }
    for (const [index, question] of registrationQuestions(schema).entries()) {
      const field = `answer-${index}`;
      if (question.type === "checkbox") {
        const values = form.getAll(field);
        const checked = values.length === 1 && values[0] === "on";
        if (!checked && (question.required || values.length > 0)) {
          const message = values.length > 0 ? "Kiểm tra câu trả lời." : "Vui lòng tích vào ô này.";
          return { ok: false, message, field };
        }
        answers.push({ label: question.label, answer: checked ? "Đã tích" : "Không tích" });
        continue;
      }
      const value = form.get(field);
      const answer = typeof value === "string" ? value.trim() : "";
      if ((question.required && !answer) || answer.length > registrationAnswerLimits[question.type] || answer.includes("\0")) {
        return { ok: false, message: "Kiểm tra câu trả lời.", field };
      }
      answers.push({ label: question.label, answer });
    }
    const formVersion = hash(JSON.stringify([info.registrationQuestions, team?.format, team?.min, team?.max]));
    const code = randomBytes(16).toString("hex");
    run(`INSERT INTO ops_program_registrations(${programColumn[kind]},email,participant_name,answers,submitted_at,registration_code,form_version)
      VALUES(?,?,?,?,?,?,?)`, id, participant.email, participantName,
      JSON.stringify(answers), Date.now(), code, formVersion);
    const guest = one(`SELECT a.qr_id,a.checked_in_at,a.checked_out_at FROM ops_program_guest_attendance a
      JOIN ops_program_qr q ON q.id=a.qr_id WHERE q.${programColumn[kind]}=? AND a.email=?`, id, participant.email);
    if (guest) {
      run("INSERT INTO ops_program_attendance(registration_code,checked_in_at,checked_out_at) VALUES(?,?,?)",
        code, guest.checked_in_at, guest.checked_out_at);
      run("DELETE FROM ops_program_guest_attendance WHERE qr_id=? AND email=?", guest.qr_id, participant.email);
    }
    connection.exec("COMMIT");
    return { ok: true, message: "Đã gửi đăng ký thành công." };
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}
export function programPreview(viewer: Viewer, kind: string, id: string) {
  if (kind === "ngay-hoi" && can(viewer,"events")) {
    if ((protectedResource(viewer,"events",id) || !matchesScope(siteScope(viewer), id)) && !sharedProgram(viewer,"events",id)) return undefined;
    return one(`SELECT s.id,s.label,s.venue,s.day,s.capacity,e.details,p.ended_at FROM ops_sites s
      LEFT JOIN ops_site_editorial e ON e.site_id=s.id AND e.version=(
        SELECT MAX(version) FROM ops_site_versions WHERE site_id=s.id)
      LEFT JOIN ops_program_endings p ON p.site_id=s.id
      WHERE s.id=? AND s.id NOT IN (SELECT site_id FROM ops_removed_sites)`,id);
  }
  if (kind === "cuoc-thi" && globalOperator(viewer) && (!protectedResource(viewer,"contests",id) || sharedProgram(viewer,"contests",id))) {
    return one(`SELECT t.id,t.title,t.rules,t.quota,a.deadline,e.details,p.ended_at FROM ops_tracks t
      LEFT JOIN ops_track_approvals a ON a.track_id=t.id LEFT JOIN ops_track_editorial e ON e.track_id=t.id
      LEFT JOIN ops_program_endings p ON p.track_id=t.id
      WHERE t.id=? AND t.id NOT IN (SELECT track_id FROM ops_removed_tracks)`,id);
  }
}

export function previewProgramImage(viewer: Viewer, kind: string, programId: string, imageId: string) {
  const program = programPreview(viewer, kind, programId);
  if (editorialData(program?.details).coverUrl !== "/media-chuong-trinh/" + imageId) return undefined;
  return storage().prepare("SELECT mime,content FROM ops_program_images WHERE id=?").get(imageId) as
    { mime:string; content:Uint8Array } | undefined;
}
export function publishedProgramImage(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return undefined;
  const url = "/media-chuong-trinh/" + id;
  const now = Date.now();
  return storage().prepare(`SELECT mime,content FROM ops_program_images WHERE id=? AND (
    EXISTS(SELECT 1 FROM ops_site_versions v JOIN ops_site_editorial e USING(site_id,version)
      WHERE v.version=(SELECT MAX(version) FROM ops_site_versions WHERE site_id=v.site_id AND published_at<=?)
      AND v.site_id NOT IN (SELECT site_id FROM ops_removed_sites)
      AND json_extract(e.details,'$.coverUrl')=?)
    OR EXISTS(SELECT 1 FROM ops_track_editorial e JOIN ops_track_approvals a USING(track_id)
      WHERE a.approved_at<=? AND e.published_at<=?
      AND e.track_id NOT IN (SELECT track_id FROM ops_removed_tracks)
      AND json_extract(e.details,'$.coverUrl')=?)
    )`).get(id,now,url,now,now,url) as { mime:string; content:Uint8Array } | undefined;
}
export function siteSettings(){
  const current=one("SELECT settings,revision FROM ops_site_settings ORDER BY revision DESC LIMIT 1");
  const options:SiteOptions=current ? JSON.parse(String(current.settings)) : defaults;
  if(options.banner && !libraryFileInfo(options.banner)) options.banner="";
  return {options,revision:Number(current?.revision??0)};
}

export function publishedContent() {
  return rows(`SELECT a.id,a.title,a.body,COALESCE(p.display_at,a.published_at) AS published_at,c.alt AS cover_alt,e.slug,e.excerpt,e.featured
    FROM ops_content a LEFT JOIN ops_article_covers c ON c.article_id=a.id
    LEFT JOIN ops_article_editorial e ON e.article_id=a.id
    LEFT JOIN ops_article_presentation p ON p.article_id=a.id
    WHERE a.status='published'
    ORDER BY COALESCE(e.featured,0) DESC,COALESCE(p.display_at,a.published_at) DESC,a.id LIMIT 30`);
}

export function publishedArticle(id: string) {
  return one(`SELECT a.id,a.title,a.body,COALESCE(p.display_at,a.published_at) AS published_at,
    c.alt AS cover_alt,e.slug,e.excerpt,p.byline,p.format,p.media_url,m.id AS media_id,m.name AS media_name
    FROM ops_content a LEFT JOIN ops_article_covers c ON c.article_id=a.id
    LEFT JOIN ops_article_editorial e ON e.article_id=a.id
    LEFT JOIN ops_article_presentation p ON p.article_id=a.id
    LEFT JOIN ops_article_files m ON m.article_id=a.id AND m.kind=p.format
    WHERE a.id=? AND a.status='published'`, id);
}

export function articleCategories() {
  return rows("SELECT id,name FROM ops_article_categories ORDER BY name_key,id")
    .map(({ id, name }) => ({ id: String(id), name: String(name) }));
}

export function articleCategory(id: string) {
  return one("SELECT id,name FROM ops_article_categories WHERE id=?", id) as { id: string; name: string } | undefined;
}

export function publishedCategoryArticles(categoryId: string, limit?: number) {
  return rows(`SELECT a.id,a.title,a.body,COALESCE(p.display_at,a.published_at) AS published_at,c.alt AS cover_alt,e.slug,e.excerpt
    FROM ops_content a
    JOIN ops_article_category_links l ON l.article_id=a.id
    LEFT JOIN ops_article_covers c ON c.article_id=a.id
    LEFT JOIN ops_article_editorial e ON e.article_id=a.id
    LEFT JOIN ops_article_presentation p ON p.article_id=a.id
    WHERE a.status='published' AND l.category_id=?
    ORDER BY COALESCE(e.featured,0) DESC,COALESCE(p.display_at,a.published_at) DESC,a.id${limit === undefined ? "" : " LIMIT ?"}`,
  ...(limit === undefined ? [categoryId] : [categoryId, limit]));
}

export function articleCategoryIds(ids: string[]) {
  const groups = new Map<string,string[]>();
  // Batch lookups to stay within SQLite's parameter limit on large editorial lists.
  for (let offset = 0; offset < ids.length; offset += 200) {
    const batch = ids.slice(offset,offset+200);
    const links = rows(`SELECT article_id,category_id FROM ops_article_category_links WHERE article_id IN (${batch.map(() => "?").join(",")})`,...batch);
    for (const link of links) {
      const id = String(link.article_id);
      const categories = groups.get(id) ?? [];
      categories.push(String(link.category_id));
      groups.set(id,categories);
    }
  }
  return groups;
}

function canReadArticleMedia(article: Row | undefined, viewer?: Viewer) {
  return article && (article.status === "published" || (viewer && (isAdministrator(viewer) || article.author!=="administrator") && can(viewer, "content") &&
    (hasAdminAccess(viewer) || (permitted(viewer,"author") && article.author === viewer.id) || (permitted(viewer,"moderate") && article.author!==viewer.id && ["review","approved"].includes(String(article.status))))));
}

export function articleFileInfo(id: string, viewer?: Viewer) {
  const file = one(`SELECT a.status,a.author,r.reviewer_id,m.kind,m.name,m.mime,LENGTH(m.content) AS size
    FROM ops_article_files m JOIN ops_content a ON a.id=m.article_id
    LEFT JOIN ops_content_reviewers r ON r.content_id=a.id WHERE m.id=?`, id);
  if (!file || !canReadArticleMedia(file, viewer)) return;
  return { name: String(file.name), kind: String(file.kind), mime: String(file.mime), size: Number(file.size) };
}

export function articleFileBytes(id: string, start: number, length: number, viewer?: Viewer) {
  const file = one(`SELECT a.status,a.author,r.reviewer_id,SUBSTR(m.content,?,?) AS content
    FROM ops_article_files m JOIN ops_content a ON a.id=m.article_id
    LEFT JOIN ops_content_reviewers r ON r.content_id=a.id WHERE m.id=?`, start + 1, length, id);
  if (canReadArticleMedia(file, viewer)) return file?.content as Uint8Array | undefined;
}

export function articleCover(id: string, viewer?: Viewer) {
  const article = one(`SELECT a.status,a.author,r.reviewer_id FROM ops_content a
    LEFT JOIN ops_content_reviewers r ON r.content_id=a.id WHERE a.id=?`, id);
  if (!canReadArticleMedia(article, viewer)) return;
  return storage().prepare("SELECT content FROM ops_article_covers WHERE article_id=?").get(id)?.content as Uint8Array | undefined;
}

export function articleInlineImage(id: string, viewer?: Viewer) {
  const article = one(`SELECT a.status,a.author,r.reviewer_id,i.content FROM ops_article_images i
    JOIN ops_content a ON a.id=i.article_id LEFT JOIN ops_content_reviewers r ON r.content_id=a.id
    WHERE i.id=?`, id);
  if (canReadArticleMedia(article, viewer)) return article?.content as unknown as Uint8Array | undefined;
}

const mediaInfo = `SELECT m.id,m.name,m.author,m.created_at,LENGTH(m.content) AS size,
  COALESCE(d.mime,'image/webp') AS mime,COALESCE(d.format,'WEBP') AS format,d.resource
  FROM ops_media_library m LEFT JOIN ops_media_details d ON m.id=d.media_id`;

export function libraryFiles(resourcesOnly = false, viewer?: Viewer) {
  const personal = viewer && !hasAdminAccess(viewer);
  return rows(mediaInfo + (personal ? " WHERE m.author=?" : viewer && !isAdministrator(viewer) ? " WHERE m.author<>'administrator'" : resourcesOnly ? " WHERE d.resource=1" : "") + " ORDER BY m.created_at DESC,m.id DESC", ...(personal ? [viewer.id] : []))
    .map(row => ({ id: String(row.id), name: String(row.name), author: String(row.author), createdAt: Number(row.created_at),
      size: Number(row.size), format: String(row.format), mime: String(row.mime), resource: Boolean(row.resource) }));
}

export function libraryFileInfo(id: string) {
  const row = one(mediaInfo + " WHERE m.id=?", id);
  if (!row) return;
  const format = String(row.format).toLowerCase();
  const name = String(row.name);
  return { name: name.toLowerCase().endsWith("." + format) ? name : name + "." + format, mime: String(row.mime), size: Number(row.size) };
}

export function libraryFileBytes(id: string, start: number, length: number) {
  return one("SELECT SUBSTR(content,?,?) AS content FROM ops_media_library WHERE id=?", start + 1, length, id)?.content as Uint8Array | undefined;
}

export function publicResults() {
  const now = Date.now();
  return rows(`SELECT e.alias,t.title,e.result,e.finalist,RANK() OVER(PARTITION BY e.track_id ORDER BY e.result DESC) AS rank,
    CASE WHEN (a.deadline>? AND NOT EXISTS(SELECT 1 FROM ops_program_endings x WHERE x.track_id=t.id))
      OR pending.track_id IS NOT NULL
      THEN 1 ELSE 0 END AS provisional
    FROM ops_entries e JOIN ops_tracks t ON e.track_id=t.id
    JOIN ops_track_approvals a ON a.track_id=t.id AND a.approved_at<=?
    JOIN ops_track_editorial p ON p.track_id=t.id AND p.published_at<=?
    LEFT JOIN (SELECT DISTINCT track_id FROM ops_entries WHERE status<>'published') pending ON pending.track_id=t.id
    WHERE e.status='published' AND t.id NOT IN (SELECT track_id FROM ops_removed_tracks)
    ORDER BY t.title,rank,e.alias`, now, now, now);
}
export function participantPasses(email: string) {
  return rows(`SELECT r.id,CASE WHEN x.site_id IS NULL THEN r.code END AS code,
    r.site_id,r.checked_at,g.checked_out_at,v.label,v.day,CASE WHEN x.site_id IS NOT NULL THEN 1 ELSE 0 END AS cancelled,
    d.status AS digital,c.status AS career,
    CASE WHEN p.released IS NOT NULL THEN p.summary END AS summary,
    CASE WHEN p.released IS NOT NULL THEN d.score END AS score
    FROM ops_roster r JOIN ops_site_versions v ON v.site_id=r.site_id AND v.version=(
      SELECT MAX(version) FROM ops_site_versions WHERE site_id=r.site_id AND published_at<=?)
    LEFT JOIN ops_removed_sites x ON x.site_id=r.site_id
    LEFT JOIN ops_program_qr q ON q.site_id=r.site_id
    LEFT JOIN ops_program_guest_attendance g ON g.qr_id=q.id AND g.email=r.email
    LEFT JOIN ops_progress d ON d.member_id=r.id AND d.track='digital'
    LEFT JOIN ops_progress c ON c.member_id=r.id AND c.track='career'
    LEFT JOIN ops_profiles p ON p.member_id=r.id
    WHERE r.email=? ORDER BY day`,Date.now(),email) as {
      id: string; code: string | null; site_id: string; label: string; day: string; checked_at: number | null;
      checked_out_at: number | null; cancelled: 0 | 1;
      digital: string | null; career: string | null; summary: string | null; score: number | null;
    }[];
}

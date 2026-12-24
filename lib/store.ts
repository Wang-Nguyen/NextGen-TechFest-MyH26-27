import { normalizeTotpSecret } from "./totp";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PostgresDatabase, type TechFestDatabase } from "./techfest-database";
import type { GoogleIdentity } from "./google-auth";
import { passwordResetDuration, registrationPolicyVersion, verificationDuration, type DeliveryMode, type Registration } from "./registration";

const globals = globalThis as typeof globalThis & { techfestDb?: TechFestDatabase };
const foldParticipantSearch = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("đ", "d");
const minute = 60_000;
export const sessionDuration = 8 * 60 * minute;
export const adminCookieName = "techfest_admin_v2";
export const ownerUsername = "ADMIN01";
export const administratorEmail = "quangnd@hunghau.support";
export const participantCookieName = "techfest_participant_v2";
export const legacyParticipantCookieName = "techfest_participant";
export const verificationReceiptCookie = "techfest_verification";
export const passwordResetReceiptCookie = "techfest_password_reset_receipt";
export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const newToken = () => randomBytes(32).toString("hex");

// Preserve historical data for accounts deleted before permanent deletion was introduced.
function archiveDeletedRegistration(connection: DatabaseSync, email: string, mode: string) {
  const archiveId = `deleted:${newToken()}`;
  connection.exec("PRAGMA defer_foreign_keys = ON");
  connection.prepare(`
    UPDATE registrations SET email=?, password_hash=NULL, pending_password_hash=NULL,
      verification_hash=NULL, verification_expires_at=NULL, requested_at=NULL, locked_at=COALESCE(locked_at, deleted_at)
    WHERE email=? AND deleted_at IS NOT NULL
  `).run(archiveId, email);
  connection.prepare("UPDATE registration_consents SET email=? WHERE email=?").run(archiveId, email);
  for (const table of ["ops_school_members", "ops_roster", "ops_program_registrations"] as const) {
    if (connection.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(table)) {
      connection.prepare(`UPDATE ${table} SET email=? WHERE email=?`).run(archiveId, email);
    }
  }
  clearParticipantAccountAccess(connection, email, mode);
}

export function clearParticipantAccountAccess(connection: TechFestDatabase, email: string, mode: string) {
  connection.prepare("DELETE FROM participant_sessions WHERE email=?").run(email);
  connection.prepare("DELETE FROM participant_password_resets WHERE email=?").run(email);
  const emailHash = hash(email);
  connection.prepare("DELETE FROM email_send_limits WHERE limit_key IN (?, ?, ?, ?)").run(
    `${mode}:${emailHash}`, `participant-login:${emailHash}`,
    `password-reset-request:${mode}:${emailHash}`, `password-reset-mail:${mode}:${emailHash}`,
  );
}

export function db() {
  if (globals.techfestDb) return globals.techfestDb;
  const path = resolve(/* turbopackIgnore: true */ process.env.DATABASE_PATH || ".data/techfest.sqlite");
  if (process.env.TECHFEST_DATABASE_URL) {
    return globals.techfestDb = new PostgresDatabase(process.env.TECHFEST_DATABASE_URL, path);
  }
  mkdirSync(dirname(path), { recursive: true });
  const connection = new DatabaseSync(path);
  connection.function("fold_participant_search", { deterministic: true }, value => foldParticipantSearch(String(value)));
  connection.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS registrations (
      email TEXT PRIMARY KEY NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      birth_date TEXT NOT NULL,
      phone TEXT NOT NULL,
      student_id TEXT NOT NULL,
      verification_hash TEXT UNIQUE,
      verification_expires_at INTEGER,
      requested_at INTEGER,
      verified_at INTEGER
    ) STRICT;

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS participant_sessions (
      token_hash TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL,
      delivery_mode TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS participant_password_resets (
      token_hash TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL REFERENCES registrations(email) ON DELETE CASCADE,
      delivery_mode TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;

    CREATE INDEX IF NOT EXISTS participant_resets_by_account ON participant_password_resets(email, delivery_mode);
    CREATE INDEX IF NOT EXISTS participant_resets_by_expiry ON participant_password_resets(expires_at);

    CREATE TABLE IF NOT EXISTS email_send_limits (
      limit_key TEXT NOT NULL,
      window_end INTEGER NOT NULL,
      attempts INTEGER NOT NULL,
      PRIMARY KEY (limit_key, window_end)
    ) STRICT;

    CREATE TABLE IF NOT EXISTS registration_consents (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL REFERENCES registrations(email) ON DELETE CASCADE,
      delivery_mode TEXT NOT NULL,
      policy_version TEXT NOT NULL,
      consented_at INTEGER NOT NULL,
      confirmed_at INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS participant_profiles (
      email TEXT PRIMARY KEY NOT NULL REFERENCES registrations(email) ON DELETE CASCADE,
      gender TEXT CHECK(gender IN ('male', 'female')),
      avatar BLOB,
      avatar_at INTEGER
    ) STRICT;

    CREATE TABLE IF NOT EXISTS participant_email_changes (
      email TEXT PRIMARY KEY NOT NULL REFERENCES registrations(email) ON DELETE CASCADE,
      new_email TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      session_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS participant_authenticators (
      email TEXT PRIMARY KEY REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      secret TEXT NOT NULL, last_tick INTEGER NOT NULL, recovery_codes TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS microsoft_participants (
      tenant_id TEXT NOT NULL,
      object_id TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      PRIMARY KEY (tenant_id, object_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS google_participants (
      subject TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL UNIQUE REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE
    ) STRICT;
    CREATE TABLE IF NOT EXISTS authenticator_challenges (
      token_hash TEXT PRIMARY KEY, payload TEXT NOT NULL, expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS admin_owner_settings (id TEXT PRIMARY KEY, label TEXT NOT NULL, password_hash TEXT, totp_secret TEXT) STRICT;
    CREATE TABLE IF NOT EXISTS admin_authenticators (
      email TEXT PRIMARY KEY,
      secret TEXT NOT NULL, last_tick INTEGER NOT NULL, recovery_codes TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS authenticator_challenge_expiry ON authenticator_challenges(expires_at);
  `);
  connection.exec("BEGIN IMMEDIATE");
  try {
    const columns = connection.prepare("PRAGMA table_info(registrations)").all();
    if (!columns.some(column => column.name === "delivery_mode")) {
      connection.exec(`
        ALTER TABLE registrations ADD COLUMN delivery_mode TEXT NOT NULL DEFAULT 'legacy';
        DROP INDEX IF EXISTS registered_student;
      `);
    }
    if (!columns.some(column => column.name === "password_hash")) {
      connection.exec("ALTER TABLE registrations ADD COLUMN password_hash TEXT");
    }
    if (!columns.some(column => column.name === "pending_password_hash")) {
      connection.exec("ALTER TABLE registrations ADD COLUMN pending_password_hash TEXT");
    }
    if (!columns.some(column => column.name === "consent_version")) {
      connection.exec("ALTER TABLE registrations ADD COLUMN consent_version TEXT");
    }
    if (!columns.some(column => column.name === "consented_at")) {
      connection.exec("ALTER TABLE registrations ADD COLUMN consented_at INTEGER");
    }
    if (!columns.some(column => column.name === "locked_at")) {
      connection.exec("ALTER TABLE registrations ADD COLUMN locked_at INTEGER");
    }
    if (!columns.some(column => column.name === "deleted_at")) {
      connection.exec("ALTER TABLE registrations ADD COLUMN deleted_at INTEGER");
    }
    const adminColumns = connection.prepare("PRAGMA table_info(admin_sessions)").all();
    if (!adminColumns.some(column => column.name === "credential_version")) {
      connection.exec("ALTER TABLE admin_sessions ADD COLUMN credential_version TEXT");
    }
    connection.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS verified_nonempty_active_student_by_delivery
        ON registrations(student_id, delivery_mode) WHERE verified_at IS NOT NULL AND student_id <> '' AND deleted_at IS NULL;
      DROP INDEX IF EXISTS verified_nonempty_student_by_delivery;
      DROP INDEX IF EXISTS participant_phones_by_delivery;
      DROP INDEX IF EXISTS verified_student_by_delivery;
    `);
    const deleted = connection.prepare("SELECT email, delivery_mode FROM registrations WHERE deleted_at IS NOT NULL AND email NOT LIKE 'deleted:%'").all();
    for (const row of deleted) {
      archiveDeletedRegistration(connection, String(row.email), String(row.delivery_mode));
    }
    connection.exec("COMMIT");
  } catch (error) {
    connection.exec("ROLLBACK");
    connection.close();
    throw error;
  }
  globals.techfestDb = connection;
  return connection;
}

export function prepareVerification(data: Registration, mode: DeliveryMode, passwordHash: string | null, source: "self" | "admin" = "self") {
  const token = newToken();
  const tokenHash = hash(token);
  const now = Date.now();
  const { changes } = db().prepare(`
    INSERT INTO registrations (
      email, first_name, last_name, birth_date, phone, student_id,
      verification_hash, verification_expires_at, requested_at, delivery_mode, pending_password_hash, consent_version, consented_at
    )
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (
      SELECT 1 FROM registrations WHERE student_id <> '' AND student_id = ? AND delivery_mode = ?
        AND verified_at IS NOT NULL AND deleted_at IS NULL AND email <> ?
    )
    ON CONFLICT(email) DO UPDATE SET
      first_name = CASE WHEN registrations.verified_at IS NULL OR registrations.delivery_mode <> excluded.delivery_mode THEN excluded.first_name ELSE registrations.first_name END,
      last_name = CASE WHEN registrations.verified_at IS NULL OR registrations.delivery_mode <> excluded.delivery_mode THEN excluded.last_name ELSE registrations.last_name END,
      birth_date = CASE WHEN registrations.verified_at IS NULL OR registrations.delivery_mode <> excluded.delivery_mode THEN excluded.birth_date ELSE registrations.birth_date END,
      phone = CASE WHEN registrations.verified_at IS NULL OR registrations.delivery_mode <> excluded.delivery_mode THEN excluded.phone ELSE registrations.phone END,
      student_id = CASE WHEN registrations.verified_at IS NULL OR registrations.delivery_mode <> excluded.delivery_mode THEN excluded.student_id ELSE registrations.student_id END,
      verification_hash = excluded.verification_hash,
      verification_expires_at = excluded.verification_expires_at, requested_at = excluded.requested_at,
      pending_password_hash = excluded.pending_password_hash,
      consent_version = excluded.consent_version,
      consented_at = excluded.consented_at,
      password_hash = CASE WHEN registrations.delivery_mode <> excluded.delivery_mode THEN NULL ELSE registrations.password_hash END,
      verified_at = CASE WHEN registrations.delivery_mode <> excluded.delivery_mode THEN NULL ELSE registrations.verified_at END,
      delivery_mode = excluded.delivery_mode
    WHERE registrations.locked_at IS NULL AND registrations.deleted_at IS NULL
      AND (registrations.delivery_mode <> 'smtp' OR excluded.delivery_mode = 'smtp')
      AND (? = 1 OR (registrations.delivery_mode = excluded.delivery_mode AND registrations.verified_at IS NULL AND registrations.consent_version IS NULL))
      AND (
        registrations.delivery_mode <> excluded.delivery_mode
        OR ((registrations.verified_at IS NULL OR (registrations.password_hash IS NULL AND registrations.student_id = excluded.student_id))
          AND (registrations.requested_at IS NULL OR registrations.requested_at <= ?))
      )
  `).run(data.email, data.firstName, data.lastName, data.birthDate, data.phone,
    data.studentId, tokenHash, now + verificationDuration, now, mode, passwordHash,
    source === "self" ? registrationPolicyVersion : null, source === "self" ? now : null,
    data.studentId, mode, data.email, source === "self" ? 1 : 0, now - minute);
  return changes ? { token, tokenHash } : null;
}

export function allowRegistrationEmail(email: string, mode: DeliveryMode) {
  const now = Date.now();
  const entries = recordLimitedAction(email, mode, now, 60 * minute, 5, 300);
  if (!entries) return null;
  return function releaseUnusedAttempt() {
    const connection = db();
    connection.exec("BEGIN IMMEDIATE");
    try {
      const decrease = connection.prepare("UPDATE email_send_limits SET attempts = attempts - 1 WHERE limit_key = ? AND window_end = ? AND attempts > 0");
      for (const [key, end] of entries) decrease.run(key, end);
      connection.exec("COMMIT");
    } catch (error) {
      connection.exec("ROLLBACK");
      throw error;
    }
  };
}

export function allowParticipantLogin(email: string) {
  return Boolean(recordLimitedAction(email, "participant-login", Date.now(), 5 * minute, 8, 40));
}

export function allowVerificationAttempt(token: string, mode: DeliveryMode) {
  return Boolean(recordLimitedAction(token, `verify-email:${mode}`, Date.now(), verificationDuration, 8, 60));
}

export function allowAssessmentRecognition(actor: string) {
  return Boolean(recordLimitedAction(actor, "assessment-ai", Date.now(), 60 * minute, 20, 10));
}

function recordLimitedAction(identity: string, scope: string, now: number, interval: number, perIdentity: number, perMinute: number) {
  const connection = db();
  const endOfWindow = (interval: number) => (Math.floor(now / interval) + 1) * interval;
  const identityEntry = [`${scope}:${hash(identity)}`, endOfWindow(interval)] as const;
  const totalEntry = [`${scope}:total`, endOfWindow(minute)] as const;
  const record = connection.prepare(`
    INSERT INTO email_send_limits (limit_key, window_end, attempts) VALUES (?, ?, 1)
    ON CONFLICT(limit_key, window_end) DO UPDATE SET attempts = email_send_limits.attempts + 1
    WHERE email_send_limits.attempts < ?
    RETURNING attempts
  `);
  connection.exec("BEGIN IMMEDIATE");
  try {
    connection.prepare("DELETE FROM email_send_limits WHERE window_end <= ?").run(now);
    const mailbox = record.get(...identityEntry, perIdentity);
    const total = mailbox && record.get(...totalEntry, perMinute);
    connection.exec(total ? "COMMIT" : "ROLLBACK");
    return total ? [identityEntry, totalEntry] : null;
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
}

export function allowExperience(email:string, scope:"register"|"upload"|"save") {
  return Boolean(recordLimitedAction(email,"experience-"+scope,Date.now(),60000,scope==="upload"?50:24,3000));
}

export function allowEmailRetry(tokenHash: string) {
  db().prepare(`
    UPDATE registrations SET requested_at = NULL, verification_hash = NULL, verification_expires_at = NULL, pending_password_hash = NULL
    WHERE verification_hash = ? AND (verified_at IS NULL OR pending_password_hash IS NOT NULL)
  `).run(tokenHash);
}

export function confirmRegistration(token: string, mode: DeliveryMode, passwordHash: string, consentAccepted: boolean) {
  const tokenHash = hash(token);
  const now = Date.now();
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const confirmed = connection.prepare(`
      UPDATE registrations SET
        verified_at = COALESCE(verified_at, ?),
        password_hash = ?,
        pending_password_hash = NULL,
        consent_version = COALESCE(consent_version, ?),
        consented_at = COALESCE(consented_at, ?)
      WHERE verification_hash = ? AND delivery_mode = ?
        AND password_hash IS NULL AND verification_expires_at > ?
        AND locked_at IS NULL AND (consent_version IS NOT NULL OR ? = 1)
        AND NOT EXISTS (
          SELECT 1 FROM registrations AS other WHERE other.student_id=registrations.student_id
            AND registrations.student_id<>'' AND other.delivery_mode=registrations.delivery_mode
            AND other.verified_at IS NOT NULL AND other.deleted_at IS NULL AND other.email<>registrations.email
        )
      RETURNING email, consent_version, consented_at
    `).get(now, passwordHash, registrationPolicyVersion, now, tokenHash, mode, now, consentAccepted ? 1 : 0);
    if (confirmed?.consent_version && confirmed.consented_at != null) {
      connection.prepare("INSERT INTO registration_consents(email, delivery_mode, policy_version, consented_at, confirmed_at) VALUES (?,?,?,?,?)")
        .run(confirmed.email, mode, confirmed.consent_version, confirmed.consented_at, now);
    }
    connection.exec("COMMIT");
    if (confirmed) return "verified";
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
  return "invalid";
}

export function hasVerificationReceipt(token: string | undefined, mode: DeliveryMode) {
  return Boolean(token && /^[a-f0-9]{64}$/.test(token) && db().prepare(`
    SELECT 1 FROM registrations WHERE verification_hash = ? AND delivery_mode = ? AND verified_at IS NOT NULL
      AND password_hash IS NOT NULL AND verification_expires_at > ? AND locked_at IS NULL
  `).get(hash(token), mode, Date.now()));
}

export function registrationActivation(token: string, mode: DeliveryMode) {
  const row = db().prepare(`
    SELECT consent_version, pending_password_hash, verification_expires_at FROM registrations
    WHERE verification_hash = ? AND delivery_mode = ? AND password_hash IS NULL AND locked_at IS NULL
  `).get(hash(token), mode);
  if (!row) return { status: "invalid" } as const;
  if (Number(row.verification_expires_at) <= Date.now()) return { status: "expired" } as const;
  return { status: "pending", needsConsent: row.consent_version === null,
    passwordHash: typeof row.pending_password_hash === "string" ? row.pending_password_hash : undefined } as const;
}

const verifiedRegistrationFilter = "verified_at IS NOT NULL AND delivery_mode = ? AND deleted_at IS NULL";

export function participantSearch(connection: TechFestDatabase, fields: string, query: string) {
  const term = foldParticipantSearch(query.trim()).replace(/[!%_]/g, "!$&");
  if (!term) return { condition: "", parameters: [] };
  const folded = connection instanceof PostgresDatabase
    ? `lower(translate(regexp_replace(normalize(${fields}, NFD), '[\u0300-\u036f]', '', 'g'), 'Đđ', 'dd'))`
    : `fold_participant_search(${fields})`;
  return { condition: `${folded} LIKE ? ESCAPE '!'`, parameters: [`%${term}%`] };
}

export type DirectoryScope = { actor: string; limited: boolean };

export function participantFilter(scope?: DirectoryScope) {
  if (!scope) return {sql:"",args:[]};
  const sql = " AND NOT EXISTS (SELECT 1 FROM ops_audit log WHERE log.action='participants.invite' AND log.role='administrator' AND log.target=registrations.email)";
  if (!scope.limited) return {sql,args:[]};
  return {sql:sql+` AND (EXISTS (SELECT 1 FROM ops_audit log WHERE log.action='participants.invite' AND log.actor=? AND log.target=registrations.email)
    OR EXISTS (SELECT 1 FROM ops_school_members m JOIN ops_staff s ON s.id=? WHERE m.email=registrations.email
      AND (m.school_id=s.scope OR EXISTS(SELECT 1 FROM ops_zone_schools z WHERE z.zone_id=s.scope AND z.school_id=m.school_id)
        OR EXISTS(SELECT 1 FROM ops_audit a WHERE a.actor=s.id AND a.action='schools.school' AND a.target=m.school_id))))`,
    args:[scope.actor,scope.actor]};
}

function verifiedRegistrationSearch(connection: TechFestDatabase, query: string, scope?: DirectoryScope) {
  const fields = `last_name || ' ' || first_name || ' ' || email || ' ' || student_id || ' ' || phone ||
    CASE WHEN phone LIKE '+84%' THEN ' 0' || substr(phone, 4) ELSE '' END`;
  const { condition, parameters } = participantSearch(connection, fields, query);
  const access = participantFilter(scope);
  return { where: (condition ? `${verifiedRegistrationFilter} AND ${condition}` : verifiedRegistrationFilter) + access.sql, parameters:[...parameters,...access.args] };
}

export function countVerified(mode: DeliveryMode, query = "", scope?: DirectoryScope) {
  const connection = db();
  const { where, parameters } = verifiedRegistrationSearch(connection, query, scope);
  return Number(connection.prepare(`SELECT COUNT(*) AS total FROM registrations WHERE ${where}`).get(mode, ...parameters)?.total ?? 0);
}

export function listVerified(mode: DeliveryMode, limit: number, offset: number, query = "", scope?: DirectoryScope) {
  const connection = db();
  const { where, parameters } = verifiedRegistrationSearch(connection, query, scope);
  return connection.prepare(`
    SELECT email, first_name AS "firstName", last_name AS "lastName", birth_date AS "birthDate",
      phone, student_id AS "studentId", verified_at AS "verifiedAt", locked_at AS "lockedAt",
      CASE WHEN EXISTS (SELECT 1 FROM google_participants g WHERE g.email = registrations.email)
        THEN 1 ELSE 0 END AS "googleLinked"
    FROM registrations WHERE ${where}
    ORDER BY verified_at DESC, email
    LIMIT ? OFFSET ?
  `).all(mode, ...parameters, limit, offset) as unknown as (Registration & { verifiedAt: number; lockedAt: number | null; googleLinked: 0 | 1 })[];
}

export function allowAdminReset(phone:string) {
  return Boolean(recordLimitedAction(phone,"admin-sms-reset",Date.now(),5 * minute,10,40));
}

export function recordAdminLoginAttempt(username: string) {
  return Boolean(recordLimitedAction(username.toLowerCase(), "admin-login", Date.now(), 5 * minute, 12, 60));
}

export type AdminSessionKind = "administrator" | "super";

export function ownerSettings() {
  return db().prepare("SELECT label,password_hash,totp_secret FROM admin_owner_settings WHERE id='administrator'").get() as
    {label:string;password_hash:string|null;totp_secret:string|null}|undefined;
}

export function adminCredentials(kind: AdminSessionKind) {
  if (kind==="administrator") {
    const saved=ownerSettings();
    return {username:ownerUsername, passwordHash:saved?.password_hash ?? process.env.OWNER_PASSWORD_HASH, password:undefined,
      totpSecret:saved?.totp_secret ?? (process.env.OWNER_USERNAME?.toUpperCase()===ownerUsername ? process.env.OWNER_TOTP_SECRET : undefined)};
  }
  return { username: process.env.ADMIN_USERNAME, passwordHash: process.env.ADMIN_PASSWORD_HASH, password: process.env.ADMIN_PASSWORD, totpSecret: process.env.ADMIN_TOTP_SECRET };
}

export function startAdminSession(kind: AdminSessionKind) {
  const token = newToken();
  db().prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").run(Date.now());
  db().prepare("INSERT INTO admin_sessions (token_hash, expires_at, credential_version) VALUES (?, ?, ?)")
    .run(hash(token), Date.now() + sessionDuration, adminCredentialVersion(kind));
  return token;
}

export function ownerAuthenticator(credentials=adminCredentials("administrator")) {
  if(credentials.totpSecret) {
    const configured=normalizeTotpSecret(credentials.totpSecret);
    if(configured) return configured;
  }
  return db().prepare("SELECT secret FROM admin_authenticators WHERE email=?").get(administratorEmail)?.secret as string|undefined;
}

function adminCredentialVersion(kind: AdminSessionKind) {
  if (kind === "administrator") {
    const credentials=adminCredentials(kind);
    const key=ownerAuthenticator(credentials);
    if(key) return hash(JSON.stringify(["owner-super-password-totp",key,credentials.passwordHash]));
    return hash(JSON.stringify(["owner-super-pending-totp",credentials.passwordHash]));
  }
  const { username, passwordHash, password, totpSecret } = adminCredentials(kind);
  const credentials = ["password-totp",username, passwordHash || password, totpSecret, process.env.APP_URL];
  return hash(JSON.stringify(credentials));
}

export function adminSessionKind(token: string): AdminSessionKind | undefined {
  if (!/^[a-f0-9]{64}$/.test(token)) return;
  const session = db().prepare("SELECT credential_version FROM admin_sessions WHERE token_hash = ? AND expires_at > ?")
    .get(hash(token), Date.now());
  if (!session) return;
  if (session.credential_version === adminCredentialVersion("administrator")) return "administrator";
  if (adminCredentials("super").totpSecret && session.credential_version === adminCredentialVersion("super")) return "super";
}

export function revokeAdminSessions(kind: AdminSessionKind) {
  db().prepare("DELETE FROM admin_sessions WHERE credential_version = ?").run(adminCredentialVersion(kind));
}

export function endAdminSession(token?: string) {
  if (token) db().prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(hash(token));
}

export function participantEmailExists(email: string) {
  return Boolean(db().prepare("SELECT 1 FROM registrations WHERE email = ? AND deleted_at IS NULL").get(email));
}

export function participantPassword(email: string, mode: DeliveryMode) {
  const row = db().prepare(`
    SELECT password_hash FROM registrations WHERE email = ? AND delivery_mode = ? AND verified_at IS NOT NULL AND locked_at IS NULL
  `).get(email, mode);
  return typeof row?.password_hash === "string" ? row.password_hash : undefined;
}

export function allowParticipantPasswordResetRequest(email: string, mode: DeliveryMode) {
  return Boolean(recordLimitedAction(email, `password-reset-request:${mode}`, Date.now(), 60 * minute, 5, 30));
}

export function prepareParticipantPasswordReset(email: string, mode: DeliveryMode) {
  const now = Date.now();
  if (!participantPassword(email, mode)) return;
  if (!recordLimitedAction(email, `password-reset-mail:${mode}`, now, 60 * minute, 3, 30)) return;

  const connection = db();
  const token = newToken();
  const tokenHash = hash(token);
  connection.prepare("DELETE FROM participant_password_resets WHERE expires_at <= ?").run(now);
  const saved = connection.prepare(`
    INSERT INTO participant_password_resets (token_hash, email, delivery_mode, expires_at)
    SELECT ?, email, delivery_mode, ? FROM registrations
    WHERE email = ? AND delivery_mode = ? AND verified_at IS NOT NULL AND password_hash IS NOT NULL AND locked_at IS NULL
  `).run(tokenHash, now + passwordResetDuration, email, mode);
  if (saved.changes) return { token, tokenHash };
}

export function discardParticipantPasswordReset(tokenHash: string) {
  db().prepare("DELETE FROM participant_password_resets WHERE token_hash = ?").run(tokenHash);
}

export function hasParticipantPasswordReset(token: string, mode: DeliveryMode) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  return Boolean(db().prepare(`
    SELECT 1 FROM participant_password_resets p JOIN registrations r ON r.email = p.email AND r.delivery_mode = p.delivery_mode
    WHERE p.token_hash = ? AND p.delivery_mode = ? AND p.expires_at > ?
      AND r.verified_at IS NOT NULL AND r.password_hash IS NOT NULL AND r.locked_at IS NULL
  `).get(hash(token), mode, Date.now()));
}

export function allowParticipantPasswordReset(token: string, mode: DeliveryMode) {
  return Boolean(recordLimitedAction(token, `password-reset-confirmation:${mode}`, Date.now(), minute, 5, 60));
}

export function completeParticipantPasswordReset(token: string, mode: DeliveryMode, passwordHash: string) {
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const account = connection.prepare(`
      UPDATE registrations SET password_hash = ?
      WHERE email = (SELECT email FROM participant_password_resets WHERE token_hash = ? AND delivery_mode = ? AND expires_at > ?)
        AND delivery_mode = ? AND verified_at IS NOT NULL AND password_hash IS NOT NULL AND locked_at IS NULL
      RETURNING email
    `).get(passwordHash, hash(token), mode, Date.now(), mode);
    if (typeof account?.email === "string") {
      connection.prepare("DELETE FROM participant_password_resets WHERE email = ? AND delivery_mode = ?").run(account.email, mode);
      connection.prepare("DELETE FROM participant_sessions WHERE email = ? AND delivery_mode = ?").run(account.email, mode);
    }
    connection.exec("COMMIT");
    return Boolean(account);
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
}

export function participantSessionHash(token: string) {
  return hash(JSON.stringify(["google-participant-v1", process.env.GOOGLE_CLIENT_ID?.trim(), token]));
}

function provisionParticipant(email: string, mode: DeliveryMode) {
  const connection = db();
  const record = connection.prepare("SELECT delivery_mode, locked_at, deleted_at, verified_at, consent_version FROM registrations WHERE email=?").get(email);
  if (record && (record.delivery_mode !== mode || record.locked_at !== null || record.deleted_at !== null)) return false;
  if (record?.verified_at != null && record?.consent_version) return true;
  const now = Date.now();
  connection.prepare(`INSERT INTO registrations
    (email, first_name, last_name, birth_date, phone, student_id, delivery_mode, verified_at, consent_version, consented_at)
    VALUES (?, '', '', '', '', '', ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET verified_at=COALESCE(registrations.verified_at, excluded.verified_at),
      consent_version=excluded.consent_version, consented_at=excluded.consented_at,
      verification_hash=NULL, verification_expires_at=NULL, pending_password_hash=NULL`)
    .run(email, mode, now, registrationPolicyVersion, now);
  connection.prepare(`INSERT INTO registration_consents(email, delivery_mode, policy_version, consented_at, confirmed_at)
    VALUES (?,?,?,?,?)`).run(email, mode, registrationPolicyVersion, now, now);
  return true;
}

export function googleParticipantLogin(identity: GoogleIdentity, mode: DeliveryMode) {
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const existing = connection.prepare("SELECT email FROM google_participants WHERE subject=?").get(identity.subject);
    const email = typeof existing?.email === "string" ? existing.email : identity.email;
    if (!existing && (connection.prepare("SELECT 1 FROM google_participants WHERE email=?").get(email) ||
      connection.prepare("SELECT 1 FROM microsoft_participants WHERE email=?").get(email))) return;
    if (!provisionParticipant(email, mode)) return;
    if (!existing) connection.prepare("INSERT INTO google_participants (subject,email) VALUES (?,?)").run(identity.subject, email);
    const token = startParticipantSession(email, mode, { googleSubject: identity.subject });
    if (!token) return;
    connection.exec("COMMIT");
    return token;
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}

export function startParticipantSession(email: string, mode: DeliveryMode, proof: { googleSubject: string } | { sessionToken: string }) {
  if (!process.env.GOOGLE_CLIENT_ID?.trim()) return;
  const token = newToken();
  const now = Date.now();
  const subject = "googleSubject" in proof ? proof.googleSubject : null;
  const priorTokenHash = "sessionToken" in proof ? participantSessionHash(proof.sessionToken) : null;
  db().prepare("DELETE FROM participant_sessions WHERE expires_at <= ?").run(now);
  const result = db().prepare(`
    INSERT INTO participant_sessions
    SELECT ?, email, delivery_mode, ? FROM registrations
    WHERE email = ? AND delivery_mode = ? AND verified_at IS NOT NULL AND locked_at IS NULL AND deleted_at IS NULL
      AND EXISTS (SELECT 1 FROM google_participants a WHERE a.email=registrations.email AND (a.subject=? OR ?=0))
      AND (?=1 OR EXISTS (
        SELECT 1 FROM participant_sessions s WHERE s.token_hash = ? AND s.expires_at > ?
          AND s.email = registrations.email AND s.delivery_mode = registrations.delivery_mode
      ))
  `).run(participantSessionHash(token), now + sessionDuration, email, mode, subject ?? "", Number(Boolean(subject)), Number(Boolean(subject)), priorTokenHash, now);
  return result.changes ? token : undefined;
}

export function participantForSession(token: string | undefined, mode: DeliveryMode) {
  if (!process.env.GOOGLE_CLIENT_ID?.trim() || !token || !/^[a-f0-9]{64}$/.test(token)) return undefined;
  return db().prepare(`
    SELECT r.first_name AS "firstName", r.last_name AS "lastName", r.email, r.student_id AS "studentId",
      r.birth_date AS "birthDate", r.phone
    FROM participant_sessions s JOIN registrations r ON r.email = s.email AND r.delivery_mode = s.delivery_mode
    WHERE s.token_hash = ? AND s.delivery_mode = ? AND s.expires_at > ?
      AND r.verified_at IS NOT NULL AND r.locked_at IS NULL AND r.deleted_at IS NULL
      AND EXISTS (SELECT 1 FROM google_participants a WHERE a.email=r.email)
  `).get(participantSessionHash(token), mode, Date.now()) as Registration | undefined;
}

export function endParticipantSession(token?: string) {
  if (token) db().prepare("DELETE FROM participant_sessions WHERE token_hash = ?").run(participantSessionHash(token));
}

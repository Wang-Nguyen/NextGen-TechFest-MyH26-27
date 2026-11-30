import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { registrationPolicyVersion, verificationDuration, type DeliveryMode, type Registration } from "./registration";

const globals = globalThis as typeof globalThis & { techfestDb?: DatabaseSync };
const minute = 60_000;
export const sessionDuration = 8 * 60 * minute;
export const adminCookieName = "techfest_admin_v2";
export const participantCookieName = "techfest_participant_v2";
export const legacyParticipantCookieName = "techfest_participant";
export const verificationReceiptCookie = "techfest_verification";
export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const newToken = () => randomBytes(32).toString("hex");

export function db() {
  if (globals.techfestDb) return globals.techfestDb;
  const path = resolve(/* turbopackIgnore: true */ process.env.DATABASE_PATH || ".data/techfest.sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const connection = new DatabaseSync(path);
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

    CREATE TABLE IF NOT EXISTS admin_login_limits (
      bucket INTEGER PRIMARY KEY,
      attempts INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS participant_sessions (
      token_hash TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL,
      delivery_mode TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;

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
      connection.exec("ALTER TABLE registrations ADD COLUMN consented_at INTEGER");
    }
    if (!columns.some(column => column.name === "locked_at")) {
      connection.exec("ALTER TABLE registrations ADD COLUMN locked_at INTEGER");
    }
    const adminColumns = connection.prepare("PRAGMA table_info(admin_sessions)").all();
    if (!adminColumns.some(column => column.name === "credential_version")) {
      connection.exec("ALTER TABLE admin_sessions ADD COLUMN credential_version TEXT");
    }
    connection.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS verified_nonempty_student_by_delivery
        ON registrations(student_id, delivery_mode) WHERE verified_at IS NOT NULL AND student_id <> '';
      DROP INDEX IF EXISTS verified_student_by_delivery;
      COMMIT;
    `);
  } catch (error) {
    connection.exec("ROLLBACK");
    connection.close();
    throw error;
  }
  globals.techfestDb = connection;
  return connection;
}

export function prepareVerification(data: Registration, mode: DeliveryMode, passwordHash: string, source: "self" | "admin" = "self") {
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
      SELECT 1 FROM registrations WHERE student_id <> '' AND student_id = ? AND delivery_mode = ? AND verified_at IS NOT NULL AND email <> ?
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
    WHERE registrations.locked_at IS NULL
      AND (registrations.delivery_mode <> 'smtp' OR excluded.delivery_mode = 'smtp')
      AND (? OR (registrations.delivery_mode = excluded.delivery_mode AND registrations.verified_at IS NULL AND registrations.consent_version IS NULL))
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

function recordLimitedAction(identity: string, scope: string, now: number, interval: number, perIdentity: number, perMinute: number) {
  const connection = db();
  const endOfWindow = (interval: number) => (Math.floor(now / interval) + 1) * interval;
  const identityEntry = [`${scope}:${hash(identity)}`, endOfWindow(interval)] as const;
  const totalEntry = [`${scope}:total`, endOfWindow(minute)] as const;
  const record = connection.prepare(`
    INSERT INTO email_send_limits (limit_key, window_end, attempts) VALUES (?, ?, 1)
    ON CONFLICT(limit_key, window_end) DO UPDATE SET attempts = attempts + 1
    WHERE attempts < ?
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

export function allowEmailRetry(tokenHash: string) {
  db().prepare(`
    UPDATE registrations SET requested_at = NULL, verification_hash = NULL, verification_expires_at = NULL, pending_password_hash = NULL
    WHERE verification_hash = ? AND (verified_at IS NULL OR pending_password_hash IS NOT NULL)
  `).run(tokenHash);
}

export function confirmRegistration(token: string, mode: DeliveryMode, consentAccepted = false) {
  const tokenHash = hash(token);
  const now = Date.now();
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const confirmed = connection.prepare(`
      UPDATE OR IGNORE registrations SET
        verified_at = COALESCE(verified_at, ?),
        password_hash = COALESCE(pending_password_hash, password_hash),
        pending_password_hash = NULL,
        consent_version = COALESCE(consent_version, ?),
        consented_at = COALESCE(consented_at, ?)
      WHERE verification_hash = ? AND delivery_mode = ?
        AND (verified_at IS NULL OR pending_password_hash IS NOT NULL) AND verification_expires_at > ?
        AND locked_at IS NULL AND (consent_version IS NOT NULL OR ?)
      RETURNING email, consent_version, consented_at
    `).get(now, registrationPolicyVersion, now, tokenHash, mode, now, consentAccepted ? 1 : 0);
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
  const current = connection.prepare(`
    SELECT verified_at, verification_expires_at, consent_version FROM registrations
    WHERE verification_hash = ? AND delivery_mode = ? AND locked_at IS NULL
  `).get(tokenHash, mode);
  if (!current) return "invalid";
  if (Number(current.verification_expires_at) <= now) return "expired";
  if (!consentAccepted && !current.verified_at && !current.consent_version) return "consent";
  return current.verified_at === null ? "invalid" : "verified";
}

export function hasVerificationReceipt(token: string | undefined, mode: DeliveryMode) {
  return Boolean(token && /^[a-f0-9]{64}$/.test(token) && db().prepare(`
    SELECT 1 FROM registrations WHERE verification_hash = ? AND delivery_mode = ? AND verified_at IS NOT NULL AND locked_at IS NULL
  `).get(hash(token), mode));
}

export function registrationNeedsConsent(token: string, mode: DeliveryMode) {
  return Boolean(db().prepare(`
    SELECT 1 FROM registrations WHERE verification_hash = ? AND delivery_mode = ? AND verified_at IS NULL
    AND locked_at IS NULL AND consent_version IS NULL AND verification_expires_at > ?
  `).get(hash(token), mode, Date.now()));
}

export function listVerified(mode: DeliveryMode) {
  return db().prepare(`
    SELECT email, first_name AS firstName, last_name AS lastName, birth_date AS birthDate,
      phone, student_id AS studentId, verified_at AS verifiedAt, locked_at AS lockedAt
    FROM registrations WHERE verified_at IS NOT NULL AND delivery_mode = ?
    ORDER BY verified_at DESC, email
  `).all(mode) as unknown as (Registration & { verifiedAt: number; lockedAt: number | null })[];
}

export function recordAdminLoginAttempt() {
  const bucket = Math.floor(Date.now() / (5 * minute));
  db().prepare("DELETE FROM admin_login_limits WHERE bucket < ?").run(bucket);
  const row = db().prepare(`
    INSERT INTO admin_login_limits (bucket, attempts) VALUES (?, 1)
    ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1
    RETURNING attempts
  `).get(bucket);
  return Number(row?.attempts) <= 15;
}

export type AdminSessionKind = "administrator" | "super";

export function adminCredentials(kind: AdminSessionKind) {
  return kind === "administrator"
    ? { username: process.env.OWNER_USERNAME, passwordHash: process.env.OWNER_PASSWORD_HASH, password: undefined, totpSecret: process.env.OWNER_TOTP_SECRET }
    : { username: process.env.ADMIN_USERNAME, passwordHash: process.env.ADMIN_PASSWORD_HASH, password: process.env.ADMIN_PASSWORD, totpSecret: process.env.ADMIN_TOTP_SECRET };
}

export function startAdminSession(kind: AdminSessionKind) {
  const token = newToken();
  db().prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").run(Date.now());
  db().prepare("INSERT INTO admin_sessions (token_hash, expires_at, credential_version) VALUES (?, ?, ?)")
    .run(hash(token), Date.now() + sessionDuration, adminCredentialVersion(kind));
  return token;
}

function adminCredentialVersion(kind: AdminSessionKind) {
  const { username, passwordHash, password, totpSecret } = adminCredentials(kind);
  const credentials = [username, passwordHash || password, totpSecret, process.env.APP_URL];
  if (kind === "administrator") credentials.unshift(kind);
  return hash(JSON.stringify(credentials));
}

export function adminSessionKind(token: string): AdminSessionKind | undefined {
  if (!/^[a-f0-9]{64}$/.test(token)) return;
  const session = db().prepare("SELECT credential_version FROM admin_sessions WHERE token_hash = ? AND expires_at > ?")
    .get(hash(token), Date.now());
  if (!session) return;
  for (const kind of ["administrator", "super"] as const) {
    const { username, passwordHash, password } = adminCredentials(kind);
    if (username && (passwordHash || password) && session.credential_version === adminCredentialVersion(kind)) return kind;
  }
}

export function revokeAdminSessions(kind: AdminSessionKind) {
  db().prepare("DELETE FROM admin_sessions WHERE credential_version = ?").run(adminCredentialVersion(kind));
}

export function endAdminSession(token?: string) {
  if (token) db().prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(hash(token));
}

export function participantPassword(email: string, mode: DeliveryMode) {
  const row = db().prepare(`
    SELECT password_hash FROM registrations WHERE email = ? AND delivery_mode = ? AND verified_at IS NOT NULL AND locked_at IS NULL
  `).get(email, mode);
  return typeof row?.password_hash === "string" ? row.password_hash : undefined;
}

export function startParticipantSession(email: string, mode: DeliveryMode) {
  const token = newToken();
  db().prepare("DELETE FROM participant_sessions WHERE expires_at <= ?").run(Date.now());
  const result = db().prepare(`
    INSERT INTO participant_sessions
    SELECT ?, email, delivery_mode, ? FROM registrations
    WHERE email = ? AND delivery_mode = ? AND verified_at IS NOT NULL AND password_hash IS NOT NULL AND locked_at IS NULL
  `).run(hash(token), Date.now() + sessionDuration, email, mode);
  return result.changes ? token : undefined;
}

export function participantForSession(token: string | undefined, mode: DeliveryMode) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return undefined;
  return db().prepare(`
    SELECT r.first_name AS firstName, r.last_name AS lastName, r.email, r.student_id AS studentId
    FROM participant_sessions s JOIN registrations r ON r.email = s.email AND r.delivery_mode = s.delivery_mode
    WHERE s.token_hash = ? AND s.delivery_mode = ? AND s.expires_at > ?
      AND r.verified_at IS NOT NULL AND r.password_hash IS NOT NULL AND r.locked_at IS NULL
  `).get(hash(token), mode, Date.now()) as Pick<Registration, "firstName" | "lastName" | "email" | "studentId"> | undefined;
}

export function endParticipantSession(token?: string) {
  if (token) db().prepare("DELETE FROM participant_sessions WHERE token_hash = ?").run(hash(token));
}

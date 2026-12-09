import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";
import { db, hash, newToken } from "./store";
import { totpTick } from "./totp";

export type AuthenticatorState = {
  step?: "email" | "setup" | "otp";
  message?: string;
  recovery?: boolean;
  setup?: { qr: string; secret: string; recoveryCodes: string[] };
};

export const challengeDuration = 10 * 60_000;
export const adminChallengeCookie = "techfest_admin_authenticator";
export const participantChallengeCookie = "techfest_participant_authenticator";

type Enrollment = { secret: string; recoveryCodes: string[] };
export type Challenge = {
  type: "participant" | "staff" | "administrator" | "super";
  id: string;
  name: string;
  proof: string;
  schoolAccount?: string;
  mailPreview?: boolean;
  emailProof?: string;
  enrollment?: Enrollment;
};

function encryptionKey() {
  const configured = process.env.AUTHENTICATOR_ENCRYPTION_KEY;
  if (configured && /^[a-f0-9]{64}$/i.test(configured)) return Buffer.from(configured, "hex");
  if (process.env.NODE_ENV === "production") throw new Error("Authenticator encryption key is required.");
  return Buffer.from(hash("TechFest local development Authenticator key"), "hex");
}

function seal(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(part => part.toString("hex")).join(".");
}

function unseal(value: string) {
  const [iv, tag, data] = value.split(".").map(part => Buffer.from(part, "hex"));
  const cipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data), cipher.final()]).toString("utf8");
}

export function beginAuthenticatorChallenge(challenge: Challenge, previous?: string, emailCode?: string) {
  const connection = db();
  const token = newToken();
  const now = Date.now();
  connection.prepare("DELETE FROM authenticator_challenges WHERE expires_at<=? OR token_hash=?")
    .run(now, previous ? hash(previous) : "");
  const data = emailCode ? { ...challenge, emailProof: hash(token + emailCode) } : challenge;
  connection.prepare("INSERT INTO authenticator_challenges(token_hash,payload,expires_at) VALUES(?,?,?)")
    .run(hash(token), seal(JSON.stringify(data)), now + challengeDuration);
  return token;
}

export function readAuthenticatorChallenge(token: string | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return;
  const tokenHash = hash(token);
  const row = db().prepare("SELECT payload FROM authenticator_challenges WHERE token_hash=? AND expires_at>?")
    .get(tokenHash, Date.now());
  if (typeof row?.payload !== "string") return;
  return { tokenHash, payload: row.payload, data: JSON.parse(unseal(row.payload)) as Challenge };
}

type ActiveChallenge = NonNullable<ReturnType<typeof readAuthenticatorChallenge>>;

export function matchesAuthenticatorEmail(challenge: ActiveChallenge, token: string, code: unknown) {
  const proof = challenge.data.emailProof;
  return proof && typeof code === "string" && /^\d{6}$/.test(code) &&
    timingSafeEqual(Buffer.from(proof, "hex"), Buffer.from(hash(token + code), "hex"));
}

export function authenticatorEnrollment(): Enrollment {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const secret = Array.from(randomBytes(32), byte => alphabet[byte & 31]).join("");
  const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(8).toString("hex").toUpperCase());
  return { secret, recoveryCodes };
}

export function enableAuthenticatorSetup(challenge: ActiveChallenge) {
  const enrollment = authenticatorEnrollment();
  const payload = seal(JSON.stringify({ ...challenge.data, emailProof: undefined, enrollment }));
  const changed = db().prepare("UPDATE authenticator_challenges SET payload=? WHERE token_hash=? AND payload=? AND expires_at>?")
    .run(payload, challenge.tokenHash, challenge.payload, Date.now()).changes;
  return changed ? enrollment : undefined;
}

function factorLocation(data: Challenge) {
  return data.type === "participant" ? ["participant_authenticators", "email"] :
    ["staff_authenticators", "staff_id"];
}

export function hasAuthenticator(data: Challenge) {
  const [table, key] = factorLocation(data);
  return Boolean(db().prepare(`SELECT 1 FROM ${table} WHERE ${key}=?`).get(data.id));
}

function redeemStoredAuthenticator(challenge: Challenge, code: string) {
  const [table, key] = factorLocation(challenge);
  const connection = db();
  if (challenge.enrollment) {
    const { secret, recoveryCodes } = challenge.enrollment;
    const tick = totpTick(secret, code);
    if (tick === undefined) return false;
    return Boolean(connection.prepare(`INSERT INTO ${table}(${key},secret,last_tick,recovery_codes)
      VALUES(?,?,?,?) ON CONFLICT(${key}) DO NOTHING`)
      .run(challenge.id, seal(secret), tick, JSON.stringify(recoveryCodes.map(hash))).changes);
  }
  const row = connection.prepare(`SELECT secret,recovery_codes FROM ${table} WHERE ${key}=?`).get(challenge.id);
  if (typeof row?.secret !== "string" || typeof row.recovery_codes !== "string") return false;
  if (/^\d{6}$/.test(code)) {
    const tick = totpTick(unseal(row.secret), code);
    return tick !== undefined && Boolean(connection.prepare(`UPDATE ${table} SET last_tick=? WHERE ${key}=? AND last_tick<?`)
      .run(tick, challenge.id, tick).changes);
  }
  if (!/^[A-F0-9]{16}$/i.test(code)) return false;
  const used = hash(code.toUpperCase());
  const codes = JSON.parse(row.recovery_codes) as string[];
  return codes.includes(used) && Boolean(connection.prepare(`UPDATE ${table} SET recovery_codes=? WHERE ${key}=?`)
    .run(JSON.stringify(codes.filter(candidate => candidate !== used)), challenge.id).changes);
}

export function completeAuthenticatorChallenge(challenge: ActiveChallenge, code: unknown, redeemLegacy?: (code: string) => boolean) {
  if (typeof code !== "string" || challenge.data.emailProof) return false;
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const consumed = connection.prepare("DELETE FROM authenticator_challenges WHERE token_hash=? AND payload=? AND expires_at>?")
      .run(challenge.tokenHash, challenge.payload, Date.now()).changes;
    if (!consumed || !(redeemLegacy ? redeemLegacy(code) : redeemStoredAuthenticator(challenge.data, code.trim()))) return false;
    connection.exec("COMMIT");
    return true;
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}

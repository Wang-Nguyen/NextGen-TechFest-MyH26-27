import { cookies } from "next/headers";
import { verificationMode } from "./mail";
import { verificationDuration, type DeliveryMode, type Registration } from "./registration";
import { db, hash, legacyParticipantCookieName, newToken, participantCookieName, participantForSession, participantPassword } from "./store";

export type ProfileGender = "male" | "female" | "";
export type ProfileDetails = Omit<Registration, "email"> & { gender: ProfileGender; avatarAt: number | null };

export async function profileSession() {
  const jar = await cookies();
  const token = (jar.get(participantCookieName) ?? jar.get(legacyParticipantCookieName))?.value;
  const mode = verificationMode();
  const participant = participantForSession(token, mode);
  return token && participant ? { token, mode, email: participant.email } : null;
}

type ProfileSession = NonNullable<Awaited<ReturnType<typeof profileSession>>>;

export function participantProfile(email: string, mode: DeliveryMode) {
  return db().prepare(`
    SELECT r.first_name AS "firstName", r.last_name AS "lastName", r.birth_date AS "birthDate", r.phone,
      r.student_id AS "studentId", COALESCE(p.gender, '') AS gender, p.avatar_at AS "avatarAt"
    FROM registrations r LEFT JOIN participant_profiles p ON p.email=r.email
    WHERE r.email=? AND r.delivery_mode=? AND r.verified_at IS NOT NULL AND r.locked_at IS NULL AND r.deleted_at IS NULL
  `).get(email, mode) as ProfileDetails | undefined;
}

export function participantAvatar(email: string) {
  const avatar = db().prepare("SELECT avatar FROM participant_profiles WHERE email=?").get(email)?.avatar;
  return avatar instanceof Uint8Array ? avatar : undefined;
}

export function saveParticipantProfile(session: ProfileSession, data: Omit<ProfileDetails, "avatarAt">, avatar: Uint8Array | null | undefined) {
  const { email, mode, token } = session;
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    if (participantForSession(token, mode)?.email !== email) return "session-ended";
    if (data.studentId && connection.prepare(`SELECT 1 FROM registrations WHERE student_id=? AND delivery_mode=?
      AND verified_at IS NOT NULL AND deleted_at IS NULL AND email<>?`).get(data.studentId, mode, email)) return "student-id-in-use";

    connection.prepare(`UPDATE registrations SET first_name=?, last_name=?, birth_date=?, phone=?, student_id=? WHERE email=?`)
      .run(data.firstName, data.lastName, data.birthDate, data.phone, data.studentId, email);
    connection.prepare(`
      INSERT INTO participant_profiles(email,gender,avatar,avatar_at) VALUES (?,?,?,?)
      ON CONFLICT(email) DO UPDATE SET gender=excluded.gender,
        avatar=CASE WHEN ?=1 THEN excluded.avatar ELSE participant_profiles.avatar END,
        avatar_at=CASE WHEN ?=1 THEN excluded.avatar_at ELSE participant_profiles.avatar_at END
    `).run(email, data.gender || null, avatar ?? null, avatar ? Date.now() : null, avatar === undefined ? 0 : 1, avatar === undefined ? 0 : 1);
    connection.exec("COMMIT");
    return "saved";
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}

export function beginParticipantEmailChange(session: ProfileSession, newEmail: string, currentPasswordHash: string) {
  const { email, mode, token } = session;
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    if (participantForSession(token, mode)?.email !== email || participantPassword(email, mode) !== currentPasswordHash) return null;
    if (connection.prepare("SELECT 1 FROM registrations WHERE email=?").get(newEmail)) return "email-in-use";
    const now = Date.now();
    const changeToken = newToken();
    const tokenHash = hash(changeToken);
    connection.prepare("DELETE FROM participant_email_changes WHERE expires_at<=?").run(now);
    connection.prepare(`INSERT INTO participant_email_changes(email,new_email,token_hash,session_hash,expires_at) VALUES (?,?,?,?,?)
      ON CONFLICT(email) DO UPDATE SET new_email=excluded.new_email, token_hash=excluded.token_hash,
        session_hash=excluded.session_hash, expires_at=excluded.expires_at`)
      .run(email, newEmail, tokenHash, hash(token), now + verificationDuration);
    connection.exec("COMMIT");
    return { token: changeToken, tokenHash };
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}

export function discardParticipantEmailChange(tokenHash: string) {
  db().prepare("DELETE FROM participant_email_changes WHERE token_hash=?").run(tokenHash);
}

export function pendingParticipantEmail(session: ProfileSession, token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return;
  const row = db().prepare(`SELECT new_email FROM participant_email_changes
    WHERE email=? AND token_hash=? AND session_hash=? AND expires_at>?`)
    .get(session.email, hash(token), hash(session.token), Date.now());
  return typeof row?.new_email === "string" ? row.new_email : undefined;
}

import { profileReady, verifiedPhone } from "./phone-verification";
import { cookies } from "next/headers";
import { verificationMode } from "./mail";
import { type DeliveryMode, type Registration } from "./registration";
import { db, legacyParticipantCookieName, participantCookieName, participantSessionHash, participantForSession } from "./store";

export type ProfileGender = "male" | "female" | "";
export type ProfileDetails = Omit<Registration, "email"> & { gender: ProfileGender; avatarAt: number | null };

export async function profileSession(allowPending = false) {
  const jar = await cookies();
  const token = (jar.get(participantCookieName) ?? jar.get(legacyParticipantCookieName))?.value;
  const mode = verificationMode();
  const participant = participantForSession(token, mode);
  return token && participant && (allowPending || profileReady(participant.email)) ? { token, mode, email: participant.email } : null;
}

type ProfileSession = NonNullable<Awaited<ReturnType<typeof profileSession>>>;

export function participantProfile(email: string, mode: DeliveryMode) {
  const row = db().prepare(`
    SELECT r.first_name AS "firstName", r.last_name AS "lastName", r.birth_date AS "birthDate", r.phone,
      r.student_id AS "studentId", COALESCE(p.gender, '') AS gender, p.avatar_at AS "avatarAt"
    FROM registrations r LEFT JOIN participant_profiles p ON p.email=r.email
    WHERE r.email=? AND r.delivery_mode=? AND r.verified_at IS NOT NULL AND r.locked_at IS NULL AND r.deleted_at IS NULL
  `).get(email, mode) as ProfileDetails | undefined;
  return row ? { ...row } : undefined;
}

export function participantAvatar(email: string) {
  const avatar = db().prepare("SELECT avatar FROM participant_profiles WHERE email=?").get(email)?.avatar;
  return avatar instanceof Uint8Array ? avatar : undefined;
}

export function studentIdInUse(email: string, mode: DeliveryMode, studentId: string) {
  return !!db().prepare(`SELECT 1 FROM registrations WHERE student_id=? AND delivery_mode=?
    AND verified_at IS NOT NULL AND deleted_at IS NULL AND email<>?`).get(studentId,mode,email);
}

export function saveParticipantProfile(session: ProfileSession, data: Omit<ProfileDetails, "avatarAt">, avatar: Uint8Array | null | undefined, sid?: string) {
  const { email, mode, token } = session;
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    if (participantForSession(token, mode)?.email !== email) return "session-ended";
    if (studentIdInUse(email,mode,data.studentId)) return "student-id-in-use";

    if (!verifiedPhone(email, data.phone)) {
      if (!sid || !connection.prepare("DELETE FROM participant_sms WHERE email=? AND phone=? AND sid=? AND session_hash=? AND sent_at>?")
        .run(email,data.phone,sid,participantSessionHash(token),Date.now()-600000).changes) return "sms-required";
      connection.prepare("INSERT INTO participant_phone_proofs VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET phone=excluded.phone,verified_at=excluded.verified_at")
        .run(email,data.phone,Date.now());
    }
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

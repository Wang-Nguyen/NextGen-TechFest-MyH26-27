import { rows } from "./admin-operations";
import { db, participantSessionHash } from "./store";
import { accessContextParams, type AccessContext } from "./access-context";

export function setupPath(context?: AccessContext) {
  return "/tai-khoan/chinh-sua" + (context ? "?" + accessContextParams(context) : "");
}

export function verifiedPhone(email: string, phone: string) {
  return !!phone && !!rows("SELECT 1 FROM participant_phone_proofs WHERE email=? AND phone=?", email, phone).length;
}

export function profileReady(email: string) {
  return !!rows(`SELECT 1 FROM registrations r JOIN participant_profiles p ON p.email=r.email
    JOIN participant_phone_proofs v ON v.email=r.email AND v.phone=r.phone
    WHERE r.email=? AND r.first_name<>'' AND r.last_name<>'' AND r.birth_date<>'' AND r.phone<>''
    AND r.student_id<>'' AND p.gender IN ('male','female')`, email).length;
}

function provider() {
  const account = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const service = process.env.TWILIO_VERIFY_SERVICE_SID?.trim();
  if (!account || !token || !service || !/^VA[a-f0-9]{32}$/i.test(service)) return;
  return async (endpoint: string, params: Record<string,string>) => {
    try {
      const response = await fetch("https://verify.twilio.com/v2/Services/" + service + "/" + endpoint, {
        method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000),
        headers: { Authorization: "Basic " + Buffer.from(account + ":" + token).toString("base64") },
        body: new URLSearchParams(params),
      });
      return response.ok ? await response.json() : undefined;
    } catch { return undefined; }
  };
}

type Session = { email: string; token: string; staff?: boolean };

export function staffPhone(raw: unknown) {
  const number = String(raw ?? "").replace(/[ .-]/g, "").replace(/^0/, "+84");
  const local = number.replace(/^\+84/, "");
  return /^[35789]\d{8}$/.test(local) ? "+84" + local : "";
}

function smsStorage(session: Session) {
  return session.staff ? { table: "ops_staff_sms", key: "actor" } : { table: "participant_sms", key: "email" };
}

export async function sendSms(session: Session, phone: string) {
  const post = provider();
  if (!post) return "Dịch vụ SMS chưa được cấu hình. Vui lòng liên hệ Ban tổ chức.";
  const {table,key} = smsStorage(session);
  const now = Date.now();
  const hash = participantSessionHash(session.token);
  rows("SELECT 1");
  const conn = db();
  conn.exec("BEGIN IMMEDIATE");
  try {
    conn.prepare("DELETE FROM participant_sms_limits WHERE started<=?").run(now-3600000);
    conn.prepare(`DELETE FROM ${table} WHERE sent_at<=?`).run(now-600000);
    for (const key of [session.email, phone]) {
      const bucket = participantSessionHash("sms:" + key);
      if (!conn.prepare(`INSERT INTO participant_sms_limits VALUES(?,?,1)
        ON CONFLICT(bucket) DO UPDATE SET uses=participant_sms_limits.uses+1 WHERE participant_sms_limits.uses<5`)
        .run(bucket,now).changes) return "Đã đạt giới hạn gửi mã trong một giờ. Vui lòng thử lại sau.";
    }
    if (!conn.prepare(`INSERT INTO ${table} VALUES(?,?,?,?,NULL,0)
      ON CONFLICT(${key}) DO UPDATE SET phone=excluded.phone,session_hash=excluded.session_hash,
      sent_at=excluded.sent_at,sid=NULL,attempts=0 WHERE ${table}.sent_at<=?`)
      .run(session.email,phone,hash,now,now-60000).changes) return "Vui lòng đợi 60 giây trước khi yêu cầu mã mới.";
    conn.exec("COMMIT");
  } finally { if (conn.isTransaction) conn.exec("ROLLBACK"); }
  const result = await post("Verifications", { To: phone, Channel: "sms" });
  if (result?.status !== "pending" || !result.sid || result.to !== phone ||
    !conn.prepare(`UPDATE ${table} SET sid=? WHERE ${key}=? AND sent_at=? AND session_hash=?`)
      .run(result.sid,session.email,now,hash).changes) return "Không gửi được SMS. Vui lòng kiểm tra số điện thoại và thử lại sau 60 giây.";
}

export async function checkSms(session: Session, phone: string, code: string): Promise<string | undefined> {
  const post = provider();
  if (!post || !/^[0-9]{6}$/.test(code)) return;
  const {table,key} = smsStorage(session);
  const challenge = db().prepare(`UPDATE ${table} SET attempts=attempts+1 WHERE ${key}=? AND phone=?
    AND session_hash=? AND sent_at>? AND sid IS NOT NULL AND attempts<5 RETURNING sid`)
    .get(session.email,phone,participantSessionHash(session.token),Date.now()-600000);
  if (!challenge) return;
  const sid = String(challenge.sid);
  const result = await post("VerificationCheck", { VerificationSid: sid, Code: code });
  if (result?.status === "approved" && result.sid === sid && result.to === phone) return sid;
}

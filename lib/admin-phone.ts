import { adminViewer, audit, notifyAccount, redeemTotp, rows, startStaffSession } from "./admin-operations";
import { loginAccount } from "./admin-totp";
import { checkSms, sendSms, staffPhone } from "./phone-verification";
import { hashPassword } from "./password";
import { db, hash, ownerUsername, participantSessionHash, allowAdminReset, revokeAdminSessions, startAdminSession } from "./store";
import { totpTick } from "./totp";

const phones = "SELECT staff_id AS id,phone FROM ops_staff_phones UNION ALL SELECT account AS id,phone FROM ops_owner_phone";
export function linkedPhone(id:string) {
  return String(rows("SELECT phone FROM ("+phones+") numbers WHERE id=?",id)[0]?.phone ?? "");
}

function accountFor(id:string) {
  const username=id==="administrator" ? ownerUsername : rows("SELECT username FROM ops_staff WHERE id=?",id)[0]?.username;
  const account=username && loginAccount(String(username));
  return account && account.id===id && account.totpSecret ? account : undefined;
}

function lookup(phone:string) {
  const matches=rows("SELECT id FROM ("+phones+") numbers WHERE phone=?",phone);
  if(matches.length!==1) return;
  return accountFor(String(matches[0].id));
}

function challenge(phone:string,nonce:string) {
  const user=lookup(phone);
  if(!user) return;
  const token=hash(JSON.stringify([nonce,user.id,user.passwordHash,user.totpSecret,user.role]));
  return {user,session:{email:"reset:"+user.id,token,staff:true}};
}

export async function requestReset(phone:string,nonce:string) {
  if(!allowAdminReset(phone)) return "Đã đạt giới hạn yêu cầu gửi mã. Vui lòng thử lại sau.";
  const current=challenge(phone,nonce);
  if(!current) return "Không tìm thấy tài khoản quản trị liên kết với số điện thoại này. Vui lòng kiểm tra lại số.";
  return sendSms(current.session,phone);
}

export async function verifyReset(phone:string,nonce:string,code:string,fresh:string) {
  const current=challenge(phone,nonce);
  if(!current) return false;
  const {session}=current;
  const sid=await checkSms(session,phone,code);
  if(!sid) return false;
  const approved=challenge(phone,fresh);
  if(!approved || challenge(phone,nonce)?.session.token!==session.token) return false;
  return !!db().prepare(`UPDATE ops_staff_sms SET sid='verified',attempts=5,session_hash=?
    WHERE actor=? AND phone=? AND sid=? AND session_hash=? AND sent_at>?`)
    .run(participantSessionHash(approved.session.token),session.email,phone,sid,participantSessionHash(session.token),Date.now()-600000).changes;
}

export async function resetByPhone(phone:string,nonce:string,password:string) {
  const current=challenge(phone,nonce);
  if(!current || !password.trim() || password.length<5 || password.length>128) return;
  const {session,user}=current;
  const params=[session.email,phone,participantSessionHash(session.token)];
  const condition=" WHERE actor=? AND phone=? AND session_hash=? AND sid='verified' AND sent_at>?";
  if(!rows("SELECT 1 FROM ops_staff_sms"+condition,...params,Date.now()-600000).length) return;
  const passwordHash=await hashPassword(password);
  const conn=db();
  conn.exec("BEGIN IMMEDIATE");
  try {
    if(!conn.prepare("DELETE FROM ops_staff_sms"+condition).run(...params,Date.now()-600000).changes ||
      challenge(phone,nonce)?.session.token!==session.token) return;
    let token:string;
    if(user.kind==="administrator") {
      revokeAdminSessions("administrator");
      conn.prepare(`INSERT INTO admin_owner_settings(id,label,password_hash) VALUES('administrator',?,?)
        ON CONFLICT(id) DO UPDATE SET password_hash=excluded.password_hash`).run(user.name,passwordHash);
      token=startAdminSession("administrator");
    } else {
      if(!user.passwordHash || !conn.prepare("UPDATE ops_staff SET password_hash=? WHERE id=? AND active=1 AND password_hash=?")
        .run(passwordHash,user.id,user.passwordHash).changes) return;
      conn.prepare("DELETE FROM ops_recovery WHERE staff_id=?").run(user.id);
      conn.prepare("DELETE FROM ops_staff_sessions WHERE staff_id=?").run(user.id);
      token=startStaffSession(user.id);
    }
    audit({id:user.id,name:user.id,role:user.role,scope:null},"auth.sms-reset",user.id);
    notifyAccount(user.id,"Mật khẩu đã được đặt lại qua SMS.");
    conn.exec("COMMIT");
    return token;
  } finally { if(conn.isTransaction) conn.exec("ROLLBACK"); }
}

export async function linkPhone(token:string|undefined,form:FormData) {
  const viewer=adminViewer(token);
  const phone=staffPhone(form.get("phone"));
  const denied="Không thể liên kết. Kiểm tra số điện thoại, mã SMS và mã TOTP mới.";
  if(!token || !viewer || !phone || !accountFor(viewer.id) || linkedPhone(viewer.id)) return denied;
  const session={email:"link:"+viewer.id,token,staff:true};
  if(form.get("step")==="send") return (await sendSms(session,phone)) || "";
  const sid=await checkSms(session,phone,String(form.get("otp")??""));
  if(!sid) return denied;
  const conn=db();
  conn.exec("BEGIN IMMEDIATE");
  try {
    const account=accountFor(viewer.id);
    if(!account?.totpSecret || adminViewer(token)?.id!==viewer.id || linkedPhone(viewer.id) ||
      rows("SELECT 1 FROM ("+phones+") numbers WHERE phone=?",phone).length) return denied;
    const tick=totpTick(account.totpSecret,form.get("code"));
    if(tick===undefined || !redeemTotp(viewer.id,tick) ||
      !conn.prepare("DELETE FROM ops_staff_sms WHERE actor=? AND phone=? AND session_hash=? AND sid=? AND sent_at>?")
        .run(session.email,phone,participantSessionHash(token),sid,Date.now()-600000).changes) return denied;
    const table=viewer.id==="administrator"?"ops_owner_phone":"ops_staff_phones";
    conn.prepare("INSERT INTO "+table+" VALUES(?,?,?)").run(viewer.id,phone,Date.now());
    audit(viewer,"auth.link-phone",viewer.id);
    conn.exec("COMMIT");
    return "";
  } finally { if(conn.isTransaction) conn.exec("ROLLBACK"); }
}

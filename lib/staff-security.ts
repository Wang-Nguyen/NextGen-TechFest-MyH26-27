import { createHash, randomBytes } from "node:crypto";
import { adminViewer, audit, notifyAccount, redeemTotp, rows, staffAccount } from "./admin-operations";
import { db, recordAdminLoginAttempt } from "./store";
import { hashPassword, verifyPassword, staffPasswordMax, staffPasswordMin } from "./password";
import { normalizeTotpSecret, totpTick } from "./totp";

const digest=(code:string)=>createHash("sha256").update(code).digest("hex");
const denied="Kiểm tra mật khẩu và mã xác thực hoặc thử lại sau.";

export async function changeStaffSecurity(session:string|undefined, form:FormData) {
  const field=(key:string)=>String(form.get(key)??"");
  const mode=field("mode");
  const recovering=mode==="recover";
  const viewer=adminViewer(session);
  const username=recovering ? field("username").trim() :
    viewer && rows("SELECT username FROM ops_staff WHERE id=?",viewer.id)[0]?.username;
  const password=field("password");
  if(typeof username!=="string" || !username || username.length>254 || !password ||
    password.length>staffPasswordMax || !recordAdminLoginAttempt(username)) return {error:denied};
  const account=staffAccount(username);
  if(!await verifyPassword(password,account?.passwordHash) || !account?.totpSecret ||
    (!recovering && account.id!==viewer?.id)) return {error:denied};

  const replacement=field("next");
  const rotate=mode==="rotate" || recovering;
  const secret=normalizeTotpSecret(field("secret"));
  if(rotate && (!secret || secret===account.totpSecret)) return {error:"Hãy tạo khóa TOTP mới."};
  if(mode==="password" && (replacement.length<staffPasswordMin || replacement.length>staffPasswordMax ||
    replacement!==field("confirm") || replacement===password)) return {error:"Kiểm tra lại mật khẩu mới và xác nhận."};
  const hash=mode==="password" ? await hashPassword(replacement) : undefined;
  const backup=mode==="backup" ? randomBytes(16).toString("hex") : undefined;
  if(!rotate && !hash && !backup) return {error:denied};
  const connection=db();
  const id=account.id;
  connection.exec("BEGIN IMMEDIATE");
  try {
    // Serialize changes to the same account before rechecking the credentials.
    connection.prepare("UPDATE ops_staff SET active=active WHERE id=?").run(id);
    const current=staffAccount(username);
    if(current?.id!==id || current.passwordHash!==account.passwordHash || current.totpSecret!==account.totpSecret ||
      (!recovering && adminViewer(session)?.id!==id)) return {error:denied};
    if(recovering) {
      if(!connection.prepare("DELETE FROM ops_recovery WHERE staff_id=? AND digest=?")
        .run(id,digest(field("backup").trim())).changes) return {error:denied};
    } else {
      const tick=totpTick(account.totpSecret,field("code"));
      if(tick===undefined || !redeemTotp(id,tick)) return {error:denied};
    }
    if(rotate && secret) {
      const tick=totpTick(secret,field("newCode"));
      if(tick===undefined) return {error:"Mã TOTP mới chưa đúng."};
      connection.prepare("UPDATE ops_super_admins SET totp_secret=? WHERE staff_id=?").run(secret,id);
      connection.prepare("DELETE FROM ops_totp WHERE account=?").run(id);
      if(!redeemTotp(id,tick)) return {error:denied};
    }
    if(hash) connection.prepare("UPDATE ops_staff SET password_hash=? WHERE id=?").run(hash,id);
    if(backup) {
      connection.prepare("INSERT INTO ops_recovery VALUES(?,?) ON CONFLICT(staff_id) DO UPDATE SET digest=excluded.digest")
        .run(id,digest(backup));
    } else {
      connection.prepare("DELETE FROM ops_recovery WHERE staff_id=?").run(id);
      connection.prepare("DELETE FROM ops_staff_sessions WHERE staff_id=?").run(id);
    }
    audit({id,name:username,role:account.role,scope:null},backup?"auth.backup":hash?"auth.password-change":recovering?"auth.recover":"auth.totp-change",id);
    notifyAccount(id,backup?"Đã tạo mã dự phòng mới.":hash?"Mật khẩu đã thay đổi.":"Đã thay khóa TOTP. Hãy tạo mã dự phòng mới.");
    connection.exec("COMMIT");
    return {backup};
  } finally {
    if(connection.isTransaction) connection.exec("ROLLBACK");
  }
}

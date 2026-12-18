import { hashPassword, staffPasswordMin, hasPasswordHash, verifyPassword, staffPasswordMax } from "./password";
import { adminViewer, audit, configuredAdmin, redeemTotp, rows, staffAccount, startStaffSession } from "./admin-operations";
import { adminCredentials, administratorEmail, db, revokeAdminSessions, ownerAuthenticator, recordAdminLoginAttempt, startAdminSession } from "./store";
import { normalizeTotpSecret, totpTick } from "./totp";

function authenticate(work:()=>string|undefined) {
  rows("SELECT 1");
  const connection=db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const token=work();
    if(token) connection.exec("COMMIT");
    return token;
  } finally {
    if(connection.isTransaction) connection.exec("ROLLBACK");
  }
}

export function enrollOwner(session:string|undefined, key:string, code:unknown) {
  const secret=normalizeTotpSecret(key);
  if(!secret || !hasPasswordHash(adminCredentials("administrator").passwordHash) || adminViewer(session)?.role!=="administrator" || !recordAdminLoginAttempt("owner-enrollment")) return;
  return authenticate(()=>{
    const tick=totpTick(secret,code);
    if(tick===undefined || ownerAuthenticator() || adminViewer(session)?.role!=="administrator") return;
    db().prepare("INSERT INTO admin_authenticators(email,secret,last_tick,recovery_codes) VALUES(?,?,?,?)")
      .run(administratorEmail,secret,tick,"[]");
    if(!redeemTotp("administrator",tick)) return;
    audit({ id:"administrator",name:"QuangND",role:"administrator",scope:null },"auth.enroll","administrator");
    return startAdminSession("administrator");
  });
}

function loginAccount(username:string) {
  for(const kind of ["administrator","super"] as const) {
    const account=configuredAdmin(kind);
    if(account?.username.toLowerCase()!==username.toLowerCase()) continue;
    if(!account.active) return;
    const credentials=adminCredentials(kind);
    return {id:account.id, role:kind, name:account.label, kind, passwordHash:credentials.passwordHash,
      totpSecret:kind==="administrator" ? ownerAuthenticator() : credentials.totpSecret};
  }
  const staff=staffAccount(username);
  if(staff) return {...staff,kind:null};
}

export async function signInWithTotp(username:string,password:unknown,code:unknown) {
  if(!username || username.length>254 || typeof password!=="string" || !password ||
    password.length>staffPasswordMax || !recordAdminLoginAttempt(username)) return;
  const account=loginAccount(username);
  if(!await verifyPassword(password,account?.passwordHash) || !account?.totpSecret) return;
  // Recheck credentials inside the transaction after the asynchronous password verification.
  return authenticate(()=>{
    const current=loginAccount(username);
    if(!current?.totpSecret || current.id!==account.id || current.passwordHash!==account.passwordHash ||
      current.totpSecret!==account.totpSecret || current.role!==account.role) return;
    const tick=totpTick(current.totpSecret,code);
    if(tick===undefined || !redeemTotp(current.id,tick)) return;
    if(!current.kind) return startStaffSession(current.id);
    audit({id:current.id,name:current.name,role:current.kind,scope:null},"auth.login",current.id);
    return startAdminSession(current.kind);
  });
}

export async function updateOwner(session:string|undefined, form:FormData) {
  const denied="Phiên quản trị không hợp lệ hoặc đã hết hạn.";
  if(adminViewer(session)?.role!=="administrator") return {error:denied};
  const value=(name:string)=>String(form.get(name)??"");
  const label=value("label").trim();
  if(!label || label.length>160 || label.includes("\0")) return {error:"Tên hiển thị không hợp lệ."};
  const password=value("password");
  const key=value("totpSecret").trim();
  const secret=normalizeTotpSecret(key);
  if(password && (!password.trim() || password.length<staffPasswordMin || password.length>staffPasswordMax ||
      password!==value("confirmPassword"))) return {error:"Mật khẩu mới không hợp lệ hoặc chưa khớp."};
  if(key && !secret) return {error:"Khóa TOTP mới không hợp lệ."};
  const changing=Boolean(password||key);
  const credentials=adminCredentials("administrator");
  const oldKey=ownerAuthenticator(credentials);
  const current=value("currentPassword");
  if(changing){
    if(!recordAdminLoginAttempt("owner-settings")) return {error:"Đã thử quá nhiều lần. Vui lòng thử lại sau."};
    if(!oldKey || !current || current.length>staffPasswordMax || !await verifyPassword(current,credentials.passwordHash))
      return {error:"Kiểm tra mật khẩu và mã TOTP hiện tại."};
    if(secret===oldKey) return {error:"Hãy tạo khóa TOTP khác với khóa đang dùng."};
  }
  const nextHash=password ? await hashPassword(password) : null;
  let error=denied;
  const token=authenticate(()=>{
    const viewer=adminViewer(session);
    if(viewer?.role!=="administrator") return;
    if(changing){
      const tick=oldKey && totpTick(oldKey,value("currentCode"));
      const nextTick=secret ? totpTick(secret,value("newCode")) : undefined;
      if(secret && nextTick===undefined){
        error="Mã xác nhận khóa mới không đúng. Hãy quét mã QR mới và nhập lại.";
        return;
      }
      if(typeof tick!=="number" || !redeemTotp(viewer.id,tick)){
        error="Mã TOTP hiện tại không đúng hoặc đã dùng. Hãy đợi mã tiếp theo.";
        return;
      }
      if(nextTick!==undefined && nextTick>tick) redeemTotp(viewer.id,nextTick);
      revokeAdminSessions("administrator");
    }
    db().prepare(`INSERT INTO admin_owner_settings(id,label,password_hash,totp_secret) VALUES(?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET label=excluded.label,
        password_hash=COALESCE(excluded.password_hash,admin_owner_settings.password_hash),
        totp_secret=COALESCE(excluded.totp_secret,admin_owner_settings.totp_secret)`)
      .run(viewer.id,label,nextHash,secret??null);
    audit(viewer,"staff.edit",viewer.id);
    if(password) audit(viewer,"auth.password-change",viewer.id);
    if(secret) audit(viewer,"auth.totp-change",viewer.id);
    return changing ? startAdminSession("administrator") : session;
  });
  return token ? {token} : {error};
}

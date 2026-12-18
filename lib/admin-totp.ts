import { hasPasswordHash, verifyPassword, staffPasswordMax } from "./password";
import { adminViewer, audit, configuredAdmin, redeemTotp, rows, staffAccount, startStaffSession } from "./admin-operations";
import { adminCredentials, administratorEmail, db, ownerAuthenticator, recordAdminLoginAttempt, startAdminSession } from "./store";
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

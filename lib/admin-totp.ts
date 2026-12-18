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
  if(!secret || adminViewer(session)?.role!=="administrator" || !recordAdminLoginAttempt("owner-enrollment")) return;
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

export function signInWithTotp(username:string, code:unknown) {
  if(!username || username.length>254 || !recordAdminLoginAttempt(username)) return;
  return authenticate(()=>{
    for(const role of ["administrator","super"] as const) {
      const account=configuredAdmin(role);
      if(account?.username.toLowerCase()!==username.toLowerCase()) continue;
      const secret=role==="administrator" ? ownerAuthenticator() : adminCredentials(role).totpSecret;
      const tick=secret ? totpTick(secret,code) : undefined;
      if(!account.active || tick===undefined || !redeemTotp(account.id,tick)) return;
      audit({id:account.id,name:account.label,role,scope:null},"auth.login",account.id);
      return startAdminSession(role);
    }
    const account=staffAccount(username);
    if(!account?.totpSecret) return;
    const tick=totpTick(account.totpSecret,code);
    if(tick===undefined || !redeemTotp(account.id,tick)) return;
    return startStaffSession(account.id);
  });
}

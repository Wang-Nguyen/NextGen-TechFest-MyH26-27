"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminPath } from "@/lib/admin-path";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { resetByPhone, linkPhone, requestReset, verifyReset } from "@/lib/admin-phone";
import { staffPhone } from "@/lib/phone-verification";
import { newToken } from "@/lib/store";
import { enrollOwner, signInWithTotp } from "@/lib/admin-totp";
import { appUrl } from "@/lib/mail";
import { adminCookieName, sessionDuration } from "@/lib/store";

async function finish(token:string,preview=false) {
  (await cookies()).set(adminCookieName,token,{
    httpOnly:true, secure:appUrl().protocol==="https:", sameSite:"lax", path:adminPath, maxAge:sessionDuration/1000,
  });
  redirect(adminPath+(preview?"?chuyen-den=thu-thu":""));
}

export async function login(_previous:string,form:FormData) {
  if(!isAdminNetworkAllowed(await headers())) redirect(adminPath);
  const token=await signInWithTotp(String(form.get("username")??"").trim(),form.get("password"),form.get("code"));
  if(!token) return "Chưa đăng nhập được. Kiểm tra tài khoản, mật khẩu và dùng mã TOTP mới hoặc thử lại sau.";
  await finish(token,form.has("preview"));
  return "";
}

export async function activate(_previous:string,form:FormData) {
  if(!isAdminNetworkAllowed(await headers())) redirect(adminPath);
  const token=enrollOwner((await cookies()).get(adminCookieName)?.value,String(form.get("key")??""),form.get("code"));
  if(!token) return "Chưa kích hoạt được. Kiểm tra mã mới trong ứng dụng hoặc đăng nhập lại.";
  await finish(token);
  return "";
}

const recoveryCookie="admin-phone-reset";

export async function recoverPassword(step:string, form:FormData) {
  const error="Không xác minh được yêu cầu. Kiểm tra mã hoặc gửi lại.";
  if(!isAdminNetworkAllowed(await headers())) return error;
  const jar=await cookies();
  const phone=staffPhone(form.get("phone"));
  if(!phone) return "Nhập số di động Việt Nam hợp lệ.";
  const token=jar.get(recoveryCookie)?.value;
  const fresh=newToken();
  const options={httpOnly:true, secure:appUrl().protocol==="https:", sameSite:"strict" as const, path:adminPath, maxAge:600};
  if(step==="send") {
    const message=await requestReset(phone,token || fresh);
    if(message) return message;
    jar.set(recoveryCookie,token || fresh,options);
    return "";
  }
  if(!token) return error;
  if(step==="verify") {
    if(!await verifyReset(phone,token,String(form.get("otp")??""),fresh)) return error;
    jar.set(recoveryCookie,fresh,options);
    return "";
  }
  if(step!=="password") return error;
  const password=String(form.get("next")??"");
  if(!password.trim() || password.length<5 || password.length>128 || password!==form.get("confirm"))
    return "Mật khẩu cần từ 5 đến 128 ký tự và hai lần nhập phải khớp.";
  const session=await resetByPhone(phone,token,password);
  if(!session) return "Yêu cầu đã hết hạn. Hãy gửi lại mã.";
  jar.set(recoveryCookie,"",{...options,maxAge:0});
  await finish(session);
  return "";
}

export async function linkRecoveryPhone(form:FormData) {
  if(!isAdminNetworkAllowed(await headers())) return "Không có quyền truy cập.";
  return linkPhone((await cookies()).get(adminCookieName)?.value,form);
}

"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminPath } from "@/lib/admin-path";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { enrollOwner, signInWithTotp } from "@/lib/admin-totp";
import { appUrl } from "@/lib/mail";
import { adminCookieName, sessionDuration } from "@/lib/store";

async function finish(token:string,preview=false) {
  (await cookies()).set(adminCookieName,token,{
    httpOnly:true, secure:appUrl().protocol==="https:", sameSite:"lax", path:adminPath, maxAge:sessionDuration/1000,
  });
  redirect(adminPath+(preview?"?chuyen-den=thu-thu":""));
}

export async function login(form:FormData) {
  if(!isAdminNetworkAllowed(await headers())) redirect(adminPath);
  const token=signInWithTotp(String(form.get("username")??"").trim(),form.get("code"));
  if(!token) redirect(adminPath+"?loi-dang-nhap=totp");
  await finish(token,form.has("preview"));
}

export async function activate(_previous:string,form:FormData) {
  if(!isAdminNetworkAllowed(await headers())) redirect(adminPath);
  const token=enrollOwner((await cookies()).get(adminCookieName)?.value,String(form.get("key")??""),form.get("code"));
  if(!token) return "Chưa kích hoạt được. Kiểm tra mã mới trong ứng dụng hoặc đăng nhập lại.";
  await finish(token);
  return "";
}

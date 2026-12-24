"use server";

import { isSuperAdmin } from "@/lib/admin-operations";
import { participantSessionHash } from "@/lib/store";
import { sendSms, checkSms, staffPhone } from "@/lib/phone-verification";
import { adminPath } from "@/lib/admin-path";
import { randomUUID } from "node:crypto";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { cookies, headers } from "next/headers";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminViewer, audit, can, operationError, perform, permissions, readEnrolmentWorkbook, type Module, type Viewer } from "@/lib/admin-operations";
import { updateOwner } from "@/lib/admin-totp";
import { appUrl, getVerificationDelivery, sendVerification, verificationMode } from "@/lib/mail";
import { hashPassword, staffPasswordMax, staffPasswordMin } from "@/lib/password";
import { readRegistration } from "@/lib/registration";
import { sessionDuration, adminCookieName, allowEmailRetry, allowRegistrationEmail, prepareVerification } from "@/lib/store";

async function inviteParticipant(viewer: Viewer, form: FormData) {
  const { data, errors } = readRegistration(form);
  const validation = Object.values(errors)[0];
  if (validation) return { ok: false, message: validation };
  const delivery = getVerificationDelivery();
  if (!delivery) return { ok: false, message: "Dịch vụ gửi email xác nhận chưa được cấu hình." };
  const releaseUnusedAttempt = allowRegistrationEmail(data.email, delivery.mode);
  if (!releaseUnusedAttempt) return { ok: false, message: "Đã đạt giới hạn gửi email xác nhận. Vui lòng thử lại sau." };
  const pending = prepareVerification(data, delivery.mode, null, "admin");
  if (!pending) {
    releaseUnusedAttempt();
    return { ok: false, message: "Tài khoản hoặc mã học sinh đã tồn tại, hoặc email vừa được gửi. Hãy kiểm tra trước khi thử lại." };
  }
  try {
    await sendVerification(delivery, data.email, pending.token, undefined, true);
  } catch {
    allowEmailRetry(pending.tokenHash);
    return { ok: false, message: "Chưa gửi được email kích hoạt. Vui lòng thử lại." };
  }
  audit(viewer, "participants.invite", data.email);
  revalidatePath(adminPath);
  return { ok: true, message: "Đã gửi email kích hoạt. Tài khoản sẽ vào danh sách sau khi người nhận xác nhận email." };
}

export async function previewEnrolment(form: FormData): Promise<
  { count: number; rows: Awaited<ReturnType<typeof readEnrolmentWorkbook>> } | { message: string }
> {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer || !isAdminNetworkAllowed(await headers()) || !can(viewer, "schools")) {
    return { message: "Phiên đã hết hoặc bạn không có quyền thao tác." };
  }
  const file = form.get("studentsFile");
  if (!(file instanceof File)) return { message: "Chọn tệp XLSX để nhập danh sách." };
  try {
    const rows = await readEnrolmentWorkbook(file);
    return { count: rows.length, rows };
  } catch (error) {
    return { message: operationError(error).message };
  }
}

export async function sendStaffCode(raw: string) {
  const token = (await cookies()).get(adminCookieName)?.value;
  const viewer = adminViewer(token);
  if (!token || !viewer || !isSuperAdmin(viewer) || !can(viewer,"staff") || !isAdminNetworkAllowed(await headers()))
    return "Phiên đã hết hoặc bạn không có quyền thao tác.";
  const phone = staffPhone(raw);
  if (!phone) return "Nhập số di động Việt Nam hợp lệ.";
  return sendSms({email:viewer.id, token, staff:true}, phone);
}

export async function operate(module: Module, _state: { ok: boolean; message: string }, form: FormData) {
  if (!isAdminNetworkAllowed(await headers())) {
    return { ok: false, message: "Mạng của bạn chưa được phép truy cập cổng quản trị." };
  }
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  const task = module==="content" && String(form.get("operation")).startsWith("work-");
  if (!viewer || !Object.hasOwn(permissions, module) || (!task && !can(viewer, module))) {
    if (viewer) audit(viewer,"permission.denied",Object.hasOwn(permissions,module)?module:"unknown");
    return { ok: false, message: "Phiên đã hết hoặc bạn không có quyền thao tác." };
  }
  const operation=form.get("operation");
  const newZoneId = module === "schools" && operation === "zone" && !form.get("id") ? randomUUID() : undefined;
  if(module==="staff" && operation==="edit" && form.get("id")==="administrator"){
    const jar=await cookies();
    const session=jar.get(adminCookieName)?.value;
    const result=await updateOwner(session,form);
    if(!result.token) return {ok:false,message:result.error ?? "Không lưu được thay đổi."};
    if(result.token!==session) jar.set(adminCookieName,result.token,{
      httpOnly:true,secure:appUrl().protocol==="https:",sameSite:"lax",path:adminPath,maxAge:sessionDuration/1000
    });
    revalidatePath(adminPath,"layout");
    return {ok:true,message:"Đã cập nhật tài khoản."};
  }
  let sms: Parameters<typeof perform>[6];
  let passwordHash: string | undefined;
  if (module==="staff" && (operation==="add" || (operation==="edit" && form.get("password")))) {
    const password=form.get("password");
    if(typeof password!=="string" || !password.trim() || password.length<staffPasswordMin || password.length>staffPasswordMax) {
      return { ok:false, message:`Mật khẩu cần từ ${staffPasswordMin} đến ${staffPasswordMax} ký tự.`, field:"password" };
    }
    passwordHash=await hashPassword(password);
    const token=(await cookies()).get(adminCookieName)?.value;
    if (operation==="add") {
      if (!token || !isSuperAdmin(viewer)) return {ok:false,message:"Không có quyền tạo tài khoản."};
      const phone=staffPhone(form.get("phone"));
      const sid=phone && await checkSms({email:viewer.id, token, staff:true},phone,String(form.get("otp") ?? "").trim());
      if (!sid) return {ok:false,message:"Mã SMS không đúng hoặc đã hết hạn. Hãy thử lại hoặc gửi mã mới.",field:"otp"};
      sms={phone,sid,sessionHash:participantSessionHash(token)};
    }
    const active=adminViewer(token);
    if(active?.id!==viewer.id || active.role!==viewer.role) return {ok:false,message:"Phiên quản trị đã hết."};
  }
  let message: string;
  try {
    if (module === "participants" && form.get("operation") === "add") return await inviteParticipant(viewer, form);
    message = await perform(viewer, module, form, verificationMode(), passwordHash, newZoneId, sms);
    revalidatePath(adminPath);
    if (module === "events" || module === "contests") revalidatePath(`${adminPath}/chuong-trinh/[kind]/[id]`, "page");
    if (module === "sites" || module === "attendance") {
      const site = form.get("site");
      if (typeof site === "string") revalidatePath(`${adminPath}/chuong-trinh/ngay-hoi/${encodeURIComponent(site.trim())}`);
    }
    if (module === "attendance" && operation === "program-clear") {
      revalidatePath("/tai-khoan");
      revalidatePath(`${adminPath}/chuong-trinh/[kind]/[id]`, "page");
      refresh();
    }
    if (module === "events") {
      revalidatePath("/tai-khoan");
      revalidatePath("/");
      revalidatePath("/ngay-hoi");
      revalidatePath("/ngay-hoi/[id]","page");
      revalidatePath("/ngay-hoi/[id]/dang-ky","page");
    }
    if (module === "contests") {
      revalidatePath("/");
      revalidatePath("/cuoc-thi");
      revalidatePath("/cuoc-thi/[slug]","page");
      revalidatePath("/cuoc-thi/ket-qua");
      revalidatePath("/dang-ky-du-thi");
    }
    if (module === "tests" && (operation === "bank-publish" || operation === "bank-unpublish" || operation === "bank-delete")) {
      revalidatePath("/");
      revalidatePath("/danh-gia");
      revalidatePath("/danh-gia/bai/[id]", "page");
    }
    if (module === "content" && !String(operation).startsWith("work-")) {
      revalidatePath("/tin-tuc");
      revalidatePath("/tin-tuc/[id]", "page");
      revalidatePath("/tin-tuc/chuyen-muc/[id]", "page");
    }
  } catch (error) {
    return { ok: false, ...operationError(error) };
  }
  if ((module === "events" || module === "contests") && form.get("operation") === "delete") {
    redirect(`${adminPath}?m=${module}`);
  }
  if (newZoneId) redirect(adminPath+"?m=schools&view=vung&them=phan-cong&zone="+newZoneId);
  if (module === "tests" && operation === "bank") redirect(`${adminPath}?m=tests`);
  return { ok: true, message };
}

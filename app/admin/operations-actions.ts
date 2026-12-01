"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { adminViewer, audit, can, hasAdminAccess, operationError, perform, permissions, type Module, type Viewer } from "@/lib/admin-operations";
import { getVerificationDelivery, sendVerification, verificationMode } from "@/lib/mail";
import { hashPassword, staffPasswordMax, staffPasswordMin } from "@/lib/password";
import { isParticipantPassword, participantPasswordRule, readRegistration } from "@/lib/registration";
import { adminCookieName, allowEmailRetry, allowRegistrationEmail, prepareVerification } from "@/lib/store";

async function inviteParticipant(viewer: Viewer, form: FormData) {
  const { data, errors } = readRegistration(form);
  const validation = Object.values(errors)[0];
  if (validation) return { ok: false, message: validation };
  const password = form.get("password");
  if (!isParticipantPassword(password)) return { ok: false, message: participantPasswordRule };

  const delivery = getVerificationDelivery();
  if (!delivery) return { ok: false, message: "Dịch vụ gửi email xác nhận chưa được cấu hình." };
  const passwordHash = await hashPassword(password);
  if (!hasAdminAccess(adminViewer((await cookies()).get(adminCookieName)?.value))) {
    return { ok: false, message: "Phiên quản trị đã hết." };
  }
  const releaseUnusedAttempt = allowRegistrationEmail(data.email, delivery.mode);
  if (!releaseUnusedAttempt) return { ok: false, message: "Đã đạt giới hạn gửi email xác nhận. Vui lòng thử lại sau." };
  const pending = prepareVerification(data, delivery.mode, passwordHash, "admin");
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
  revalidatePath("/admin");
  return { ok: true, message: "Đã gửi email kích hoạt. Tài khoản sẽ vào danh sách sau khi người nhận xác nhận email." };
}

export async function operate(module: Module, _state: { ok: boolean; message: string }, form: FormData) {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer || !Object.hasOwn(permissions, module) || !can(viewer, module)) {
    return { ok: false, message: "Phiên đã hết hoặc bạn không có quyền thao tác." };
  }
  let passwordHash: string | undefined;
  if (module === "staff" && form.get("operation") === "add") {
    const value = form.get("password");
    if (typeof value !== "string" || value.length < staffPasswordMin || value.length > staffPasswordMax) {
      return { ok: false, message: `Mật khẩu nhân sự cần từ ${staffPasswordMin} đến ${staffPasswordMax} ký tự.` };
    }
    passwordHash = await hashPassword(value);
    const current = adminViewer((await cookies()).get(adminCookieName)?.value);
    if (!hasAdminAccess(current) || current.id !== viewer.id || current.role !== viewer.role) {
      return { ok: false, message: "Phiên quản trị đã hết." };
    }
  }
  try {
    if (module === "participants" && form.get("operation") === "add") return await inviteParticipant(viewer, form);
    const message = await perform(viewer, module, form, verificationMode(), passwordHash);
    revalidatePath("/admin");
    if (module === "events") {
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
    if (module === "content") {
      revalidatePath("/tin-tuc");
      revalidatePath("/");
    }
    return { ok: true, message };
  } catch (error) {
    return { ok: false, ...operationError(error) };
  }
}

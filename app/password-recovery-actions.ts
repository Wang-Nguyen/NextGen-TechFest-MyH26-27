"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { accessContextFromFields, accessContextParams } from "@/lib/access-context";
import { appUrl, getVerificationDelivery, sendPasswordReset, verificationMode } from "@/lib/mail";
import { hashPassword } from "@/lib/password";
import { isParticipantPassword, isValidEmail, participantPasswordMismatch, participantPasswordRule } from "@/lib/registration";
import {
  allowParticipantPasswordReset, allowParticipantPasswordResetRequest, completeParticipantPasswordReset,
  discardParticipantPasswordReset, hasParticipantPasswordReset, participantEmailExists, passwordResetReceiptCookie,
  prepareParticipantPasswordReset,
} from "@/lib/store";

type RecoveryState = { done?: boolean; error?: string };
type ResetState = { error?: string; field?: "confirmPassword" };

export async function requestPasswordReset(_previous: RecoveryState, form: FormData): Promise<RecoveryState> {
  const input = form.get("email");
  const email = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (!isValidEmail(email)) return { error: "Nhập email hợp lệ." };
  if (!allowParticipantPasswordResetRequest(email, verificationMode())) {
    return { error: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." };
  }
  if (!participantEmailExists(email)) return { error: "Email này chưa tồn tại trên bất kỳ tài khoản nào" };

  const context = accessContextFromFields(form);

  after(async () => {
    let pending: ReturnType<typeof prepareParticipantPasswordReset>;
    try {
      const delivery = getVerificationDelivery();
      if (!delivery) {
        console.error("TechFest password reset mail is not configured.");
        return;
      }
      pending = prepareParticipantPasswordReset(email, delivery.mode);
      if (pending) await sendPasswordReset(delivery, email, pending.token, context);
    } catch {
      if (pending) discardParticipantPasswordReset(pending.tokenHash);
      console.error("TechFest password reset email failed.");
    }
  });

  return { done: true };
}

export async function resetParticipantPassword(_previous: ResetState, form: FormData): Promise<ResetState> {
  const token = form.get("token");
  const password = form.get("password");
  const mode = verificationMode();
  const invalid = { error: "Liên kết không còn hiệu lực. Hãy yêu cầu một liên kết mới." };
  if (typeof token !== "string" || !hasParticipantPasswordReset(token, mode)) return invalid;
  if (!isParticipantPassword(password)) return { error: participantPasswordRule };
  if (password !== form.get("confirmPassword")) return { error: participantPasswordMismatch, field: "confirmPassword" };
  if (!allowParticipantPasswordReset(token, mode)) return { error: "Bạn đã thử quá nhiều lần. Hãy đợi một phút rồi thử lại." };
  if (!completeParticipantPasswordReset(token, mode, await hashPassword(password))) return invalid;

  (await cookies()).set(passwordResetReceiptCookie, "1", {
    path: "/dat-lai-mat-khau", httpOnly: true, sameSite: "lax", secure: appUrl().protocol === "https:", maxAge: 60,
  });
  const params = accessContextParams(accessContextFromFields(form));
  params.set("ket-qua", "thanh-cong");
  redirect(`/dat-lai-mat-khau?${params}`);
}

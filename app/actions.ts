"use server";

import { adminPath } from "@/lib/admin-path";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminViewer, audit, configuredAdmin, endStaffSession, redeemTotp, schoolSignInPath, staffAccount, startStaffSession } from "@/lib/admin-operations";
import { totpTick } from "@/lib/totp";
import { appUrl, getVerificationDelivery, isMailPreview, sendVerification, verificationMode } from "@/lib/mail";
import { accessContextFromFields, accessContextParams, accessDestination } from "@/lib/access-context";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  isParticipantPassword, participantPasswordRule,
  passwordMax, readRegistration, registrationPolicyVersion, type RegistrationState,
} from "@/lib/registration";
import {
  adminCookieName, adminCredentials, allowEmailRetry, allowParticipantLogin, allowRegistrationEmail, allowVerificationAttempt, confirmRegistration, endAdminSession,
  endParticipantSession, hash, legacyParticipantCookieName, participantCookieName, participantForSession, participantPassword, prepareVerification, recordAdminLoginAttempt, registrationActivation,
  sessionDuration, startAdminSession, startParticipantSession, verificationReceiptCookie,
} from "@/lib/store";

export async function register(_previous: RegistrationState, form: FormData): Promise<RegistrationState> {
  const { data, errors, values } = readRegistration(form, { signup: true });
  const password = form.get("password");
  const consentAccepted = form.get("consent") === registrationPolicyVersion;
  if (!consentAccepted) errors.consent = "Bạn cần đồng ý với chính sách bảo mật và điều khoản để tạo tài khoản.";
  const validPassword = isParticipantPassword(password);
  if (!validPassword) errors.password = participantPasswordRule;
  if (!validPassword || Object.keys(errors).length) {
    return { status: "error", values, errors, consentAccepted, message: "Vui lòng kiểm tra các mục được đánh dấu." };
  }
  let pending: ReturnType<typeof prepareVerification> = null;
  try {
    const delivery = getVerificationDelivery();
    if (!delivery) {
      return { status: "error", values, consentAccepted, message: "Dịch vụ gửi email xác nhận chưa được cấu hình." };
    }
    if (!allowRegistrationEmail(data.email, delivery.mode)) {
      return { status: "error", values, consentAccepted, message: "Đã đạt giới hạn gửi email xác nhận. Vui lòng thử lại sau." };
    }
    pending = prepareVerification(data, delivery.mode, await hashPassword(password));
    if (pending) await sendVerification(delivery, data.email, pending.token, accessContextFromFields(form));
    return { status: delivery.mode === "preview" ? "preview" : "sent", email: data.email };
  } catch (error) {
    if (pending) allowEmailRetry(pending.tokenHash);
    const detail = error instanceof Error ? error as Error & { code?: unknown; responseCode?: unknown } : undefined;
    console.error("TechFest registration failed.", {
      stage: pending ? "delivery" : "preparation",
      code: typeof detail?.code === "string" && /^[A-Z0-9_]{1,32}$/.test(detail.code) ? detail.code : undefined,
      smtpStatus: typeof detail?.responseCode === "number" ? detail.responseCode : undefined,
    });
    return { status: "error", values, consentAccepted, message: "Chưa thể gửi email xác nhận. Vui lòng thử lại sau." };
  }
}

export async function verifyEmail(_previous: string, form: FormData) {
  const token = form.get("token");
  const params = accessContextParams(accessContextFromFields(form));
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    params.set("ket-qua", "khong-hop-le");
    redirect(`/xac-nhan-email?${params}`);
  }
  const mode = verificationMode();
  const activation = registrationActivation(token, mode);
  if (activation.status !== "pending") {
    params.set("ket-qua", activation.status === "expired" ? "het-han" : "khong-hop-le");
    redirect(`/xac-nhan-email?${params}`);
  }
  const consentAccepted = form.get("consent") === registrationPolicyVersion;
  const password = form.get("password");
  if (activation.needsConsent && !consentAccepted) return "Bạn cần đồng ý với chính sách bảo mật và điều khoản để kích hoạt tài khoản.";
  if (activation.needsConsent && !isParticipantPassword(password)) return participantPasswordRule;
  if (typeof password !== "string" || !password || password.length > passwordMax) return "Nhập mật khẩu để xác nhận tài khoản.";
  if (!allowVerificationAttempt(token, mode)) return "Bạn đã thử quá nhiều lần. Vui lòng yêu cầu một email xác nhận mới.";

  let passwordHash: string;
  if (activation.needsConsent) {
    passwordHash = await hashPassword(password);
  } else {
    if (!activation.passwordHash || !await verifyPassword(password, activation.passwordHash)) return "Mật khẩu xác nhận không đúng.";
    passwordHash = activation.passwordHash;
  }
  const result = confirmRegistration(token, mode, passwordHash, consentAccepted);
  if (result !== "verified") {
    params.set("ket-qua", "khong-hop-le");
    redirect(`/xac-nhan-email?${params}`);
  }
  (await cookies()).set(verificationReceiptCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl().protocol === "https:",
    path: "/xac-nhan-email",
    maxAge: 60,
  });
  params.set("ket-qua", "thanh-cong");
  redirect(`/xac-nhan-email?${params}`);
}

export async function signIn(_previous: string, form: FormData) {
  if (!isAdminNetworkAllowed(await headers())) return "Mạng của bạn chưa được phép truy cập cổng quản trị.";
  const username = form.get("username");
  const password = form.get("password");
  if (typeof username !== "string" || username.length > 64 || typeof password !== "string" || password.length > passwordMax) {
    return "Tên đăng nhập hoặc mật khẩu không đúng.";
  }
  const name = username.trim();
  if (!name || !password) return "Tên đăng nhập hoặc mật khẩu không đúng.";
  if (!recordAdminLoginAttempt(name)) return "Bạn đã thử quá nhiều lần. Hãy đợi vài phút.";
  const schoolAccount = form.get("schoolAccount");
  const secure = appUrl().protocol === "https:";
  const configuredAccounts = (["administrator", "super"] as const).map(kind => ({
    kind, username: adminCredentials(kind).username,
  }));
  const exactAccount = configuredAccounts.find(account => account.username === name);
  const matchingAccounts = configuredAccounts.filter(account => account.username?.toLowerCase() === name.toLowerCase());
  const kind = exactAccount?.kind ?? (matchingAccounts.length === 1 ? matchingAccounts[0].kind : undefined);
  const otp = form.get("otp");
  let token: string;
  if (kind) {
    if (schoolAccount !== null) return "Tên đăng nhập hoặc mật khẩu không đúng.";
    const { passwordHash, password: legacyPassword, totpSecret } = adminCredentials(kind);
    const valid = passwordHash ? await verifyPassword(password, passwordHash) :
      Boolean(legacyPassword && timingSafeEqual(Buffer.from(hash(password), "hex"), Buffer.from(hash(legacyPassword), "hex")));
    const account = configuredAdmin(kind);
    if (!valid || !account?.active) return "Tên đăng nhập hoặc mật khẩu không đúng.";
    if (totpSecret || secure) {
      if (!totpSecret) return "Tài khoản cần cấu hình mã xác thực hai lớp.";
      const tick = totpTick(totpSecret, otp);
      if (tick === undefined || !redeemTotp(hash(totpSecret), tick)) return "Mã xác thực không đúng hoặc đã dùng.";
    }
    token = startAdminSession(kind);
    audit({ id: account.id, name: account.username, role: kind, scope: null }, "auth.login", account.id);
  } else {
    const candidate = staffAccount(name);
    if (!await verifyPassword(password, candidate?.passwordHash) || !candidate) return "Tên đăng nhập hoặc mật khẩu không đúng.";
    const staff = staffAccount(name);
    if (!staff || staff.id !== candidate.id || staff.passwordHash !== candidate.passwordHash) return "Tên đăng nhập hoặc mật khẩu không đúng.";
    if (staff.role === "school" ? staff.id !== schoolAccount : schoolAccount !== null) {
      return staff.role === "school" && schoolAccount === null ? "Hãy dùng link đăng nhập riêng được Ban tổ chức cấp." : "Tên đăng nhập hoặc mật khẩu không đúng.";
    }
    if (staff.role === "super") {
      const tick = staff.totpSecret ? totpTick(staff.totpSecret, otp) : undefined;
      if (tick === undefined || !redeemTotp(staff.id, tick)) return "Mã xác thực không đúng hoặc đã dùng.";
    }
    token = startStaffSession(staff.id);
  }
  const jar = await cookies();
  jar.set(adminCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: adminPath,
    maxAge: sessionDuration / 1000,
  });
  if (schoolAccount) redirect(`${adminPath}?m=schools`);
  redirect(kind === "administrator" && form.get("returnTo") === "thu-thu" && isMailPreview() ? `${adminPath}/thu-thu` : adminPath);
}

export async function signOut() {
  if (!isAdminNetworkAllowed(await headers())) redirect(adminPath);
  const jar = await cookies();
  const token = jar.get(adminCookieName)?.value;
  const viewer = adminViewer(token);
  endAdminSession(token);
  endStaffSession(token);
  jar.set(adminCookieName, "", { path: adminPath, maxAge: 0 });
  redirect(viewer?.role === "school" ? schoolSignInPath(viewer.id) : adminPath);
}

export async function signInParticipant(_previous: string, form: FormData) {
  const input = form.get("email");
  const password = form.get("password");
  const failure = "Email hoặc mật khẩu không đúng, hoặc tài khoản chưa xác nhận email.";
  if (typeof input !== "string" || input.length > 254 || typeof password !== "string" || password.length > passwordMax) {
    return failure;
  }
  const email = input.trim().toLowerCase();
  if (!email || !password) return failure;
  if (!allowParticipantLogin(email)) return "Bạn đã thử quá nhiều lần. Hãy đợi vài phút.";
  const mode = verificationMode();
  const passwordHash = participantPassword(email, mode);
  if (!await verifyPassword(password, passwordHash) || !passwordHash) return failure;

  if (!await setParticipantSession(email, mode, { passwordHash })) return failure;
  const context = accessContextFromFields(form);
  redirect(context ? accessDestination(context) : "/tai-khoan");
}

async function setParticipantSession(email: string, mode: ReturnType<typeof verificationMode>, proof: Parameters<typeof startParticipantSession>[2]) {
  const jar = await cookies();
  const token = startParticipantSession(email, mode, proof);
  if (!token) return false;
  endParticipantSession(jar.get(participantCookieName)?.value);
  endParticipantSession(jar.get(legacyParticipantCookieName)?.value);
  jar.set(legacyParticipantCookieName, "", { path: "/tai-khoan", maxAge: 0 });
  jar.set(participantCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl().protocol === "https:",
    path: "/",
    maxAge: sessionDuration / 1000,
  });
  return true;
}

export async function continueRegistration(form: FormData) {
  const context = accessContextFromFields(form);
  const mode = verificationMode();
  const jar = await cookies();
  const sessionToken = (jar.get(participantCookieName) ?? jar.get(legacyParticipantCookieName))?.value;
  const participant = participantForSession(sessionToken, mode);
  if (!context || !participant || !sessionToken) redirect("/tai-khoan");
  if (!await setParticipantSession(participant.email, mode, { sessionToken })) redirect("/tai-khoan");
  redirect(accessDestination(context));
}

export async function signOutParticipant() {
  const jar = await cookies();
  endParticipantSession(jar.get(participantCookieName)?.value);
  endParticipantSession(jar.get(legacyParticipantCookieName)?.value);
  jar.set(legacyParticipantCookieName, "", { path: "/tai-khoan", maxAge: 0 });
  jar.set(participantCookieName, "", { path: "/", maxAge: 0 });
  redirect("/tai-khoan");
}

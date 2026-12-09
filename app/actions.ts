"use server";

import { adminPath } from "@/lib/admin-path";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { randomInt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { adminViewer, audit, configuredAdmin, endStaffSession, redeemTotp, schoolSignInPath, staffAccount, startStaffSession } from "@/lib/admin-operations";
import { totpTick } from "@/lib/totp";
import { appUrl, getVerificationDelivery, isMailPreview, sendAuthenticatorCode, sendVerification, verificationMode } from "@/lib/mail";
import {
  adminChallengeCookie, authenticatorEnrollment, beginAuthenticatorChallenge, challengeDuration, completeAuthenticatorChallenge,
  enableAuthenticatorSetup, hasAuthenticator, matchesAuthenticatorEmail, participantChallengeCookie, readAuthenticatorChallenge,
  type AuthenticatorState, type Challenge,
} from "@/lib/authenticator";
import { accessContextFromFields, accessContextParams, accessDestination } from "@/lib/access-context";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  isParticipantPassword, participantPasswordRule,
  passwordMax, readRegistration, registrationPolicyVersion, type RegistrationState,
} from "@/lib/registration";
import {
  adminCookieName, adminCredentials, allowAuthenticatorAttempt, allowAuthenticatorEmail, allowEmailRetry, allowParticipantLogin,
  allowRegistrationEmail, allowVerificationAttempt, confirmRegistration, endAdminSession,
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

const authExpired: AuthenticatorState = { message: "Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại." };
const authInvalid = "Mã xác thực không đúng hoặc đã dùng.";
const authLimited = "Bạn đã thử quá nhiều lần. Hãy đợi vài phút.";

async function showAuthenticatorSetup(name: string, enrollment: NonNullable<Challenge["enrollment"]>): Promise<AuthenticatorState> {
  const uri = new URL(`otpauth://totp/${encodeURIComponent(`TechFest:${name}`)}`);
  uri.search = new URLSearchParams({ secret: enrollment.secret, issuer: "TechFest" }).toString();
  const qr = await QRCode.toDataURL(uri.href, { width: 224 });
  return { step: "setup", setup: { ...enrollment, qr } };
}

function challengeOptions(path: string) {
  return { httpOnly: true, sameSite: "strict" as const, secure: appUrl().protocol === "https:", path, maxAge: challengeDuration / 1000 };
}

async function verifyAuthenticator(challenge: NonNullable<ReturnType<typeof readAuthenticatorChallenge>>, code: unknown,
  legacy?: (code: string) => boolean): Promise<AuthenticatorState | undefined> {
  const { data } = challenge;
  const step = data.enrollment ? "setup" : "otp";
  const allowed = allowAuthenticatorAttempt(`${data.type}:${data.id}`);
  if (allowed && completeAuthenticatorChallenge(challenge, code, legacy)) return;
  const state = data.enrollment ? await showAuthenticatorSetup(data.name, data.enrollment) : { step, recovery: !legacy } as const;
  return { ...state, message: allowed ? authInvalid : authLimited };
}

export async function signIn(_previous: AuthenticatorState, form: FormData): Promise<AuthenticatorState> {
  if (!isAdminNetworkAllowed(await headers())) return { message: "Mạng của bạn chưa được phép truy cập cổng quản trị." };
  const jar = await cookies();
  const prior = jar.get(adminChallengeCookie)?.value;
  const options = challengeOptions(adminPath);
  const failure = { message: "Tên đăng nhập hoặc mật khẩu không đúng." };
  if (form.get("stage") === "verify") {
    const challenge = readAuthenticatorChallenge(prior);
    if (!challenge) return authExpired;
    const data = challenge.data;
    if (data.type === "participant") return authExpired;
    if (data.type === "staff") {
      const staff = staffAccount(data.name);
      if (!staff || staff.id !== data.id || hash(staff.passwordHash) !== data.proof ||
          (staff.role === "school" ? staff.id !== data.schoolAccount : data.schoolAccount !== undefined)) return authExpired;
      const legacy = staff.role === "super" ? staff.totpSecret : undefined;
      if (staff.role === "super" && !legacy) return authExpired;
      const error = await verifyAuthenticator(challenge, form.get("otp"), legacy ? legacyAuthenticator(legacy, staff.id) : undefined);
      if (error) return error;
      return finishAdminLogin(startStaffSession(staff.id), data.schoolAccount ? `${adminPath}?m=schools` : adminPath);
    }
    const config = adminCredentials(data.type);
    const account = configuredAdmin(data.type);
    const passwordProof = config.passwordHash || config.password;
    if (!account?.active || account.username !== data.name || !passwordProof || hash(passwordProof) !== data.proof || !config.totpSecret) return authExpired;
    const error = await verifyAuthenticator(challenge, form.get("otp"), legacyAuthenticator(config.totpSecret, hash(config.totpSecret)));
    if (error) return error;
    audit({ id: account.id, name: account.username, role: data.type, scope: null }, "auth.login", account.id);
    return finishAdminLogin(startAdminSession(data.type), data.mailPreview && isMailPreview() ? `${adminPath}/thu-thu` : adminPath);
  }

  const username = form.get("username");
  const password = form.get("password");
  if (typeof username !== "string" || username.length > 64 || !username.trim() ||
      typeof password !== "string" || !password || password.length > passwordMax) return failure;
  const name = username.trim();
  if (!recordAdminLoginAttempt(name)) return { message: authLimited };
  const schoolAccount = form.get("schoolAccount");
  const configured = (["administrator", "super"] as const).map(kind => ({ kind, username: adminCredentials(kind).username }));
  const matching = configured.filter(account => account.username?.toLowerCase() === name.toLowerCase());
  const kind = configured.find(account => account.username === name)?.kind ?? (matching.length === 1 ? matching[0].kind : undefined);
  let data: Challenge;
  let recovery = false;
  if (kind) {
    if (schoolAccount !== null) return failure;
    const { passwordHash, password: legacyPassword, totpSecret } = adminCredentials(kind);
    const passwordProof = passwordHash || legacyPassword;
    const valid = passwordHash ? await verifyPassword(password, passwordHash) :
      Boolean(legacyPassword && timingSafeEqual(Buffer.from(hash(password), "hex"), Buffer.from(hash(legacyPassword), "hex")));
    const account = configuredAdmin(kind);
    if (!valid || !account?.active || !passwordProof) return failure;
    const mailPreview = kind === "administrator" && form.get("returnTo") === "thu-thu" && isMailPreview();
    if (!totpSecret) {
      if (options.secure) return { message: "Tài khoản cần cấu hình Authenticator." };
      audit({ id: account.id, name: account.username, role: kind, scope: null }, "auth.login", account.id);
      return finishAdminLogin(startAdminSession(kind), mailPreview ? `${adminPath}/thu-thu` : adminPath);
    }
    data = { type: kind, id: account.id, name: account.username, proof: hash(passwordProof), mailPreview };
  } else {
    const candidate = staffAccount(name);
    if (!await verifyPassword(password, candidate?.passwordHash) || !candidate) return failure;
    const staff = staffAccount(name);
    if (!staff || staff.id !== candidate.id || staff.passwordHash !== candidate.passwordHash) return failure;
    if (staff.role === "school" ? staff.id !== schoolAccount : schoolAccount !== null) {
      return staff.role === "school" && schoolAccount === null ? { message: "Hãy dùng link đăng nhập riêng được Ban tổ chức cấp." } : failure;
    }
    data = { type: "staff", id: staff.id, name, proof: hash(staff.passwordHash), schoolAccount: staff.role === "school" ? staff.id : undefined };
    recovery = staff.role !== "super";
    if (recovery && !hasAuthenticator(data)) data.enrollment = authenticatorEnrollment();
  }
  jar.set(adminChallengeCookie, beginAuthenticatorChallenge(data, prior), options);
  return data.enrollment ? showAuthenticatorSetup(data.name, data.enrollment) : { step: "otp", recovery };
}

function legacyAuthenticator(secret: string, account: string) {
  return (code: string) => {
    const tick = totpTick(secret, code);
    return tick !== undefined && redeemTotp(account, tick);
  };
}

async function finishAdminLogin(token: string, target: string): Promise<never> {
  const jar = await cookies();
  const options = challengeOptions(adminPath);
  jar.set(adminChallengeCookie, "", { ...options, maxAge: 0 });
  jar.set(adminCookieName, token, { ...options, sameSite: "lax", maxAge: sessionDuration / 1000 });
  redirect(target);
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

export async function signInParticipant(_previous: AuthenticatorState, form: FormData): Promise<AuthenticatorState> {
  const jar = await cookies();
  const prior = jar.get(participantChallengeCookie)?.value;
  const mode = verificationMode();
  const options = challengeOptions("/");
  if (form.get("stage") === "verify") {
    const challenge = readAuthenticatorChallenge(prior);
    if (!prior || !challenge || challenge.data.type !== "participant") return authExpired;
    const { data } = challenge;
    const passwordHash = participantPassword(data.id, mode);
    if (!passwordHash || hash(passwordHash) !== data.proof) return authExpired;
    if (data.emailProof) {
      if (!allowAuthenticatorAttempt(`participant:${data.id}`)) return { step: "email", message: authLimited };
      if (!matchesAuthenticatorEmail(challenge, prior, form.get("otp"))) return { step: "email", message: "Mã xác nhận email không đúng." };
      const enrollment = enableAuthenticatorSetup(challenge);
      return enrollment ? showAuthenticatorSetup(data.name, enrollment) : authExpired;
    }
    const error = await verifyAuthenticator(challenge, form.get("otp"));
    if (error) return error;
    if (!await setParticipantSession(data.id, mode, { passwordHash })) return authExpired;
    jar.set(participantChallengeCookie, "", { ...options, maxAge: 0 });
    const context = accessContextFromFields(form);
    redirect(context ? accessDestination(context) : "/tai-khoan");
  }

  const input = form.get("email");
  const password = form.get("password");
  const failure = { message: "Email hoặc mật khẩu không đúng, hoặc tài khoản chưa xác nhận email." };
  if (typeof input !== "string" || input.length > 254 || !input.trim() ||
      typeof password !== "string" || !password || password.length > passwordMax) return failure;
  const email = input.trim().toLowerCase();
  if (!allowParticipantLogin(email)) return { message: authLimited };
  const passwordHash = participantPassword(email, mode);
  if (!await verifyPassword(password, passwordHash) || !passwordHash || participantPassword(email, mode) !== passwordHash) return failure;

  const data: Challenge = { type: "participant", id: email, name: email, proof: hash(passwordHash) };
  if (hasAuthenticator(data)) {
    jar.set(participantChallengeCookie, beginAuthenticatorChallenge(data, prior), options);
    return { step: "otp", recovery: true };
  }

  const delivery = getVerificationDelivery();
  if (!delivery) return { message: "Dịch vụ gửi mã xác nhận chưa được cấu hình." };
  if (!allowAuthenticatorEmail(email)) return { message: "Bạn đã yêu cầu quá nhiều mã xác nhận. Vui lòng thử lại sau." };
  const code = randomInt(1_000_000).toString().padStart(6, "0");
  try {
    await sendAuthenticatorCode(delivery, email, code);
    jar.set(participantChallengeCookie, beginAuthenticatorChallenge(data, prior, code), options);
    return { step: "email" };
  } catch {
    return { message: "Chưa thể gửi mã xác nhận. Vui lòng thử lại sau." };
  }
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

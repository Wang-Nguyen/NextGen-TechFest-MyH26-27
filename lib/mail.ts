import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import nodemailer from "nodemailer";
import { isValidEmail, passwordResetMinutes, verificationMinutes, type DeliveryMode } from "./registration";
import { newToken } from "./store";
import { accessContextParams, type AccessContext } from "./access-context";

export const mailPreviewDirectory = resolve(".data/mail");

export function appUrl() {
  const onRailway = Boolean(process.env.RAILWAY_DEPLOYMENT_ID);
  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN;
  const url = new URL(process.env.APP_URL || (onRailway && railwayDomain ? `https://${railwayDomain}` : "http://127.0.0.1:3000"));
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("APP_URL must contain only the site origin.");
  }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (onRailway && (local || url.protocol !== "https:")) {
    throw new Error("Railway requires a public HTTPS APP_URL or RAILWAY_PUBLIC_DOMAIN.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new Error("APP_URL must use HTTPS outside localhost.");
  }
  return url;
}

export function isMailPreview() {
  if (process.env.NODE_ENV !== "development" || !["127.0.0.1", "localhost"].includes(appUrl().hostname)) return false;
  return process.env.MAIL_MODE === "preview";
}

export function getVerificationDelivery() {
  if (isMailPreview()) {
    return { transport: "preview", mode: "preview", from: "TechFest <no-reply@techfest.test>" } as const;
  }
  const from = process.env.MAIL_FROM?.trim();
  if (process.env.MAIL_MODE === "resend") {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const sender = process.env.RESEND_MAIL_FROM?.trim() || from;
    return sender && isValidEmail(sender) && apiKey
      ? { transport: "resend", mode: "smtp", from: sender, apiKey } as const
      : null;
  }
  if (process.env.MAIL_MODE === "brevo") {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    return from && isValidEmail(from) && apiKey
      ? { transport: "brevo", mode: "smtp", from, apiKey } as const
      : null;
  }
  if (process.env.MAIL_MODE === "mailjet") {
    const apiKey = process.env.MAILJET_API_KEY?.trim();
    const secretKey = process.env.MAILJET_SECRET_KEY?.trim();
    return from && isValidEmail(from) && apiKey && secretKey
      ? { transport: "mailjet", mode: "smtp", from, apiKey, secretKey } as const
      : null;
  }
  const smtp = URL.parse(process.env.SMTP_URL || "");
  if (process.env.MAIL_MODE === "preview" || !from || !smtp?.hostname ||
      (smtp.protocol !== "smtp:" && smtp.protocol !== "smtps:")) return null;

  if (!smtp.searchParams.has("connectionTimeout")) smtp.searchParams.set("connectionTimeout", "12000");
  if (!smtp.searchParams.has("greetingTimeout")) smtp.searchParams.set("greetingTimeout", "12000");
  if (!smtp.searchParams.has("socketTimeout")) smtp.searchParams.set("socketTimeout", "12000");
  if (!["127.0.0.1", "localhost"].includes(smtp.hostname)) {
    smtp.searchParams.delete("ignoreTLS");
    smtp.searchParams.delete("tls.rejectUnauthorized");
    if (smtp.protocol === "smtp:") smtp.searchParams.set("requireTLS", "true");
  }
  return { transport: "smtp", mode: "smtp", from, url: smtp.href } as const;
}

export function verificationMode(): DeliveryMode {
  return isMailPreview() ? "preview" : "smtp";
}

type AccountMailDelivery = NonNullable<ReturnType<typeof getVerificationDelivery>>;

export function sendAuthenticatorCode(delivery: AccountMailDelivery, email: string, code: string) {
  return deliverAccountMessage(delivery, {
    from: delivery.from, to: email, subject: "Thiết lập Authenticator cho TechFest",
    text: `Mã xác nhận: ${code}\n\nMã có hiệu lực trong 10 phút. Chỉ nhập mã trên website TechFest. Nếu bạn không yêu cầu liên kết Authenticator, hãy bỏ qua email này.`,
  });
}

export function sendVerification(delivery: AccountMailDelivery, email: string, token: string, context?: AccessContext, managed = false) {
  const introduction = managed ? "Ban tổ chức đã tạo tài khoản NEXTGEN TECHFEST 2027 cho bạn." : "Bạn vừa đăng ký tham gia NEXTGEN TECHFEST 2027.";
  const instruction = managed ? "Mở liên kết sau để tự đặt mật khẩu và đồng ý xử lý thông tin." : "Mở liên kết sau và nhập lại mật khẩu bạn đã chọn để xác nhận email.";
  return sendAccountEmail(delivery, email, token, context, {
    path: "/xac-nhan-email", subject: "Xác nhận đăng ký NEXTGEN TECHFEST 2027",
    heading: "Xác nhận đăng ký TechFest", button: "Xác nhận tài khoản", introduction, instruction, minutes: verificationMinutes,
  });
}

export function sendPasswordReset(delivery: AccountMailDelivery, email: string, token: string, context?: AccessContext) {
  return sendAccountEmail(delivery, email, token, context, {
    path: "/dat-lai-mat-khau", subject: "Đặt lại mật khẩu NEXTGEN TECHFEST 2027",
    heading: "Đặt lại mật khẩu TechFest", button: "Đặt lại mật khẩu",
    introduction: "TechFest đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.",
    instruction: "Mở liên kết sau, nhập mật khẩu mới và xác nhận lại mật khẩu.",
    minutes: passwordResetMinutes,
  });
}

export function sendParticipantEmailChange(delivery: AccountMailDelivery, email: string, token: string) {
  return sendAccountEmail(delivery, email, token, undefined, {
    path: "/tai-khoan/xac-nhan-email-moi", subject: "Xác nhận email mới của tài khoản TechFest",
    heading: "Xác nhận email mới", button: "Mở trang xác nhận",
    introduction: "Bạn vừa yêu cầu đổi địa chỉ email cho tài khoản TechFest.",
    instruction: "Mở liên kết bằng trình duyệt bạn dùng để gửi yêu cầu, rồi xác nhận địa chỉ email mới.",
    minutes: verificationMinutes,
  });
}

async function sendAccountEmail(delivery: AccountMailDelivery, email: string, token: string, context: AccessContext | undefined, content: {
  path: string; subject: string; heading: string; button: string; introduction: string; instruction: string; minutes: number;
}) {
  const { path, subject, heading, button, introduction, instruction, minutes } = content;
  const link = new URL(path, appUrl());
  link.searchParams.set("token", token);
  for (const [key, value] of accessContextParams(context)) link.searchParams.set(key, value);
  const expiry = `Liên kết có hiệu lực trong ${minutes} phút.`;
  const ignore = "Nếu bạn không gửi yêu cầu này, bạn có thể bỏ qua email.";
  const local = ["127.0.0.1", "localhost"].includes(link.hostname);
  const localNote = "Với bản chạy thử, hãy mở liên kết trên máy đang chạy TechFest.";
  const message = {
    from: delivery.from,
    to: email,
    subject,
    text: `${introduction}\n\n${instruction}\n${link.href}\n\n${expiry} ${ignore}${local ? `\n\n${localNote}` : ""}`,
  };

  const htmlLink = link.href.replaceAll("&", "&amp;");
  const html = `<!doctype html><html lang="vi"><body style="font-family:Arial,sans-serif;color:#142c5e">
        <h1>${heading}</h1>
        <p>${introduction} ${instruction}</p>
        <p><a href="${htmlLink}" style="display:inline-block;background:#255cc7;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">${button}</a></p>
        <p>Nếu nút không mở được, sao chép toàn bộ địa chỉ sau vào thanh địa chỉ của trình duyệt:</p>
        <p style="word-break:break-all">${htmlLink}</p>
        <p>${expiry} ${ignore}</p>
        ${local ? `<p>${localNote}</p>` : ""}
      </body></html>`;
  return deliverAccountMessage(delivery, message, html);
}

async function deliverAccountMessage(delivery: AccountMailDelivery, message: {
  from: string; to: string; subject: string; text: string;
}, html?: string) {
  if (delivery.transport !== "preview") {
    if (delivery.transport === "brevo") {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": delivery.apiKey, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          sender: { email: delivery.from, name: "TechFest" },
          to: [{ email: message.to }],
          subject: message.subject,
          textContent: message.text,
          htmlContent: html,
        }),
      });
      if (!response.ok) throw new Error(`Brevo did not accept the email (HTTP ${response.status}).`);
      return;
    }

    if (delivery.transport === "resend") {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${delivery.apiKey}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          from: `TechFest <${delivery.from}>`,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html,
        }),
      });
      if (!response.ok) throw new Error(`Resend did not accept the email (HTTP ${response.status}).`);
      return;
    }

    if (delivery.transport === "mailjet") {
      const credentials = Buffer.from(`${delivery.apiKey}:${delivery.secretKey}`).toString("base64");
      const response = await fetch("https://api.mailjet.com/v3.1/send", {
        method: "POST",
        redirect: "error",
        headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({ Messages: [{
          From: { Email: message.from, Name: "TechFest" },
          To: [{ Email: message.to }],
          Subject: message.subject,
          TextPart: message.text,
          HTMLPart: html,
          TrackClicks: "disabled",
          TrackOpens: "disabled",
        }] }),
      });
      if (!response.ok) throw new Error(`Mailjet did not accept the email (HTTP ${response.status}).`);
      const result: { Messages?: { Status?: string }[] } | null = await response.json().catch(() => null);
      if (result?.Messages?.[0]?.Status !== "success") throw new Error("Mailjet did not confirm acceptance of the email.");
      return;
    }

    const result = await nodemailer.createTransport(delivery.url).sendMail({ ...message, html });
    if (result.accepted.length !== 1) throw new Error("SMTP did not accept the recipient.");
    return;
  }

  const preview = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" })
    .sendMail({ ...message, textEncoding: "base64" });
  await mkdir(mailPreviewDirectory, { recursive: true });
  await writeFile(resolve(mailPreviewDirectory, `${Date.now()}-${newToken().slice(0, 16)}.eml`), preview.message, { flag: "wx" });
}

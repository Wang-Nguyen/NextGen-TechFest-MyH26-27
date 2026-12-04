import type { Metadata } from "next";
import { CircleAlert, MailCheck } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { accessAuthPath, accessContext, type AccessQuery } from "@/lib/access-context";
import { verificationMode } from "@/lib/mail";
import { verificationMinutes } from "@/lib/registration";
import { hasVerificationReceipt, registrationActivation, verificationReceiptCookie } from "@/lib/store";
import AccountAuthLayout from "../account-auth-layout";
import ConfirmForm from "./confirm-form";

export const metadata: Metadata = { title: "Xác nhận email" };

export default async function ConfirmPage({ searchParams }: {
  searchParams: Promise<AccessQuery & { token?: string | string[]; "ket-qua"?: string }>;
}) {
  const query = await searchParams;
  const { token, "ket-qua": result } = query;
  const context = accessContext(query);
  const success = result === "thanh-cong" &&
    hasVerificationReceipt((await cookies()).get(verificationReceiptCookie)?.value, verificationMode());
  const validToken = typeof token === "string" && /^[a-f0-9]{64}$/.test(token) ? token : undefined;
  const activation = validToken && !success ? registrationActivation(validToken, verificationMode()) : undefined;
  const canSubmit = activation?.status === "pending";
  const expired = activation?.status === "expired" || result === "het-han";
  const Icon = success || canSubmit ? MailCheck : CircleAlert;

  return (
    <AccountAuthLayout>
      <section aria-labelledby="confirm-email-title">
        <span className="account-auth-icon"><Icon size={22} aria-hidden="true" /></span>
        <h1 id="confirm-email-title">{success ? "Đã xác nhận email" : canSubmit ? "Kích hoạt tài khoản" : "Không thể xác nhận email"}</h1>
        <p className="auth-instructions">{success ? (context ? "Đăng nhập để tiếp tục đăng ký." : "Bạn đã hoàn tất đăng ký tham gia NEXTGEN TECHFEST 2027.")
          : canSubmit ? activation.needsConsent ? "Ban tổ chức đã mời bạn tham gia. Hãy đặt mật khẩu và đồng ý xử lý thông tin để kích hoạt tài khoản."
            : "Nhập lại mật khẩu bạn đã chọn khi đăng ký để xác nhận địa chỉ email."
          : expired
            ? `Liên kết đã hết hạn sau ${verificationMinutes} phút. Vui lòng gửi lại form đăng ký để nhận liên kết mới.`
            : "Liên kết không hợp lệ hoặc đã được thay thế. Vui lòng gửi lại form đăng ký để nhận liên kết mới."}</p>
        {canSubmit && validToken ? <ConfirmForm token={validToken} context={context} needsConsent={activation.needsConsent} /> : success
          ? <Link className="button primary" href={accessAuthPath("/tai-khoan", context)}>Đăng nhập TechFest</Link>
          : <Link className="button primary" href={accessAuthPath("/dang-ky-ngay-hoi", context)}>Về trang đăng ký</Link>}
      </section>
    </AccountAuthLayout>
  );
}

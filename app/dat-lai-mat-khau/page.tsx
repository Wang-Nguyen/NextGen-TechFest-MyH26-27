import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { accessAuthPath, accessContext, type AccessQuery } from "@/lib/access-context";
import { verificationMode } from "@/lib/mail";
import { hasParticipantPasswordReset, passwordResetReceiptCookie } from "@/lib/store";
import AccountAuthLayout from "../account-auth-layout";
import ResetForm from "./reset-form";

export const metadata: Metadata = { title: "Đặt lại mật khẩu", robots: { index: false, follow: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<AccessQuery & { token?: unknown; "ket-qua"?: unknown }> }) {
  const query = await searchParams;
  const context = accessContext(query);
  const success = !query.token && query["ket-qua"] === "thanh-cong" &&
    (await cookies()).get(passwordResetReceiptCookie)?.value === "1";
  const token = typeof query.token === "string" && hasParticipantPasswordReset(query.token, verificationMode()) ? query.token : undefined;
  return <AccountAuthLayout description="Đặt mật khẩu mới cho tài khoản TechFest của bạn.">
    <section aria-labelledby="password-reset-title">
      <span className="account-auth-icon"><LockKeyhole size={22} aria-hidden="true" /></span>
      <h1 id="password-reset-title">Đặt lại mật khẩu</h1>
      {success ? <div role="status">
        <p>Đã đổi mật khẩu. Bạn có thể đăng nhập bằng mật khẩu mới.</p>
        <Link className="button primary" href={accessAuthPath("/tai-khoan", context)}>Quay lại trang đăng nhập</Link>
      </div> : token ? <ResetForm token={token} context={context} /> : <>
        <p>Liên kết không hợp lệ, đã hết hạn hoặc đã được sử dụng.</p>
        <Link className="button primary" href={accessAuthPath("/quen-mat-khau", context)}>Yêu cầu liên kết mới</Link>
      </>}
    </section>
  </AccountAuthLayout>;
}

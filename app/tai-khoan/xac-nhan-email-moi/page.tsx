import { MailCheck } from "lucide-react";
import Link from "next/link";
import { pendingParticipantEmail, profileSession } from "@/lib/participant-profile";
import AccountAuthLayout from "../../account-auth-layout";
import { ConfirmProfileEmailForm } from "../profile-forms";

export const metadata = { title: "Xác nhận email mới", robots: { index: false, follow: false } };

export default async function ConfirmProfileEmailPage({ searchParams }: { searchParams: Promise<{ token?: unknown }> }) {
  const { token } = await searchParams;
  const session = await profileSession();
  const email = session && typeof token === "string" ? pendingParticipantEmail(session, token) : undefined;

  return <AccountAuthLayout>
    <section aria-labelledby="new-email-title">
      <span className="account-auth-icon"><MailCheck size={22} aria-hidden="true" /></span>
      <h1 id="new-email-title">Xác nhận email mới</h1>
      {email && typeof token === "string" ? <>
        <p className="auth-instructions">Sau khi xác nhận, bạn sẽ dùng <strong className="email-address">{email}</strong> để đăng nhập.</p>
        <ConfirmProfileEmailForm token={token} />
      </> : <>
        <p className="auth-instructions">Liên kết không còn hiệu lực hoặc được mở trong một phiên đăng nhập khác.</p>
        <Link href="/tai-khoan/chinh-sua" className="button primary">Về trang chỉnh sửa hồ sơ</Link>
      </>}
    </section>
  </AccountAuthLayout>;
}

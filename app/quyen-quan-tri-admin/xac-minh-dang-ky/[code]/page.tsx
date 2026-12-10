import { BadgeCheck } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminPath } from "@/lib/admin-path";
import { adminViewer, programRegistrationForVerification } from "@/lib/admin-operations";
import { verificationMode } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";

export const metadata = { title: "Xác minh đăng ký TechFest", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function VerifyProgramRegistration({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-f0-9]{32}$/.test(code)) notFound();
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  const registration = viewer && programRegistrationForVerification(viewer, code, verificationMode());
  if (viewer && !registration) notFound();

  return <main className="admin-login">
    <section className="admin-login-card" aria-labelledby="verification-title">
      <div className="admin-login-body">
        <h1 id="verification-title">Xác minh đăng ký</h1>
        {registration ? <>
          <p><BadgeCheck size={18} aria-hidden="true" /> Đăng ký hợp lệ</p>
          <dl>
            <dt>Người đăng ký</dt><dd>{registration.name}</dd>
            <dt>Chương trình</dt><dd>{registration.program}</dd>
          </dl>
          <Link href={adminPath} className="admin-login-home">Về trang quản trị</Link>
        </> : <>
          <p>Đăng nhập bằng tài khoản quản trị rồi mở lại mã QR để xác minh.</p>
          <Link href={adminPath} className="admin-login-home">Đăng nhập quản trị</Link>
        </>}
      </div>
    </section>
  </main>;
}

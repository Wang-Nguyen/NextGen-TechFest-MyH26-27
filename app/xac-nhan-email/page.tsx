import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { accessAuthPath, accessContext, type AccessQuery } from "@/lib/access-context";
import { verificationMode } from "@/lib/mail";
import { verificationMinutes } from "@/lib/registration";
import { hasVerificationReceipt, registrationNeedsConsent, verificationReceiptCookie } from "@/lib/store";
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
  const canSubmit = typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
  const needsConsent = canSubmit && registrationNeedsConsent(token, verificationMode());

  return (
    <main className="center-shell">
      <section className="surface confirmation" data-page-intro>
        <div className="state-icon" aria-hidden="true">{success ? "✓" : "✉"}</div>
        <h1>{success ? "Xác nhận tài khoản thành công" : needsConsent ? "Kích hoạt tài khoản TechFest" : canSubmit ? "Đang xác nhận email" : "Xác nhận tài khoản không thành công"}</h1>
        <p>{success ? (context ? "Email đã được xác nhận. Đăng nhập để tiếp tục đăng ký." : "Email của bạn đã được xác nhận. Bạn đã hoàn tất đăng ký tham gia NEXTGEN TECHFEST 2027.")
          : needsConsent ? "Tài khoản do Ban tổ chức tạo cho bạn. Vui lòng đồng ý xử lý thông tin để kích hoạt."
          : canSubmit ? "Trình duyệt đang tự động xác nhận địa chỉ email của bạn."
          : result === "het-han"
            ? `Liên kết đã hết hạn sau ${verificationMinutes} phút. Vui lòng gửi lại form đăng ký để nhận liên kết mới.`
            : "Liên kết không hợp lệ hoặc đã được thay thế. Vui lòng gửi lại form đăng ký để nhận liên kết mới."}</p>
        {canSubmit && !success ? <ConfirmForm token={token} context={context} needsConsent={needsConsent} /> : success
          ? <Link className="button secondary" href={accessAuthPath("/tai-khoan", context)}>Đăng nhập TechFest</Link>
          : <Link className="button secondary" href={accessAuthPath("/dang-ky-ngay-hoi", context)}>Về trang đăng ký</Link>}
      </section>
    </main>
  );
}

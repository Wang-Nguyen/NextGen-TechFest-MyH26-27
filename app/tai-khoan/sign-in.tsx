import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { AccessContext } from "@/lib/access-context";
import AccessContextFields from "../access-context-fields";
import "./microsoft-sign-in.css";

export default function MicrosoftSignIn({ context, admin, openMailPreview, error }: {
  context?: AccessContext; admin?: boolean; openMailPreview?: boolean; error?: unknown;
}) {
  const message = error === "unavailable" ? (admin
    ? "Đăng nhập Microsoft 365 chưa được cấu hình. Vui lòng liên hệ Ban tổ chức."
    : "Đăng nhập Microsoft 365 VHU chưa sẵn sàng. Vui lòng liên hệ Ban tổ chức.")
    : error === "denied" ? (admin
      ? "Tài khoản Microsoft 365 này chưa được cấp quyền truy cập."
      : "Tài khoản này chưa được phép đăng nhập TechFest. Hãy chọn tài khoản sinh viên VHU có đuôi @st.vhu.edu.vn.")
    : error === "failed" ? "Phiên đăng nhập Microsoft 365 chưa hoàn tất. Vui lòng thử lại." : undefined;

  return <form className="microsoft-sign-in" action="/auth/microsoft" method="post">
    {admin ? <input type="hidden" name="area" value="admin" /> : <AccessContextFields context={context} />}
    {openMailPreview && <input type="hidden" name="chuyen-den" value="thu-thu" />}
    {message && <p className="form-error" role="alert">{message}</p>}
    <button className="button secondary microsoft-sign-in-button" type="submit">
      <span className="microsoft-mark" aria-hidden="true"><i /><i /><i /><i /></span>
      <span>Đăng nhập với Microsoft 365</span>
      {admin && <ArrowRight size={17} aria-hidden="true" />}
    </button>
    {!admin && <p className="microsoft-sign-in-terms">
      Khi đăng nhập, bạn đồng ý với <Link href="/chinh-sach-bao-mat">chính sách bảo mật</Link> và{" "}
      <Link href="/dieu-khoan-va-dieu-kien">điều khoản sử dụng</Link>.
    </p>}
  </form>;
}

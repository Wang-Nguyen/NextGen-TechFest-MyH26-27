import { ArrowRight } from "lucide-react";
import "./microsoft-sign-in.css";

export default function MicrosoftSignIn({ openMailPreview, error }: {
  openMailPreview?: boolean; error?: unknown;
}) {
  const message = error === "unavailable" ? "Đăng nhập Microsoft 365 chưa được cấu hình. Vui lòng liên hệ Ban tổ chức."
    : error === "denied" ? "Tài khoản Microsoft 365 này chưa được cấp quyền truy cập."
    : error === "failed" ? "Phiên đăng nhập Microsoft 365 chưa hoàn tất. Vui lòng thử lại." : undefined;

  return <form className="microsoft-sign-in" action="/auth/microsoft" method="post">
    <input type="hidden" name="area" value="admin" />
    {openMailPreview && <input type="hidden" name="chuyen-den" value="thu-thu" />}
    {message && <p className="form-error" role="alert">{message}</p>}
    <button className="button secondary microsoft-sign-in-button" type="submit">
      <span className="microsoft-mark" aria-hidden="true"><i /><i /><i /><i /></span>
      <span>Đăng nhập với Microsoft 365</span>
      <ArrowRight size={17} aria-hidden="true" />
    </button>
  </form>;
}

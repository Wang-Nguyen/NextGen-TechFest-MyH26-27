"use client";

import Link from "next/link";
import { useActionState } from "react";
import { accessAuthPath, type AccessContext } from "@/lib/access-context";
import { passwordResetMinutes } from "@/lib/registration";
import AccessContextFields from "../access-context-fields";
import { requestPasswordReset } from "../password-recovery-actions";

export default function RecoveryForm({ context }: { context?: AccessContext }) {
  const [state, action, pending] = useActionState(requestPasswordReset, {});
  return <>
    {state.done ? <div className="auth-fields" role="status">
      <strong>Kiểm tra hộp thư</strong>
      <p>Nếu thông tin khớp với một tài khoản đủ điều kiện, liên kết đặt lại mật khẩu sẽ được gửi đến email đã xác nhận của tài khoản. Liên kết có hiệu lực trong {passwordResetMinutes} phút.</p>
      <p>Hãy kiểm tra mục Spam. Nếu dùng chung số điện thoại, hãy thử lại bằng email đăng ký.</p>
      <a href={accessAuthPath("/quen-mat-khau", context)}>Gửi yêu cầu khác</a>
    </div> : <form action={action} aria-busy={pending}>
      <AccessContextFields context={context} />
      {state.error && <p role="alert" className="form-error">{state.error}</p>}
      <div className="field">
        <label htmlFor="recovery-identity">Email hoặc số điện thoại đăng ký</label>
        <input id="recovery-identity" name="identity" autoComplete="username" autoCapitalize="none"
          spellCheck={false} aria-invalid={state.error ? true : undefined} required maxLength={254} />
      </div>
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang xử lý…" : "Gửi liên kết đặt lại"}</button>
    </form>}
    <p className="account-auth-footer"><Link href={accessAuthPath("/tai-khoan", context)}>Quay lại trang đăng nhập</Link></p>
  </>;
}

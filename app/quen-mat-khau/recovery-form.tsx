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
      <p>Nếu email này thuộc một tài khoản đủ điều kiện, TechFest sẽ gửi liên kết đặt lại mật khẩu đến địa chỉ đó. Liên kết có hiệu lực trong {passwordResetMinutes} phút.</p>
      <p>Hãy kiểm tra cả mục Spam.</p>
      <a href={accessAuthPath("/quen-mat-khau", context)}>Gửi yêu cầu khác</a>
    </div> : <form action={action} aria-busy={pending}>
      <AccessContextFields context={context} />
      {state.error && <p role="alert" className="form-error">{state.error}</p>}
      <div className="field">
        <label htmlFor="recovery-email">Email đăng ký</label>
        <input id="recovery-email" name="email" type="email" autoComplete="email" autoCapitalize="none"
          spellCheck={false} aria-invalid={state.error ? true : undefined} required maxLength={254} />
      </div>
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang xử lý…" : "Gửi liên kết đặt lại"}</button>
    </form>}
    <p className="account-auth-footer"><Link href={accessAuthPath("/tai-khoan", context)}>Quay lại trang đăng nhập</Link></p>
  </>;
}

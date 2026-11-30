"use client";

import { useActionState } from "react";
import { signIn } from "../actions";
import PasswordField from "../password-field";

export default function SignIn({ openMailPreview = false, showOtp = false, schoolAccount }: {
  openMailPreview?: boolean; showOtp?: boolean; schoolAccount?: string;
}) {
  const [message, action, pending] = useActionState(signIn, "");
  return (
    <form action={action} aria-busy={pending}>
      {openMailPreview && <input type="hidden" name="returnTo" value="thu-thu" />}
      {schoolAccount && <input type="hidden" name="schoolAccount" value={schoolAccount} />}
      {message && <p role="alert" className="form-error">{message}</p>}
      <div className="auth-fields">
        <div className="field">
          <label htmlFor="admin-username">Tên đăng nhập</label>
          <input required id="admin-username" name="username" autoComplete="username" maxLength={64} placeholder="Nhập tên đăng nhập" />
        </div>
        <PasswordField id="admin-password" label={schoolAccount ? "Mật khẩu" : "Mật khẩu quản trị"} />
        {showOtp && <div className="field"><label htmlFor="admin-otp">Mã xác thực Super Admin</label><input id="admin-otp" name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} /></div>}
      </div>
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { signIn } from "../actions";
import PasswordField from "../password-field";
import AuthenticatorFields from "../authenticator-fields";

export default function SignIn({ openMailPreview = false, schoolAccount }: {
  openMailPreview?: boolean; schoolAccount?: string;
}) {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} aria-busy={pending}>
      {state.step ? <AuthenticatorFields state={state} pending={pending} /> : <>
      {openMailPreview && <input type="hidden" name="returnTo" value="thu-thu" />}
      {schoolAccount && <input type="hidden" name="schoolAccount" value={schoolAccount} />}
      {state.message && <p role="alert" className="form-error">{state.message}</p>}
      <div className="auth-fields">
        <div className="field">
          <label htmlFor="admin-username">Tên đăng nhập</label>
          <input required id="admin-username" name="username" autoComplete="username" maxLength={64} placeholder="Nhập tên đăng nhập" />
        </div>
        <PasswordField id="admin-password" label={schoolAccount ? "Mật khẩu" : "Mật khẩu quản trị"} />
      </div>
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      </>}
    </form>
  );
}

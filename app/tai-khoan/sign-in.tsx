"use client";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import Link from "next/link";
import { accessAuthPath, type AccessContext } from "@/lib/access-context";
import { signInParticipant } from "../actions";
import AccessContextFields from "../access-context-fields";
import PasswordField from "../password-field";
import AuthenticatorFields from "../authenticator-fields";

export default function ParticipantSignIn({ context }: { context?: AccessContext }) {
  const [state, action, pending] = useActionState(signInParticipant, {});
  return <form action={action} aria-busy={pending}>
    <AccessContextFields context={context} />
    {state.step ? <AuthenticatorFields state={state} pending={pending} /> : <>
    {state.message && <p role="alert" className="form-error">{state.message}</p>}
    <div className="auth-fields">
      <div className="field"><label htmlFor="login-email">Email đăng ký</label>
        <div className="account-input">
          <Mail size={17} aria-hidden="true" />
          <input id="login-email" name="email" type="email" placeholder="ban@example.com" autoComplete="username" required maxLength={254} />
        </div>
      </div>
      <PasswordField id="login-password" />
    </div>
    <p className="account-auth-recovery"><Link href={accessAuthPath("/quen-mat-khau", context)}>Quên mật khẩu?</Link></p>
    <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </>}
  </form>;
}

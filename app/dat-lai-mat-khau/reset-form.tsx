"use client";

import Link from "next/link";
import { useActionState } from "react";
import { accessAuthPath, type AccessContext } from "@/lib/access-context";
import { participantPasswordMax, participantPasswordMin, participantPasswordPattern, participantPasswordRule } from "@/lib/registration";
import AccessContextFields from "../access-context-fields";
import PasswordField from "../password-field";
import { resetParticipantPassword } from "../password-recovery-actions";

export default function ResetForm({ token, context }: { token: string; context?: AccessContext }) {
  const [state, action, pending] = useActionState(resetParticipantPassword, {});
  return <>
    <form action={action} aria-busy={pending}>
      <input type="hidden" name="token" value={token} />
      <AccessContextFields context={context} />
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <div className="auth-fields">
        <PasswordField id="new-password" label="Mật khẩu mới" create minLength={participantPasswordMin}
          maxLength={participantPasswordMax} pattern={participantPasswordPattern} hint={participantPasswordRule} />
        <PasswordField id="confirm-new-password" name="confirmPassword" label="Xác nhận mật khẩu mới" create
          minLength={participantPasswordMin} maxLength={participantPasswordMax} />
      </div>
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang lưu…" : "Đổi mật khẩu"}</button>
    </form>
    <p className="account-auth-footer"><Link href={accessAuthPath("/quen-mat-khau", context)}>Yêu cầu liên kết mới</Link></p>
  </>;
}

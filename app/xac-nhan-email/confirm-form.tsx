"use client";

import { useActionState } from "react";
import type { AccessContext } from "@/lib/access-context";
import { participantPasswordMax, participantPasswordMin, participantPasswordPattern, participantPasswordRule } from "@/lib/registration";
import AccountConsent from "../account-consent";
import { verifyEmail } from "../actions";
import AccessContextFields from "../access-context-fields";
import PasswordField from "../password-field";

export default function ConfirmForm({ token, context, needsConsent }: { token: string; context?: AccessContext; needsConsent: boolean }) {
  const [message, action, pending] = useActionState(verifyEmail, "");

  return (
    <form action={action} aria-busy={pending}>
      <input type="hidden" name="token" value={token} />
      <AccessContextFields context={context} />
      {message && <p className="form-error" role="alert">{message}</p>}
      {needsConsent ? <PasswordField label="Tạo mật khẩu" create minLength={participantPasswordMin} maxLength={participantPasswordMax}
        pattern={participantPasswordPattern} hint={participantPasswordRule} /> : <PasswordField label="Mật khẩu đã chọn khi đăng ký" />}
      {needsConsent && <AccountConsent id="activation-consent" />}
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang xác nhận…" : "Xác nhận và kích hoạt"}</button>
    </form>
  );
}

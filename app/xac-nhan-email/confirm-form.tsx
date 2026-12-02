"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { AccessContext } from "@/lib/access-context";
import { participantPasswordMax, participantPasswordMin, participantPasswordPattern, participantPasswordRule, registrationPolicyVersion } from "@/lib/registration";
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
      {needsConsent && <div className="signup-consent">
        <label className="check-option"><input type="checkbox" name="consent" value={registrationPolicyVersion} required />
          <span>Tôi đồng ý cho TechFest xử lý thông tin để kích hoạt tài khoản.</span>
        </label>
        <Link href="/quyen-rieng-tu" target="_blank" rel="noopener">Đọc thông tin quyền riêng tư</Link>
      </div>}
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang xác nhận…" : "Xác nhận và kích hoạt"}</button>
    </form>
  );
}

"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { AccessContext } from "@/lib/access-context";
import { registrationPolicyVersion } from "@/lib/registration";
import { verifyEmail } from "../actions";
import AccessContextFields from "../access-context-fields";

export default function ConfirmForm({ token, context, needsConsent }: { token: string; context?: AccessContext; needsConsent: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const submittedToken = useRef<string | null>(null);

  useEffect(() => {
    if (needsConsent || !form.current || submittedToken.current === token) return;
    submittedToken.current = token;
    form.current.requestSubmit();
  }, [token, needsConsent]);

  return (
    <form ref={form} action={verifyEmail}>
      <input type="hidden" name="token" value={token} />
      <AccessContextFields context={context} />
      {needsConsent && <div className="signup-consent">
        <label className="check-option"><input type="checkbox" name="consent" value={registrationPolicyVersion} required />
          <span>Tôi đồng ý cho TechFest xử lý thông tin để kích hoạt tài khoản.</span>
        </label>
        <Link href="/quyen-rieng-tu" target="_blank" rel="noopener">Đọc thông tin quyền riêng tư</Link>
      </div>}
      <button className="button secondary" type="submit">{needsConsent ? "Xác nhận và kích hoạt" : "Thử xác nhận lại"}</button>
    </form>
  );
}

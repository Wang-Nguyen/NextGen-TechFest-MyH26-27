import Link from "next/link";
import { registrationPolicyVersion } from "@/lib/registration";

export default function AccountConsent({ id, accepted, error }: { id: string; accepted?: boolean; error?: string }) {
  return <div className="signup-consent">
    <div className="check-option">
      <input id={id} type="checkbox" name="consent" value={registrationPolicyVersion} required defaultChecked={accepted}
        aria-labelledby={`${id}-copy`} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
      <span id={`${id}-copy`}>
        <label htmlFor={id}>Tôi đồng ý với</label>{" "}
        <Link href="/chinh-sach-bao-mat" target="_blank" rel="noopener">chính sách bảo mật</Link>{" "}
        cùng các <Link href="/dieu-khoan-va-dieu-kien" target="_blank" rel="noopener">điều khoản và điều kiện</Link>.
      </span>
    </div>
    {error && <small className="field-error" id={`${id}-error`}>{error}</small>}
  </div>;
}

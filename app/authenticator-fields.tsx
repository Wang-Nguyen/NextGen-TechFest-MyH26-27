"use client";

import Image from "next/image";
import { useId, useState } from "react";
import type { AuthenticatorState } from "@/lib/authenticator";

export default function AuthenticatorFields({ state, pending }: { state: AuthenticatorState; pending: boolean }) {
  const id = useId();
  const [recovering, setRecovering] = useState(false);
  const email = state.step === "email";
  const recovery = state.step === "otp" && state.recovery && recovering;
  const label = email ? "Mã xác nhận email" : recovery ? "Mã khôi phục" : "Mã từ Authenticator";
  return <>
    <input type="hidden" name="stage" value="verify" />
    {state.message && <p className="form-error" role="alert">{state.message}</p>}
    <div className="auth-fields">
      {email && <p>Nhập mã 6 số TechFest vừa gửi đến email đăng ký để liên kết Authenticator.</p>}
      {state.step === "otp" && <p>{recovery ? "Nhập một trong các mã khôi phục bạn đã lưu." : "Mở ứng dụng Authenticator và nhập mã 6 số của TechFest."}</p>}
      {state.setup && <div className="authenticator-setup">
        <h2>Thiết lập Authenticator</h2>
        <p>Quét mã QR bằng Google Authenticator hoặc Microsoft Authenticator, rồi nhập mã 6 số trong ứng dụng.</p>
        <Image src={state.setup.qr} alt="Mã QR thiết lập Authenticator" width={224} height={224} unoptimized />
        <details>
          <summary>Nhập khóa thiết lập thủ công</summary>
          <code>{state.setup.secret}</code>
        </details>
        <details open>
          <summary>Mã khôi phục</summary>
          <p>Lưu các mã này ở nơi an toàn để dùng khi mất điện thoại. Mỗi mã chỉ dùng được một lần.</p>
          <ul>{state.setup.recoveryCodes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
          <label className="check-option"><input type="checkbox" required /> Tôi đã lưu mã khôi phục</label>
        </details>
      </div>}
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input key={label} id={id} name="otp" required autoComplete="one-time-code" autoFocus
          spellCheck={false} inputMode={recovery ? "text" : "numeric"} maxLength={recovery ? 16 : 6}
          pattern={recovery ? "[a-fA-F0-9]{16}" : "[0-9]{6}"} />
      </div>
    </div>
    <div className="authenticator-actions">
      <button className="button primary" type="submit" disabled={pending}>{pending ? "Đang xác thực…" : "Xác thực"}</button>
      {state.step === "otp" && state.recovery && <button type="button" className="button" disabled={pending} onClick={() => setRecovering(!recovering)}>
        {recovery ? "Dùng mã Authenticator" : "Dùng mã khôi phục"}
      </button>}
      <button type="button" className="button" disabled={pending} onClick={() => window.location.reload()}>Quay lại đăng nhập</button>
    </div>
  </>;
}

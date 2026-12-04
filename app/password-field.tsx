"use client";

import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { passwordMax } from "@/lib/registration";

export default function PasswordField({ id = "password", name = "password", label = "Mật khẩu", create = false, minLength, maxLength = passwordMax, pattern, hint, showHint = true, error }: {
  id?: string; name?: string; label?: string; create?: boolean; minLength?: number; maxLength?: number; pattern?: string; hint?: string; showHint?: boolean; error?: string;
}) {
  const [visible, setVisible] = useState(false);
  const visibleHint = showHint ? hint : undefined;
  const descriptionId = error ? id + "-error" : visibleHint ? id + "-hint" : undefined;
  return <div className="field password-field">
    <label htmlFor={id}>{label}</label>
    <div className="password-input">
      <LockKeyhole size={17} aria-hidden="true" />
      <input id={id} name={name} type={visible ? "text" : "password"} autoComplete={create ? "new-password" : "current-password"}
        required minLength={minLength} maxLength={maxLength} pattern={pattern} title={hint} placeholder={create ? "Tạo mật khẩu" : "Nhập mật khẩu"}
        aria-invalid={error ? true : undefined} aria-describedby={descriptionId} />
      <button type="button" aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"} aria-controls={id}
        onClick={() => setVisible(!visible)}>{visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</button>
    </div>
    {error ? <small className="field-error" id={descriptionId} role="alert">{error}</small> :
      visibleHint ? <small className="input-hint" id={descriptionId}>{visibleHint}</small> : null}
  </div>;
}

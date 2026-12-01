"use client";

import { useActionState, useState, type ClipboardEvent, type FormEvent } from "react";
import { MailCheck, UserRoundPlus } from "lucide-react";
import Link from "next/link";
import { accessAuthPath, type AccessContext } from "@/lib/access-context";
import { register } from "./actions";
import {
  fields, participantPasswordMax, participantPasswordMin, participantPasswordPattern, participantPasswordRule,
  registrationNameError, registrationPolicyVersion, verificationMinutes, type RegistrationState,
} from "@/lib/registration";
import BirthDateFields from "./birth-date-fields";
import AccessContextFields from "./access-context-fields";
import PasswordField from "./password-field";

const initialState: RegistrationState = { status: "idle" };
type NameField = "lastName" | "firstName";

function digitsOnly(value: string) {
  return value.replace(/[^0-9]/g, "");
}

function filterPhoneInput(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const digits = digitsOnly(input.value).slice(0, input.maxLength);
  if (digits === input.value) return;
  const caret = Math.min(digits.length, digitsOnly(input.value.slice(0, input.selectionStart ?? input.value.length)).length);
  input.value = digits;
  input.setSelectionRange(caret, caret);
}

function pastePhone(event: ClipboardEvent<HTMLInputElement>) {
  event.preventDefault();
  const input = event.currentTarget;
  const pasted = event.clipboardData.getData("text").trim();
  if (pasted.startsWith("+") && !pasted.startsWith("+84")) return;
  const digits = digitsOnly(pasted.replace(/^\+84/, ""));
  if (!digits) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const available = input.maxLength - (input.value.length - (end - start));
  input.setRangeText(digits.slice(0, Math.max(0, available)), start, end, "end");
}

export default function RegistrationForm({ today, context }: { today: string; context?: AccessContext }) {
  const [state, action, pending] = useActionState(register, initialState);
  const [nameFeedback, setNameFeedback] = useState<Partial<Record<NameField, { value: string; message?: string }>>>({});
  const loginHref = accessAuthPath("/tai-khoan", context);
  const signupHref = accessAuthPath("/dang-ky-ngay-hoi", context);

  function updateNameFeedback(name: NameField, input: HTMLInputElement, composing = false) {
    const message = !composing && input.value ? registrationNameError(input.value) : undefined;
    input.setCustomValidity(message ?? "");
    setNameFeedback(current => ({ ...current, [name]: { value: input.value, message } }));
  }

  if (state.status === "existing") {
    return <section className="confirmation registration-result" aria-live="polite">
      <div className="state-icon"><MailCheck aria-hidden="true" /></div>
      <h1>Tài khoản đã kích hoạt</h1>
      <p>Đăng nhập với email và mật khẩu đã đăng ký để tiếp tục.</p>
      <Link className="button primary" href={loginHref}>Đến trang đăng nhập</Link>
      <a className="button secondary" href={signupHref}>Dùng email khác</a>
    </section>;
  }
  if (state.status === "sent" || state.status === "preview") {
    const preview = state.status === "preview";
    return (
      <section className="confirmation registration-result" aria-live="polite">
        <div className="state-icon"><MailCheck aria-hidden="true" /></div>
        <h1>{preview ? "Kiểm tra thư thử" : "Kiểm tra hộp thư"}</h1>
        {preview ? (
          <>
            <p>Thư xác nhận cho <strong className="email-address">{state.email}</strong> đã vào hộp thư thử. Mở liên kết trong thư để tự động xác nhận trong vòng {verificationMinutes} phút.</p>
            <a className="button primary" href="/admin/thu-thu" target="_blank" rel="noopener">Mở hộp thư thử <span aria-hidden="true">↗</span></a>
          </>
        ) : (
          <>
            <p>Hãy kiểm tra mail <strong className="email-address">{state.email}</strong> để xác nhận tài khoản.</p>
            <p>Mở liên kết trong thư để tự động xác nhận. Liên kết có hiệu lực trong {verificationMinutes} phút.</p>
            <p>Hãy kiểm tra cả thư rác. Nếu vẫn chưa nhận được email, bạn có thể gửi lại form sau một phút.</p>
          </>
        )}
        <Link className={preview ? "button secondary" : "button primary"} href={loginHref}>Quay lại trang đăng nhập</Link>
        <a className="button secondary" href={signupHref}>Quay lại form đăng ký</a>
      </section>
    );
  }
  return (
    <section className="signup" aria-labelledby="registration-title">
      <header className="signup-heading">
        <span className="account-auth-icon"><UserRoundPlus size={22} aria-hidden="true" /></span>
        <h1 id="registration-title">Đăng ký tài khoản</h1>
        <p>Xác nhận email để kích hoạt tài khoản TechFest.</p>
      </header>
      <form className="signup-form auth-form" action={action} aria-busy={pending}>
        <AccessContextFields context={context} />
        {state.message && <p className="form-error" role="alert">{state.message}</p>}
        <fieldset className="signup-fieldset">
          <legend>Thông tin cá nhân</legend>
          <div className="field-grid">
            {fields.map(({ name, label, ...input }) => {
              const isName = name === "lastName" || name === "firstName";
              const feedback = isName ? nameFeedback[name] : undefined;
              const error = feedback?.message ?? (!feedback || feedback.value.trim() === state.values?.[name] ? state.errors?.[name] : undefined);
              if (name === "birthDate") return <BirthDateFields key={name} maxDate={today} value={state.values?.birthDate} error={error} />;
              const control = <input {...input} id={name} name={name} required={name !== "studentId"} defaultValue={state.values?.[name]}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${name}-error` : undefined}
                onInput={isName ? event => updateNameFeedback(name, event.currentTarget, (event.nativeEvent as InputEvent).isComposing) :
                  name === "phone" ? filterPhoneInput : undefined}
                onCompositionEnd={isName ? event => updateNameFeedback(name, event.currentTarget) : undefined}
                onPaste={name === "phone" ? pastePhone : undefined}
                onBlur={name === "phone" ? event => {
                  const input = event.currentTarget;
                  if (input.validity.valid) input.value = input.value.replace(/^0/, "");
                } : undefined} />;
              return <div className="field" key={name}>
                <label htmlFor={name}>{label}</label>
                {name === "phone" ? <div className="account-input">
                  <span className="account-input-prefix">+84</span>{control}
                </div> : control}
                {isName ? <small className="field-error" id={`${name}-error`} aria-live="polite">{error}</small> :
                  error && <small className="field-error" id={`${name}-error`}>{error}</small>}
              </div>;
            })}
            <div className="wide"><PasswordField create minLength={participantPasswordMin}
              maxLength={participantPasswordMax} pattern={participantPasswordPattern} hint={participantPasswordRule}
              error={state.errors?.password} /></div>
          </div>
        </fieldset>
        <div className="signup-consent">
          <label className="check-option">
            <input type="checkbox" name="consent" value={registrationPolicyVersion} required defaultChecked={state.consentAccepted}
              aria-invalid={Boolean(state.errors?.consent)} aria-describedby={state.errors?.consent ? "signup-consent-error" : "signup-consent-policy"} />
            <span>Tôi đồng ý cho TechFest xử lý thông tin để tạo và xác nhận tài khoản.</span>
          </label>
          <Link id="signup-consent-policy" href="/quyen-rieng-tu" target="_blank" rel="noopener">Đọc thông tin quyền riêng tư</Link>
          {state.errors?.consent && <small className="field-error" id="signup-consent-error">{state.errors.consent}</small>}
        </div>
        <button className="button primary signup-submit" type="submit" disabled={pending}>
          {pending ? "Đang gửi…" : "Đăng ký tài khoản"}
        </button>
      </form>
      <p className="account-auth-footer">Đã có tài khoản? <Link href={loginHref}>Đăng nhập</Link></p>
    </section>
  );
}

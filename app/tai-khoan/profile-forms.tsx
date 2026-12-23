"use client";

import Image from "next/image";
import { useActionState, useState, useSyncExternalStore } from "react";
import type { AccessContext } from "@/lib/access-context";
import { earliestBirthYear, participantAvatarMaxBytes, registrationNamePattern, readVietnamMobile, studentIdPattern, todayInVietnam, vietnamPhoneMaxLength } from "@/lib/registration";
import type { ProfileDetails } from "@/lib/participant-profile";
import AccessContextFields from "../access-context-fields";
import { updateProfile } from "./profile-actions";

const subscribe = () => () => {};

const fields = [
  { name: "lastName", label: "Họ", autoComplete: "family-name", maxLength: 60, pattern: registrationNamePattern, required: true, type: "text" },
  { name: "firstName", label: "Tên", autoComplete: "given-name", maxLength: 60, pattern: registrationNamePattern, required: true, type: "text" },
  { name: "birthDate", label: "Ngày sinh", autoComplete: "bday", type: "date", min: `${earliestBirthYear}-01-01`, max: todayInVietnam() },
  { name: "phone", label: "Số điện thoại", autoComplete: "tel-national", type: "tel", maxLength: vietnamPhoneMaxLength },
  { name: "studentId", label: "Mã số học sinh", type: "text", pattern: studentIdPattern, maxLength: 25 },
] as const;

function nationalNumber(value: string) {
  return value.replace(/[ ().-]/g, "").replace(/^(?:\+84|84(?=\d{9}$))?0?/, "");
}

export function PersonalDetailsForm({ profile, context, email, verified }: { email: string; verified: boolean; profile: ProfileDetails; context?: AccessContext }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [state, action, pending] = useActionState(updateProfile, {});
  const [details, setDetails] = useState({ ...profile, phone: nationalNumber(profile.phone) });
  const [fileError, setFileError] = useState("");
  const avatarError = fileError || (state.field === "avatar" ? state.message : undefined);
  const needsCode = !verified || readVietnamMobile(details.phone) !== profile.phone;
  const sent = needsCode && state.sent === details.phone;
  return <form action={action} onReset={event => event.preventDefault()} aria-busy={pending}>
    <AccessContextFields context={context} />
    <div className="field setup-email">
      <label htmlFor="verified-email">Email đã xác nhận</label>
      <input type="email" disabled id="verified-email" value={email} />
    </div>
    <p className="profile-email-note">Vui lòng điền đủ thông tin bên dưới. Bạn có thể bổ sung ảnh đại diện sau.</p>
    <div className="field-grid">
      {fields.map(({ name, label, ...props }) => {
        const error = state.field === name && state.message;
        const input = <input {...props} disabled={!ready} required id={`profile-${name}`} name={name} value={details[name]}
            onChange={event => setDetails({ ...details, [name]: name === "phone" ? nationalNumber(event.target.value) : event.target.value })}
            aria-invalid={error ? true : undefined} aria-describedby={[name === "phone" && "profile-prefix", error && `profile-${name}-error`].filter(Boolean).join(" ") || undefined} />;
        return <div className="field" key={name}>
          <label htmlFor={`profile-${name}`}>{label}</label>
          {name === "phone" ? <div className="profile-phone">
            <span id="profile-prefix">+84</span>
            {input}
          </div> : input}
          {error && <small className="field-error" id={`profile-${name}-error`} role="alert">{error}</small>}
        </div>;
      })}
      <div className="field">
        <label htmlFor="profile-gender">Giới tính</label>
        <select disabled={!ready} required name="gender" id="profile-gender" value={details.gender}
          onChange={event => setDetails({ ...details, gender: event.target.value as ProfileDetails["gender"] })}>
          <option value="">Chưa chọn</option>
          <option value="male">Nam</option>
          <option value="female">Nữ</option>
        </select>
      </div>
    </div>
    {verified && <div className="profile-avatar-edit">
      {!!profile.avatarAt && <Image src={`/tai-khoan/anh-dai-dien?v=${profile.avatarAt}`} width={64} height={64}
        className="profile-avatar" alt="Ảnh đại diện hiện tại" unoptimized />}
      <div className="field">
        <label htmlFor="profile-avatar-file">Ảnh đại diện</label>
        <input id="profile-avatar-file" type="file" name="avatar" accept="image/jpeg,image/png,image/webp"
          onChange={event => {
            const input = event.currentTarget;
            const error = (input.files?.[0]?.size ?? 0) > participantAvatarMaxBytes ? "Chọn ảnh tối đa 800 KB." : "";
            input.setCustomValidity(error);
            setFileError(error);
          }}
          aria-invalid={avatarError ? true : undefined} aria-describedby={avatarError ? "profile-avatar-error" : "profile-avatar-help"} />
        {avatarError ? <small className="field-error" id="profile-avatar-error" role="alert">{avatarError}</small>
          : <small id="profile-avatar-help">JPG, PNG hoặc WebP, tối đa 800 KB.</small>}
        {!!profile.avatarAt && <label className="check-option"><input type="checkbox" name="removeAvatar" /> Xóa ảnh hiện tại</label>}
      </div>
    </div>}
    {needsCode && <section className="setup-sms">
      <h3>Xác thực số điện thoại</h3>
      {sent ? <>
        <p role="status">Mã OTP đã được gửi qua SMS đến +84 {details.phone}. Mã có hiệu lực tối đa 10 phút.</p>
        <div className="field"><label htmlFor="sms-code">Mã OTP gồm 6 chữ số</label>
          <input id="sms-code" name="otp" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required />
        </div>
      </> : <p>Chúng tôi sẽ gửi mã OTP gồm 6 chữ số qua SMS để xác thực số điện thoại của bạn.</p>}
    </section>}
    {state.message && (!state.field || state.field === "gender") && <p className="form-error" role="alert">{state.message}</p>}
    <div className="setup-actions">
      {(!needsCode || sent) && <button className="button primary" disabled={!ready || pending}>{pending ? "Đang xử lý…" : sent ? "Xác nhận và tiếp tục" : "Lưu thông tin"}</button>}
      {needsCode && <button className={sent ? "button festival-button outlined" : "button primary"} name="intent" value="send" formNoValidate={sent} disabled={!ready || pending}>
        {pending ? "Đang xử lý…" : sent ? "Gửi lại mã OTP" : "Gửi mã OTP qua SMS"}
      </button>}
    </div>
  </form>;
}

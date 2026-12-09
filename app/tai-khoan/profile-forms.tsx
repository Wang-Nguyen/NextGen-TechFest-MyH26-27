"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { earliestBirthYear, participantAvatarMaxBytes, registrationNamePattern, studentIdLabel, studentIdPattern, todayInVietnam, vietnamPhoneMaxLength } from "@/lib/registration";
import type { ProfileDetails } from "@/lib/participant-profile";
import PasswordField from "../password-field";
import { confirmProfileEmailChange, requestProfileEmailChange, updateProfile } from "./profile-actions";

const fields = [
  { name: "lastName", label: "Họ", autoComplete: "family-name", maxLength: 60, pattern: registrationNamePattern, required: true, type: "text" },
  { name: "firstName", label: "Tên", autoComplete: "given-name", maxLength: 60, pattern: registrationNamePattern, required: true, type: "text" },
  { name: "birthDate", label: "Ngày sinh", autoComplete: "bday", type: "date", min: `${earliestBirthYear}-01-01`, max: todayInVietnam() },
  { name: "phone", label: "Số điện thoại", autoComplete: "tel-national", type: "tel", maxLength: vietnamPhoneMaxLength },
  { name: "studentId", label: studentIdLabel, type: "text", pattern: studentIdPattern, maxLength: 25 },
] as const;

export function PersonalDetailsForm({ profile }: { profile: ProfileDetails }) {
  const [state, action, pending] = useActionState(updateProfile, {});
  const [details, setDetails] = useState({ ...profile, phone: profile.phone.replace(/^\+84/, "") });
  const [fileError, setFileError] = useState("");
  const avatarError = fileError || (state.field === "avatar" ? state.message : undefined);
  return <form action={action} aria-busy={pending}>
    <div className="field-grid">
      {fields.map(({ name, label, ...props }) => {
        const error = state.field === name && state.message;
        return <div className="field" key={name}>
          <label htmlFor={`profile-${name}`}>{label}</label>
          <input {...props} id={`profile-${name}`} name={name} value={details[name]}
            onChange={event => setDetails({ ...details, [name]: event.target.value })}
            aria-invalid={error ? true : undefined} aria-describedby={error ? `profile-${name}-error` : undefined} />
          {error && <small className="field-error" id={`profile-${name}-error`} role="alert">{error}</small>}
        </div>;
      })}
      <div className="field">
        <label htmlFor="profile-gender">Giới tính</label>
        <select name="gender" id="profile-gender" value={details.gender}
          onChange={event => setDetails({ ...details, gender: event.target.value as ProfileDetails["gender"] })}>
          <option value="">Chưa chọn</option>
          <option value="male">Nam</option>
          <option value="female">Nữ</option>
        </select>
      </div>
    </div>
    <div className="profile-avatar-edit">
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
    </div>
    {state.message && (!state.field || state.field === "gender") && <p className="form-error" role="alert">{state.message}</p>}
    <button className="button primary" disabled={pending}>{pending ? "Đang lưu…" : "Lưu thông tin"}</button>
  </form>;
}

export function ProfileEmailForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(requestProfileEmailChange, {});
  const [newEmail, setNewEmail] = useState("");
  return <form action={action} aria-busy={pending}>
    <p className="profile-email-note">Email hiện tại <strong>{email}</strong></p>
    <div className="auth-fields">
      <div className="field">
        <label htmlFor="profile-new-email">Email mới</label>
        <input id="profile-new-email" type="email" name="newEmail" autoComplete="email" maxLength={254} required
          value={newEmail} onChange={event => setNewEmail(event.target.value)} aria-invalid={state.field === "newEmail" ? true : undefined}
          aria-describedby={state.field === "newEmail" ? "profile-new-email-error" : undefined} />
        {state.field === "newEmail" && <small className="field-error" id="profile-new-email-error" role="alert">{state.message}</small>}
      </div>
      <PasswordField id="profile-current-password" label="Mật khẩu hiện tại" error={state.field === "password" ? state.message : undefined} />
    </div>
    {state.message && !state.field && <p className={state.ok ? "profile-email-note" : "form-error"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
    <button className="button secondary" disabled={pending}>{pending ? "Đang gửi…" : "Gửi email xác nhận"}</button>
  </form>;
}

export function ConfirmProfileEmailForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(confirmProfileEmailChange, {});
  return <form action={action} aria-busy={pending}>
    <input type="hidden" name="token" value={token} />
    {state.message && <p className="form-error" role="alert">{state.message}</p>}
    <button className="button primary" disabled={pending}>{pending ? "Đang cập nhật…" : "Xác nhận email mới"}</button>
  </form>;
}

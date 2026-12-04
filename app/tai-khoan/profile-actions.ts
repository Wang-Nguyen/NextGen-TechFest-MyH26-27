"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { completeParticipantEmailChange } from "@/lib/admin-operations";
import { getVerificationDelivery, sendParticipantEmailChange } from "@/lib/mail";
import { verifyPassword } from "@/lib/password";
import { beginParticipantEmailChange, discardParticipantEmailChange, participantProfile, profileSession, saveParticipantProfile } from "@/lib/participant-profile";
import { participantAvatarMaxBytes, passwordMax, readRegistration, registrationEmailError } from "@/lib/registration";
import { allowParticipantEmailChange, participantPassword } from "@/lib/store";

type State = { message?: string; ok?: boolean; field?: string };
const needSignIn = "Vui lòng đăng nhập lại để tiếp tục.";
const personalFields = ["lastName", "firstName", "birthDate", "phone", "studentId"] as const;

export async function updateProfile(_previous: State, form: FormData): Promise<State> {
  const session = await profileSession();
  if (!session) return { message: needSignIn };
  const current = participantProfile(session.email, session.mode);
  if (!current) return { message: needSignIn };
  const gender = form.get("gender");
  if (gender !== "" && gender !== "male" && gender !== "female") return { message: "Chọn giới tính hợp lệ.", field: "gender" };

  form.set("email", session.email);
  const { data, errors } = readRegistration(form);
  for (const name of personalFields) {
    const oldValue = name === "phone" ? current.phone.replace(/^\+84/, "") : current[name];
    if (form.get(name) === oldValue) data[name] = current[name];
    else if (errors[name]) return { message: errors[name], field: name };
  }

  const file = form.get("avatar");
  const remove = form.get("removeAvatar") === "on";
  let avatar: Uint8Array | null | undefined = remove ? null : undefined;
  if (file instanceof File && file.size > 0) {
    if (remove) return { message: "Chọn ảnh mới hoặc xóa ảnh hiện tại.", field: "avatar" };
    if (file.size > participantAvatarMaxBytes) return { message: "Chọn ảnh tối đa 800 KB.", field: "avatar" };
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const jpeg = buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
      const png = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const webp = buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP";
      if (!jpeg && !png && !webp) {
        return { message: "Chọn ảnh JPG, PNG hoặc WebP.", field: "avatar" };
      }
      avatar = await sharp(buffer, { limitInputPixels: 20_000_000 })
        .rotate().resize(320, 320, { fit: "cover", position: "centre" }).webp({ quality: 82 }).toBuffer();
    } catch {
      return { message: "Không đọc được ảnh. Hãy thử ảnh khác.", field: "avatar" };
    }
  }

  const result = saveParticipantProfile(session, { ...data, gender }, avatar);
  if (result === "student-id-in-use") return { message: "Mã số học sinh này đã được dùng.", field: "studentId" };
  if (result !== "saved") return { message: needSignIn };
  revalidatePath("/tai-khoan");
  redirect("/tai-khoan");
}

export async function requestProfileEmailChange(_previous: State, form: FormData): Promise<State> {
  const session = await profileSession();
  if (!session) return { message: needSignIn };
  const rawEmail = form.get("newEmail");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  const emailError = registrationEmailError(email);
  if (emailError) return { message: emailError, field: "newEmail" };
  if (email === session.email) return { message: "Nhập địa chỉ email khác với email hiện tại.", field: "newEmail" };
  const password = form.get("password");
  if (typeof password !== "string" || !password || password.length > passwordMax) return { message: "Nhập mật khẩu hiện tại.", field: "password" };
  const delivery = getVerificationDelivery();
  if (!delivery || delivery.mode !== session.mode) return { message: "Dịch vụ gửi email xác nhận chưa sẵn sàng." };
  if (!allowParticipantEmailChange(session.email)) return { message: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." };
  const credential = participantPassword(session.email, session.mode);
  if (!await verifyPassword(password, credential) || !credential) return { message: "Mật khẩu hiện tại không đúng.", field: "password" };

  const pending = beginParticipantEmailChange(session, email, credential);
  if (pending === "email-in-use") return { message: "Email này đã được dùng cho một tài khoản khác.", field: "newEmail" };
  if (!pending) return { message: needSignIn };
  try {
    await sendParticipantEmailChange(delivery, email, pending.token);
    return { ok: true, message: `Mở liên kết TechFest gửi đến ${email} bằng trình duyệt này để hoàn tất.` };
  } catch {
    discardParticipantEmailChange(pending.tokenHash);
    return { message: "Chưa thể gửi email xác nhận. Vui lòng thử lại." };
  }
}

export async function confirmProfileEmailChange(_previous: State, form: FormData): Promise<State> {
  const session = await profileSession();
  const token = form.get("token");
  if (!session || typeof token !== "string" || !completeParticipantEmailChange(session, token)) {
    return { message: "Yêu cầu không còn hiệu lực. Hãy gửi yêu cầu đổi email mới từ hồ sơ." };
  }
  revalidatePath("/tai-khoan");
  redirect("/tai-khoan");
}

"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sendSms, checkSms, verifiedPhone } from "@/lib/phone-verification";
import sharp from "sharp";
import { accessContextFromFields, accessDestination } from "@/lib/access-context";
import { participantProfile, profileSession, saveParticipantProfile, studentIdInUse } from "@/lib/participant-profile";
import { participantAvatarMaxBytes, readRegistration } from "@/lib/registration";

type State = { message?: string; sent?: string; field?: string };
const needSignIn = "Vui lòng đăng nhập lại để tiếp tục.";
const personalFields = ["lastName", "firstName", "birthDate", "phone", "studentId"] as const;

export async function updateProfile(_previous: State, form: FormData): Promise<State> {
  const session = await profileSession(true);
  if (!session) return { message: needSignIn };
  const current = participantProfile(session.email, session.mode);
  if (!current) return { message: needSignIn };
  const gender = form.get("gender");
  if (gender !== "male" && gender !== "female") return { message: "Chọn giới tính hợp lệ.", field: "gender" };

  form.set("email", session.email);
  const { data, errors } = readRegistration(form, { signup: !current.birthDate });
  if (!data.studentId) return { message: "Nhập mã số học sinh.", field: "studentId" };
  for (const name of personalFields) {
    if (errors[name]) return { message: errors[name], field: name };
  }
  if (studentIdInUse(session.email,session.mode,data.studentId)) return { message: "Mã số học sinh này đã được dùng.", field: "studentId" };
  const needsCode = !verifiedPhone(session.email, data.phone);
  if (needsCode && form.get("intent") === "send") {
    const message = await sendSms(session,data.phone);
    return { message, sent: message ? _previous.sent : String(form.get("phone")) };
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

  const sid = needsCode ? await checkSms(session,data.phone,String(form.get("otp") ?? "").trim()) : undefined;
  if (needsCode && !sid) return { sent: _previous.sent, message: "Mã OTP không đúng hoặc đã hết hạn. Vui lòng kiểm tra hoặc yêu cầu mã mới." };
  const result = saveParticipantProfile(session, { ...data, gender }, avatar, sid);
  if (result === "sms-required") return { message: "Vui lòng xác thực lại số điện thoại." };
  if (result === "student-id-in-use") return { message: "Mã số học sinh này đã được dùng.", field: "studentId" };
  if (result !== "saved") return { message: needSignIn };
  revalidatePath("/tai-khoan");
  const context = accessContextFromFields(form);
  redirect(context ? accessDestination(context) : "/tai-khoan");
}

"use server";

import { revalidatePath } from "next/cache";
import { currentParticipant } from "@/lib/participant-access";
import { verificationMode } from "@/lib/mail";
import { allowExperience } from "@/lib/store";
import { check, register, submit, upload, message } from "@/lib/experience";
import type { Notice } from "@/lib/experience-model";
import { adminPath } from "@/lib/admin-path";

async function identity(scope: "register" | "upload" | "save") {
  const user = await currentParticipant();
  check(user, "Phiên đăng nhập đã hết.");
  check(allowExperience(user.email, scope), "Quá nhiều yêu cầu. Hãy thử lại sau một phút.");
  return user.email;
}
export async function enroll(id: string, revision: number, _: Notice, f: FormData): Promise<Notice> {
  try {
    register(await identity("register"), id, String(f.get("team") ?? ""), verificationMode(), revision);
    for (const path of ["/", "/trai-nghiem", "/tai-khoan", adminPath]) revalidatePath(path);
    return { success: "Đã đăng ký." };
  } catch (e) {
    return { error: message(e) };
  }
}
export async function sendPhoto(work: string, data: FormData) {
  try {
    const file = data.get("file");
    check(file instanceof File, "Chọn ảnh để tải.");
    return { image: await upload(await identity("upload"), work, file) };
  } catch (e) {
    return { error: message(e) };
  }
}
export async function saveWork(work: string, f: FormData): Promise<Notice> {
  try {
    submit(await identity("save"), work, f);
    revalidatePath("/tai-khoan");
    revalidatePath(adminPath);
    return { success: f.get("intent") === "submit" ? "Đã nộp bài." : "Đã lưu bản nháp." };
  } catch (e) {
    return { error: message(e) };
  }
}

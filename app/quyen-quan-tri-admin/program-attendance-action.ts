"use server";

import { refresh, revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { programId } from "@/lib/access-context";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminViewer, operationError, recordProgramAttendance, recordProgramAttendanceFromList, revealAssessmentQr, revealProgramQr } from "@/lib/admin-operations";
import { appUrl, verificationMode } from "@/lib/mail";
import { sharedAttendancePath } from "@/lib/program-attendance-code";
import type { ProgramKind } from "@/lib/program-editorial";
import { isValidEmail } from "@/lib/registration";
import { adminCookieName } from "@/lib/store";
import QRCode from "qrcode";

type ScanState = { ok: boolean; message: string; time?: number };

export async function showProgramQr(kind: ProgramKind | "assessments" | "online", id: string) {
  if (!isAdminNetworkAllowed(await headers())) return { message: "Mạng của bạn chưa được phép truy cập cổng quản trị." };
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) return { message: "Vui lòng đăng nhập lại để hiện mã QR." };
  if ((kind !== "events" && kind !== "contests" && kind !== "assessments" && kind !== "online") || !programId(id)) return { message: "Chương trình không hợp lệ." };
  try {
    const origin = appUrl();
    const activityUrl = (token: string) => new URL(sharedAttendancePath("activity", token), origin).href;
    if (kind === "assessments" || kind === "online") {
      const image = await QRCode.toDataURL(activityUrl(revealAssessmentQr(viewer, id, kind === "online")), { width: 300, margin: 4 });
      return { image, assessment: true };
    }
    const qr = revealProgramQr(viewer, kind, id);
    const [image, checkoutImage] = await Promise.all([
      QRCode.toDataURL(new URL(sharedAttendancePath("check-in", qr.checkInToken), origin).href, { width: 300, margin: 4 }),
      QRCode.toDataURL(new URL(sharedAttendancePath("check-out", qr.checkOutToken), origin).href, { width: 300, margin: 4 }),
    ]);
    return { image, checkoutImage, activities: await Promise.all(qr.activities.map(async ({ title, time, day, token }) => ({
      title, time, day, image: await QRCode.toDataURL(activityUrl(token), { width: 300, margin: 4 }),
    }))) };
  } catch (error) {
    return { message: operationError(error).message };
  }
}

export async function scanProgramAttendance(kind: ProgramKind, id: string, _state: ScanState, form: FormData): Promise<ScanState> {
  if (!isAdminNetworkAllowed(await headers())) return { ok: false, message: "Mạng của bạn chưa được phép truy cập cổng quản trị." };
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) return { ok: false, message: "Vui lòng đăng nhập lại để điểm danh." };
  const direction = form.get("direction");
  const code = form.get("code");
  if ((kind !== "events" && kind !== "contests") || !programId(id) || (direction !== "in" && direction !== "out") ||
    typeof code !== "string" || code.length > 50) return { ok: false, message: "Yêu cầu điểm danh không hợp lệ." };
  try {
    const result = recordProgramAttendance(viewer, kind, id, code, direction, verificationMode());
    revalidatePath("/tai-khoan");
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, message: operationError(error).message };
  }
}

export async function markProgramAttendance(kind: ProgramKind, id: string, email: string, direction: "in" | "out"): Promise<ScanState> {
  if (!isAdminNetworkAllowed(await headers())) return { ok: false, message: "Mạng của bạn chưa được phép truy cập cổng quản trị." };
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) return { ok: false, message: "Vui lòng đăng nhập lại để điểm danh." };
  if ((kind !== "events" && kind !== "contests") || !programId(id) || typeof email !== "string" || !isValidEmail(email) ||
    (direction !== "in" && direction !== "out")) return { ok: false, message: "Yêu cầu điểm danh không hợp lệ." };
  try {
    const result = recordProgramAttendanceFromList(viewer, kind, id, email, direction, verificationMode());
    revalidatePath("/tai-khoan");
    refresh();
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, message: operationError(error).message };
  }
}

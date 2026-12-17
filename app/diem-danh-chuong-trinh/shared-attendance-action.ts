"use server";

import { revalidatePath } from "next/cache";
import { programId } from "@/lib/access-context";
import { isProgramQrEnabled, operationError, publishedSites, publishedTracks, recordSharedProgramAttendance } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { appUrl, verificationMode } from "@/lib/mail";
import { sharedAttendancePath, sharedAttendanceTarget } from "@/lib/program-attendance-code";
import type { ProgramKind } from "@/lib/program-editorial";

type AttendanceResult = { ok: boolean; title?: string; message: string };

export async function resolveProgramAttendanceScan(kind: ProgramKind, id: string, payload: string) {
  if ((kind !== "events" && kind !== "contests") || !programId(id) || typeof payload !== "string" || payload.length > 400) return;
  const target = parseScan(payload);
  if (!target || !isProgramQrEnabled(kind, id, target)) return;
  const [program] = kind === "events" ? publishedSites(id) : publishedTracks(id);
  if (program && !program.ended_at) return sharedAttendancePath(target.direction, target.token);
}

function parseScan(payload: string) {
  const url = URL.parse(payload);
  if (!url || url.origin !== appUrl().origin || url.username || url.password || url.search || url.hash) return;
  const match = /^\/diem-danh-chuong-trinh\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  return match && sharedAttendanceTarget(match[1], match[2]);
}

export async function scanFromProfile(payload: string): Promise<AttendanceResult> {
  const target = typeof payload === "string" && payload.length <= 400 && parseScan(payload);
  if (!target) return { ok: false, message: "Hãy quét mã chương trình hoặc hoạt động do Ban tổ chức cung cấp." };
  return submitSharedAttendance(target.direction, target.token);
}

export async function submitSharedAttendance(direction: string, token: string): Promise<AttendanceResult> {
  const participant = await currentParticipant();
  if (!participant) return { ok: false, message: "Phiên đăng nhập đã hết. Hãy mở lại mã QR để đăng nhập." };
  try {
    const result = recordSharedProgramAttendance(direction, token, participant.email, verificationMode());
    revalidatePath("/tai-khoan");
    if (result.message) return { ok: true, title: result.title, message: result.message };
    return { ok: true, title: result.title,
      message: result.repeated ? `Bạn đã ${direction} trước đó. Thời gian đã ghi nhận được giữ nguyên.` : "Điểm danh của bạn đã được ghi nhận." };
  } catch (error) {
    return { ok: false, message: operationError(error).message };
  }
}

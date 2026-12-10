"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { programId } from "@/lib/access-context";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminViewer, operationError, recordProgramAttendance } from "@/lib/admin-operations";
import { verificationMode } from "@/lib/mail";
import type { ProgramKind } from "@/lib/program-editorial";
import { adminCookieName } from "@/lib/store";

type ScanState = { ok: boolean; message: string; time?: number };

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

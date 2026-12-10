"use server";

import { adminPath } from "@/lib/admin-path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { contestEntryPath, festivalEntryPath, programId } from "@/lib/access-context";
import { submitProgramRegistration } from "@/lib/admin-operations";
import { currentParticipant, participantProfileComplete } from "@/lib/participant-access";
import type { ProgramKind } from "@/lib/program-editorial";
import type { TeamRegistration } from "@/lib/team-registration";

export async function registerForProgram(kind: ProgramKind, id: string, schema: string, team: TeamRegistration | undefined, _state: {
  ok: boolean; message: string; field?: string;
}, form: FormData) {
  if ((kind !== "events" && kind !== "contests") || !programId(id)) {
    return { ok: false, message: "Chương trình không hợp lệ." };
  }
  const participant = await currentParticipant();
  if (!participant) return { ok: false, message: "Vui lòng đăng nhập lại để gửi đăng ký." };
  if (!participantProfileComplete(participant)) return { ok: false, message: "Vui lòng hoàn thiện hồ sơ trước khi đăng ký." };
  const result = submitProgramRegistration(kind, id, schema, participant, form, team);
  if (result.ok) {
    revalidatePath(adminPath);
    revalidatePath("/tai-khoan");
    if (kind === "events") {
      revalidatePath("/ngay-hoi");
      revalidatePath(`/ngay-hoi/${id}`);
    } else {
      revalidatePath("/cuoc-thi");
      revalidatePath(`/cuoc-thi/${id}`);
      revalidatePath("/dang-ky-du-thi");
    }
    const path = kind === "events" ? festivalEntryPath(id) : contestEntryPath(id);
    redirect(`${path}#ma-qr-dang-ky`);
  }
  return result;
}

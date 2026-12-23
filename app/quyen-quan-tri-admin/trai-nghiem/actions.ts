"use server";
import { revalidatePath } from "next/cache";
import { adminPath } from "@/lib/admin-path";
import { experienceViewer } from "./access";
import { check, configure, grade, getWork, history, reviews, message, taskById, allowed } from "@/lib/experience";
import type { Notice } from "@/lib/experience-model";
import { globalOperator } from "@/lib/admin-operations";
import { saveOnlineDefinition } from "@/lib/assessment-store";
import { onlineAdminPath } from "../danh-gia-truc-tuyen/access";
import { assessmentDemos } from "@/lib/assessment-demo";

export async function createQuizDraft(): Promise<Notice & { draftHref?: string }> {
  try {
    const v = await experienceViewer();
    check(v && globalOperator(v));
    const base = assessmentDemos.find(d => d.track === "digital")!;
    const id = saveOnlineDefinition(v, {
      ...base,
      title: "AI Quest · Năng lực số",
      minutes: 12,
      questions: base.questions.slice(0, 20),
    });
    revalidatePath(adminPath);
    return { success: "Đã tạo bản nháp AI Quest.", draftHref: onlineAdminPath + "/" + id };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function manage(kind: "grade" | "config", id: string, _: Notice, f: FormData): Promise<Notice> {
  try {
    const v = await experienceViewer();
    check(v);
    if (kind === "config") configure(v, id, f);
    else if (kind === "grade") {
      check(f.has("configRevision"));
      grade(v, id, f);
    } else check(false);
    for (const path of [adminPath, "/tai-khoan", "/", "/ngay-hoi"]) revalidatePath(path);
    return { success: "Đã lưu thay đổi." };
  } catch (e) {
    return { error: message(e) };
  }
}
export async function openWork(id: string) {
  const v = await experienceViewer();
  check(v);
  const work = getWork(id),
    task = taskById(work.activity);
  check(allowed(v, task));
  return { work, task, entries: history(id), reviews: reviews(id), manager: globalOperator(v), actor: v.id };
}

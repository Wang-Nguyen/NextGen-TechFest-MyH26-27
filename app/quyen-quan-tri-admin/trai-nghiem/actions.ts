"use server";
import { revalidatePath } from "next/cache";
import { adminPath } from "@/lib/admin-path";
import { experienceViewer } from "./access";
import { assignedForWork, check, assignMentors, changeListing, configure, grade, getWork, history, reviews, message, taskById, allowed } from "@/lib/experience";
import type { Notice } from "@/lib/experience-model";
import { ownsResource, globalOperator } from "@/lib/admin-operations";
import { assessmentVersion, saveOnlineDefinition } from "@/lib/assessment-store";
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

export async function copyLinkedQuiz(version: string): Promise<Notice & { href?: string }> {
  try {
    const viewer = await experienceViewer();
    check(viewer && globalOperator(viewer));
    check(version && taskById("digital").quiz === version, "Đề liên kết đã thay đổi.");
    const original = assessmentVersion(version,viewer);
    check(original && original.definition.track === "digital", "Không tìm thấy đề liên kết.");
    const id = saveOnlineDefinition(viewer, {
      ...original.definition,
      title: ("Bản sao · " + original.definition.title).slice(0, 160),
      opensAt: undefined,
      closesAt: undefined,
    });
    revalidatePath(onlineAdminPath);
    return { href: onlineAdminPath + "/tao?sua=" + id };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function updateListing(id: string, revision: number, operation: "publish" | "hide" | "delete"): Promise<Notice> {
  try {
    const viewer = await experienceViewer();
    check(viewer);
    changeListing(viewer, id, revision, operation);
    for (const path of [adminPath, "/danh-gia", "/trai-nghiem", "/"]) revalidatePath(path);
    return { success: "Đã cập nhật." };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function manage(kind: "grade" | "config" | "assign", id: string, _: Notice, f: FormData): Promise<Notice> {
  try {
    const v = await experienceViewer();
    check(v);
    if (kind === "assign") assignMentors(v, id, f);
    else if (kind === "config") configure(v, id, f);
    else if (kind === "grade") {
      check(f.has("configRevision"));
      grade(v, id, f);
    } else check(false);
    for (const path of [adminPath, "/tai-khoan", "/", "/ngay-hoi", "/danh-gia", "/trai-nghiem"]) revalidatePath(path);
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
  check(allowed(v, task,id));
  const manager = globalOperator(v) && ownsResource(v,"experiences",task.id);
  const assigned = assignedForWork(task.id,id);
  const canScore = (manager && assigned.length === 0) || assigned.some(m => m.mentor === v.id);
  return { work, task, entries: history(id), reviews: reviews(id), manager, canScore, actor: v.id };
}

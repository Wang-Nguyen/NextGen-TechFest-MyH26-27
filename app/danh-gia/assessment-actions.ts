"use server";

import { redirect } from "next/navigation";
import { currentParticipant } from "@/lib/participant-access";
import { persistOnlineAssessment, startOnlineAssessment } from "@/lib/assessment-store";
import { AssessmentError } from "@/lib/assessment-validation";
import type { DraftState } from "@/lib/assessment-model";

const validId = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
type StartState = { error: string };

export async function startAssessment(id: string): Promise<StartState> {
  if (!validId(id)) return { error: "Bài đánh giá không hợp lệ." };
  const participant = await currentParticipant();
  if (!participant) return { error: "Bạn cần đăng nhập để bắt đầu." };
  let attempt: string;
  try {
    attempt = startOnlineAssessment(id, participant.email);
  } catch (error) {
    return { error: error instanceof AssessmentError ? error.message : "Chưa thể bắt đầu bài. Vui lòng thử lại." };
  }
  redirect(`/danh-gia/lam-bai/${attempt}`);
}

export async function saveAssessmentProgress(id: string, revision: number, draft: DraftState, submit: boolean) {
  if (!validId(id) || !Number.isSafeInteger(revision) || revision < 0 || typeof submit !== "boolean") {
    return { error: "Yêu cầu lưu không hợp lệ." };
  }
  const participant = await currentParticipant();
  if (!participant) return { error: "Phiên đăng nhập đã hết. Hãy đăng nhập lại để tiếp tục." };
  try {
    return persistOnlineAssessment(id, participant.email, revision, draft, submit);
  } catch (error) {
    return { error: error instanceof AssessmentError ? error.message : "Chưa thể lưu bài. Vui lòng thử lại." };
  }
}

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { visibleResource, assessmentBankStatus, rows } from "@/lib/admin-operations";
import { assessmentDemos } from "@/lib/assessment-demo";
import { documentDefinition } from "@/lib/assessment-document";
import { AssessmentError } from "@/lib/assessment-validation";
import { assessmentVersion, assignReviewer, bankQuestion, bankQuestions, finalizeOnlineAssessment, grantOnlineAttempt, releaseOnlineAttempts, removeBankQuestion, saveBankQuestions, saveOnlineDefinition, setOnlineState } from "@/lib/assessment-store";
import type { AssessmentTrack, Question } from "@/lib/assessment-model";
import { readAssessmentWorkbook } from "@/lib/assessment-workbook";
import { reviewers, assessmentAdmin, onlineAdminPath, validAdminId } from "./access";
import { deleteOnlineVersion, renameOnlineVersion } from "@/lib/assessment-store";

function json(form: FormData, field: string): unknown {
  const value = form.get(field);
  if (typeof value !== "string" || !value.trim() || value.length > 750_000) throw new AssessmentError("Nội dung cấu hình không hợp lệ.");
  try { return JSON.parse(value); } catch { throw new AssessmentError("Cấu hình JSON chưa đúng cú pháp."); }
}

function optionalId(value: FormDataEntryValue | null) {
  if (value === null || value === "") return;
  if (!validAdminId(value)) throw new AssessmentError("Mã bản ghi không hợp lệ.");
  return value;
}

function schedule(value: FormDataEntryValue | null) {
  if (value === null || value === "") return;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new AssessmentError("Ngày giờ không hợp lệ.");
  const time = Date.parse(`${value}:00+07:00`);
  if (!Number.isFinite(time)) throw new AssessmentError("Ngày giờ không hợp lệ.");
  return time;
}

function questionFields(form: FormData, track: AssessmentTrack, existing?: Question) {
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const type = field("type");
  const interest = type === "likert" || type === "preference" || (type === "career" && field("careerScoring") === "interest");
  const hasInterestOptions = interest && type !== "likert";
  const scoring = track === "career" ? (interest ? "interest" : "rubric") : field("digitalScoring") || "exact";
  const labels = form.getAll("optionLabel");
  if (labels.length > 10) throw new AssessmentError("Mỗi câu hỗ trợ tối đa 10 lựa chọn.");
  const descriptions = form.getAll("optionDescription");
  const groups = form.getAll("optionGroup");
  const weights = form.getAll("optionWeight");
  const icons = form.getAll("optionIcon");
  const images = form.getAll("optionImage");
  const alts = form.getAll("optionAlt");
  const options = type === "likert" ? [] : labels.flatMap((value, index) => {
    const label = String(value).trim();
    if (!label) return [];
    const weight = typeof weights[index] === "string" && weights[index] !== "" ? Number(weights[index]) : undefined;
    const src = String(images[index] ?? "").trim();
    return [{ id: String(index + 1), label, description: String(descriptions[index] ?? "").trim() || undefined,
      icon: String(icons[index] ?? "").trim() || undefined, image: src ? { src, alt: String(alts[index] ?? "").trim() } : undefined,
      ...(hasInterestOptions ? { group: groups[index], weight } : scoring === "rubric" ? { weight } : {}) }];
  });
  return {
    id: existing?.id ?? randomUUID(), type, group: hasInterestOptions ? "interest" : field("group"),
    prompt: field("prompt"), context: field("context") || undefined, difficulty: field("difficulty") || undefined,
    explanation: field("explanation") || undefined, weight: Number(field("weight")), scoring, options,
    answer: track !== "digital" ? [] : type === "ordering" ? options.map(option => option.id) : form.getAll("correct"),
    multiple: type === "image" ? form.has("multiple") : undefined,
    image: form.has("removeImage") ? undefined : existing?.image,
  };
}

export async function administerAssessment(_previous: { error?: string; message?: string }, form: FormData): Promise<{ error?: string; message?: string }> {
  const viewer = await assessmentAdmin();
  if (!viewer) return { error: "Bạn không có quyền quản lý bài đánh giá." };
  const operation = form.get("operation");
  let destination: string | undefined;
  try {
    const id = optionalId(form.get("id"));
    if (operation === "sample") {
      const sample = assessmentDemos.find(item => item.track === form.get("track"));
      if (!sample || id) throw new AssessmentError("Chọn bộ đề mẫu hợp lệ.");
      const title = String(form.get("title") ?? "").trim() || sample.title;
      destination = `${onlineAdminPath}/${saveOnlineDefinition(viewer, { ...sample, title }, undefined, undefined, [], false, String(form.get("programUnit") ?? ""))}`;
    } else if (operation === "document") {
      if (!id) throw new AssessmentError("Chọn đề tài liệu.");
      const [doc] = rows(`SELECT b.track,b.settings,b.opens_at,b.closes_at FROM ops_banks b WHERE ${visibleResource(viewer,"banks","b.id")} AND b.id=? AND (${assessmentBankStatus})='approved'`, id);
      if (!doc || (doc.track !== "digital" && doc.track !== "career")) throw new AssessmentError("Đề tài liệu chưa được duyệt hoặc đã bị xóa.");
      const definition = documentDefinition(doc.track, String(form.get("title") ?? "").trim(),
        String(form.get("content") ?? ""), form.getAll("key"), Number(form.get("minutes")));
      const settings = JSON.parse(String(doc.settings ?? "{}"));
      destination = `${onlineAdminPath}/${saveOnlineDefinition(viewer, {
        ...definition, ...settings, minutes: definition.minutes,
        opensAt: doc.opens_at == null ? undefined : Number(doc.opens_at),
        closesAt: doc.closes_at == null ? undefined : Number(doc.closes_at),
      }, undefined, undefined, [], false, String(rows("SELECT school_id FROM ops_program_units WHERE kind='tests' AND program=?",id)[0]?.school_id ?? ""))}`;
    } else if (operation === "definition") {
      if (!id) throw new AssessmentError("Hãy tạo bộ đề từ tài liệu.");
      const content = json(form, "definition");
      if (!content || typeof content !== "object" || Array.isArray(content)) throw new AssessmentError("Cấu hình bộ đề không hợp lệ.");
      const bankIds = form.getAll("questionId").map(value => {
        if (!validAdminId(value)) throw new AssessmentError("Mã câu hỏi không hợp lệ.");
        return value;
      });
      const saved = saveOnlineDefinition(viewer, {
        ...content, title: form.get("title"), track: form.get("track"), purpose: form.get("purpose"), instructions: form.get("instructions"),
        minutes: Number(form.get("minutes")), attemptLimit: Number(form.get("attemptLimit")), timed: form.has("timed"),
        shuffleQuestions: form.has("shuffleQuestions"), shuffleOptions: form.has("shuffleOptions"),
        opensAt: schedule(form.get("opensAt")), closesAt: schedule(form.get("closesAt")),
      }, undefined, id, bankIds);
      destination = `${onlineAdminPath}/${saved}`;
    } else if (operation === "bank" || operation === "import") {
      const track = form.get("track");
      if (track !== "digital" && track !== "career") throw new AssessmentError("Chọn loại đánh giá hợp lệ.");
      const file = form.get("workbook");
      if (operation === "import") {
        if (!(file instanceof File) || !file.size) throw new AssessmentError("Chọn tệp Excel.");
        saveBankQuestions(viewer, track, await readAssessmentWorkbook(file, track));
      } else {
        const existing = id ? bankQuestion(id,viewer) : undefined;
        if (id && (!existing || existing.track !== track || existing.archived)) throw new AssessmentError("Câu hỏi không còn chỉnh sửa được.");
        const value = questionFields(form, track, existing ? JSON.parse(existing.body) as Question : undefined);
        const image = form.get("image");
        if (image instanceof File && image.size) {
          if (image.size > 3 * 1024 * 1024 || typeof form.get("alt") !== "string" || !String(form.get("alt")).trim()) {
            throw new AssessmentError("Ảnh tối đa 3 MB và cần có mô tả.");
          }
          let bytes: Buffer;
          try {
            const pipeline = sharp(Buffer.from(await image.arrayBuffer()), { limitInputPixels: 12_000_000 });
            const metadata = await pipeline.metadata();
            if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) throw new Error("image");
            bytes = await pipeline.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
          } catch { throw new AssessmentError("Chọn ảnh JPEG, PNG hoặc WebP hợp lệ."); }
          const mediaId = randomUUID();
          saveBankQuestions(viewer, track, [{ ...value, image: { src: `/media-danh-gia/${mediaId}`, alt: String(form.get("alt")) } }], id, { id: mediaId, bytes });
        } else saveBankQuestions(viewer, track, [value], id);
      }
    } else {
      if (!id) throw new AssessmentError("Thiếu mã bản ghi.");
      switch (operation) {
        case "reviewer": {
          const reviewer = String(form.get("reviewer") ?? "");
          if (!["super","administrator"].includes(viewer.role) || (reviewer && !reviewers().some(person=>person.id===reviewer)))
            throw new AssessmentError("Người thẩm định không hợp lệ.");
          assignReviewer(viewer,id,reviewer);
          break;
        }
        case "rename":
          renameOnlineVersion(viewer, id, String(form.get("title") ?? ""));
          destination = `${onlineAdminPath}/${id}`;
          break;
        case "delete-version": deleteOnlineVersion(viewer, id); break;
        case "state":
          setOnlineState(viewer, id, String(form.get("state")));
          if (!["super","administrator"].includes(viewer.role) && !assessmentVersion(id,viewer)) destination=onlineAdminPath;
          break;
        case "release": releaseOnlineAttempts(viewer, id, optionalId(form.get("attemptId"))); break;
        case "expire": finalizeOnlineAssessment(viewer, id); break;
        case "grant": {
          const attemptId = optionalId(form.get("attemptId"));
          if (!attemptId) throw new AssessmentError("Thiếu mã lượt làm bài.");
          grantOnlineAttempt(viewer, id, attemptId);
          break;
        }
        case "archive-question": removeBankQuestion(viewer, id, false); break;
        case "delete-question": removeBankQuestion(viewer, id, true); break;
        default: throw new AssessmentError("Thao tác không hợp lệ.");
      }
    }
    revalidatePath(onlineAdminPath, "layout");
    revalidatePath("/danh-gia");
    revalidatePath("/danh-gia/truc-tuyen/[id]", "page");
  } catch (error) {
    return { error: error instanceof AssessmentError ? error.message : "Chưa lưu được thay đổi. Vui lòng thử lại." };
  }
  if (destination) redirect(destination);
  return { message: "Đã lưu thay đổi." };
}

export async function selectAssessmentQuestions(track: AssessmentTrack, search: string, page: number) {
  const viewer = await assessmentAdmin();
  if (!viewer || (track !== "career" && track !== "digital") || typeof search !== "string") return;
  const result = bankQuestions(track, search.slice(0, 160), page, false, 20,"","",viewer);
  return { ...result, items: result.items.map(item => ({
    id: item.id, prompt: item.question.prompt, type: item.question.type, group: item.question.group,
  })) };
}

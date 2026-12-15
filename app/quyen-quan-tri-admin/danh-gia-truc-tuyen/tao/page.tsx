import { notFound } from "next/navigation";
import { assessmentVersion, bankQuestions } from "@/lib/assessment-store";
import type { AssessmentTrack } from "@/lib/assessment-model";
import { assessmentAdmin, validAdminId } from "../access";
import AdminAssessmentForm from "../admin-form";
import DefinitionEditor from "./editor";
import QuestionPicker from "./question-picker";

function inputDate(value?: number) {
  return value === undefined ? "" : new Date(value + 7 * 3_600_000).toISOString().slice(0, 16);
}

export default async function AssessmentDefinitionForm({ searchParams }: {
  searchParams: Promise<{ sua?: string; tu?: string; loai?: string }>;
}) {
  if (!await assessmentAdmin()) notFound();
  const { sua, tu, loai } = await searchParams;
  if ((sua && !validAdminId(sua)) || (tu && !validAdminId(tu))) notFound();
  const selected = sua || tu;
  const current = selected ? assessmentVersion(selected) : undefined;
  if ((selected && !current) || (sua && current?.state !== "draft")) notFound();
  const definition = current?.definition;
  const track: AssessmentTrack = definition?.track ?? (loai === "career" ? "career" : "digital");
  function picker(kind: AssessmentTrack) {
    const bank = bankQuestions(kind, "", 1, false, 20);
    return <QuestionPicker track={kind} original={current?.bankIds ?? []} initial={{ ...bank, items: bank.items.map(item => ({
      id: item.id, prompt: item.question.prompt, type: item.question.type, group: item.question.group,
    })) }} />;
  }
  const body = {
    questions: definition?.questions ?? [],
    ...(definition?.levels ? { levels: definition.levels } : {}),
    ...(definition?.groupWeights ? { groupWeights: definition.groupWeights } : {}),
    ...(definition?.recommendations ? { recommendations: definition.recommendations } : {}),
    ...(definition?.activityLinks ? { activityLinks: definition.activityLinks } : {}),
  };
  return <>
    <h1 className="definition-title">{sua ? "Sửa bản nháp" : tu ? "Tạo phiên bản mới" : "Tạo bộ đề trực tuyến"}</h1>
    <AdminAssessmentForm operation="definition" id={sua} label="Lưu">
      {tu && <input type="hidden" name="source" value={tu} />}
      <DefinitionEditor initial={track} banks={selected ? { [track]: picker(track) } : { digital: picker("digital"), career: picker("career") }}
        info={<>
          <label className="ops-field">Tên bộ đề<input name="title" placeholder="Ví dụ: Đánh giá năng lực số năm 2026" defaultValue={definition?.title} maxLength={160} required /></label>
          <label className="ops-field">Mục đích đánh giá<textarea name="purpose" rows={2} placeholder="Nêu những kiến thức hoặc kỹ năng cần đánh giá" defaultValue={definition?.purpose} maxLength={1000} required /></label>
          <label className="ops-field">Hướng dẫn làm bài<textarea name="instructions" rows={2} placeholder="Mô tả cách trả lời, cách nộp bài và những lưu ý cho người làm bài" defaultValue={definition?.instructions} maxLength={2000} required /></label>
        </>}
        settings={{ minutes: definition?.minutes, timed: definition?.timed, attemptLimit: definition?.attemptLimit,
          opensAt: inputDate(definition?.opensAt), closesAt: inputDate(definition?.closesAt),
          shuffleOptions: definition?.shuffleOptions, shuffleQuestions: definition?.shuffleQuestions }}>
        <p>Nếu bạn chọn câu từ ngân hàng, hệ thống sẽ dùng các câu đã chọn thay cho danh sách câu hỏi trong JSON.</p>
        <label className="ops-field">Nội dung cấu hình (JSON)
          <textarea name="definition" rows={14} className="assessment-code" defaultValue={JSON.stringify(body, null, 2)} required />
        </label>
      </DefinitionEditor>
    </AdminAssessmentForm>
  </>;
}

import { notFound } from "next/navigation";
import { assessmentVersion, bankQuestions } from "@/lib/assessment-store";
import type { AssessmentTrack } from "@/lib/assessment-model";
import { assessmentAdmin, validAdminId } from "../access";
import AdminAssessmentForm from "../admin-form";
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
  const bank = bankQuestions(track, "", 1, false, 20);
  const body = {
    questions: definition?.questions ?? [],
    ...(definition?.levels ? { levels: definition.levels } : {}),
    ...(definition?.groupWeights ? { groupWeights: definition.groupWeights } : {}),
    ...(definition?.recommendations ? { recommendations: definition.recommendations } : {}),
    ...(definition?.activityLinks ? { activityLinks: definition.activityLinks } : {}),
  };
  return <>
    <div className="admin-page-intro ops-module-intro"><h1>{sua ? "Sửa bản nháp" : tu ? "Tạo phiên bản mới" : "Tạo bộ đề trực tuyến"}</h1></div>
    <section className="ops-block">
      {!selected && <form className="assessment-admin-links">
        <label>Loại bài để chọn ngân hàng <select name="loai" defaultValue={track}>
          <option value="digital">Năng lực số</option><option value="career">Nghề nghiệp</option>
        </select></label>
        <button className="festival-button outlined admin-button-compact" type="submit">Chọn loại bài</button>
      </form>}
      <AdminAssessmentForm operation="definition" id={sua} label="Lưu bản nháp">
        <input type="hidden" name="track" value={track} />
        {tu && <input type="hidden" name="source" value={tu} />}
        <div className="ops-grid ops-grid-two">
          <label className="ops-field">Tên bộ đề<input name="title" defaultValue={definition?.title} maxLength={160} required /></label>
          <label className="ops-field">Thời lượng dự kiến (phút)<input name="minutes" type="number" min={1} max={180} defaultValue={definition?.minutes ?? (track === "digital" ? 25 : 18)} required /></label>
          <label className="ops-field">Mục đích<textarea name="purpose" defaultValue={definition?.purpose} maxLength={1000} required /></label>
          <label className="ops-field">Hướng dẫn<textarea name="instructions" defaultValue={definition?.instructions} maxLength={2000} required /></label>
          <label className="ops-field">Lượt tối đa<input name="attemptLimit" type="number" min={1} max={20} defaultValue={definition?.attemptLimit ?? 1} required /></label>
          <label className="ops-field">Mở bài (giờ Việt Nam)<input name="opensAt" type="datetime-local" defaultValue={inputDate(definition?.opensAt)} /></label>
          <label className="ops-field">Đóng bài (giờ Việt Nam)<input name="closesAt" type="datetime-local" defaultValue={inputDate(definition?.closesAt)} /></label>
        </div>
        <div className="assessment-admin-links">
          <label><input name="timed" type="checkbox" defaultChecked={definition?.timed ?? track === "digital"} /> Giới hạn thời gian</label>
          <label><input name="shuffleQuestions" type="checkbox" defaultChecked={definition?.shuffleQuestions} /> Trộn câu hỏi</label>
          <label><input name="shuffleOptions" type="checkbox" defaultChecked={definition?.shuffleOptions ?? true} /> Trộn lựa chọn</label>
        </div>
        <QuestionPicker track={track} original={current?.bankIds ?? []} initial={{ ...bank, items: bank.items.map(item => ({
          id: item.id, prompt: item.question.prompt, type: item.question.type, group: item.question.group,
        })) }} />
        <details><summary>Cấu hình nâng cao</summary>
          <p>Chọn câu từ ngân hàng hoặc chỉnh danh sách câu trong JSON. Có thể cấu hình trọng số, mức điểm, gợi ý và liên kết theo mã chương trình.</p>
          <label className="ops-field">Nội dung cấu hình (JSON)
            <textarea name="definition" rows={14} className="assessment-code" defaultValue={JSON.stringify(body, null, 2)} required />
          </label>
        </details>
      </AdminAssessmentForm>
    </section>
  </>;
}

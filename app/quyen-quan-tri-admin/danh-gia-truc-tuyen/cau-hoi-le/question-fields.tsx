"use client";

import AssessmentSelect from "../../assessment-select";
import { useState } from "react";
import { digitalGroups, interestGroups, optionIcons, questionTypes, skillGroups, type AssessmentTrack, type Question, type QuestionType } from "@/lib/assessment-model";

const available = { digital: ["single", "multiple", "scenario", "ordering", "image"], career: ["likert", "preference", "career"] } as const;

export default function QuestionFields({ track, question }: { track: AssessmentTrack; question?: Question }) {
  const [type, setType] = useState<QuestionType>(question?.type ?? available[track][0]);
  const [interest, setInterest] = useState(question?.scoring === "interest");
  const [multiple, setMultiple] = useState(question?.multiple ?? false);
  const [count, setCount] = useState(question?.options.length ? Math.max(2, question.options.length) : 4);
  const groupOptions = track === "digital" ? digitalGroups : type === "career" ? skillGroups : interestGroups;
  const optionInterest = type === "preference" || (type === "career" && interest);
  const optionRubric = type === "career" && !interest;
  const ordered = type === "ordering";
  const multichoice = type === "multiple" || (type === "image" && multiple);
  const knowledge = track === "digital" && !ordered;
  const stored = ordered && question?.type === "ordering" ? question.answer.flatMap(id => question.options.filter(option => option.id === id)) : question?.options;
  return <>
    <div className="bank-metadata">
      <label className="ops-field">Loại câu hỏi<AssessmentSelect name="type" value={type} onChange={event => setType(event.target.value as QuestionType)}>
        {available[track].map(item => <option key={item} value={item}>{questionTypes[item]}</option>)}
      </AssessmentSelect></label>
      {type === "career" && <label className="ops-field">Mục đích<AssessmentSelect name="careerScoring" value={interest ? "interest" : "rubric"} onChange={event => setInterest(event.target.value === "interest")}>
        <option value="rubric">Đánh giá kỹ năng</option><option value="interest">Khám phá sở thích</option>
      </AssessmentSelect></label>}
      {!optionInterest && <label className="ops-field">Nhóm đánh giá<AssessmentSelect key={type} name="group" defaultValue={question?.group}>
        {Object.entries(groupOptions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </AssessmentSelect></label>}
      <label className="ops-field">Độ khó<AssessmentSelect name="difficulty" defaultValue={question?.difficulty ?? ""}>
        <option value="">Chưa phân loại</option><option value="basic">Cơ bản</option><option value="intermediate">Trung bình</option><option value="advanced">Nâng cao</option>
      </AssessmentSelect></label>
      <label className="ops-field">Trọng số<input type="number" name="weight" min=".01" max="100" step=".01" defaultValue={question?.weight ?? 1} required /></label>
    </div>
    <label className="ops-field">Câu hỏi<textarea placeholder="Nhập nội dung câu hỏi" name="prompt" rows={2} defaultValue={question?.prompt} maxLength={1200} required /></label>
    <label className="ops-field">Bối cảnh<textarea placeholder="Thêm tình huống hoặc thông tin bổ sung" name="context" rows={2} defaultValue={question?.context} maxLength={2400} /></label>
    {type === "image" && <label className="bank-check"><input name="multiple" type="checkbox" checked={multiple} onChange={event => setMultiple(event.target.checked)} /> Cho phép chọn nhiều đáp án</label>}
    {multichoice && <label className="ops-field">Cách chấm<AssessmentSelect name="digitalScoring" defaultValue={question?.scoring ?? "exact"}>
      <option value="exact">Khớp toàn bộ đáp án</option><option value="partial">Chấm từng phần, trừ lựa chọn sai</option>
    </AssessmentSelect></label>}
    {type !== "likert" && <fieldset className="assessment-admin-bank assessment-editor-options">
      <legend>{ordered ? "Các mục theo thứ tự đúng" : "Các lựa chọn"}</legend>
      {Array.from({ length: count }, (_, index) => {
        const item = stored?.[index];
        const id = String(index + 1);
        return <div className="assessment-editor-option" key={index}>
          <label className="ops-field">Mục {id}<input name="optionLabel" defaultValue={item?.label} maxLength={500} placeholder={index >= 2 ? "Tùy chọn" : undefined} required={index < 2} /></label>
          <label className="ops-field">Mô tả<input name="optionDescription" defaultValue={item?.description} maxLength={800} /></label>
          {optionInterest && <>
            <label className="ops-field">Biểu tượng<AssessmentSelect name="optionIcon" defaultValue={item?.icon ?? ""}><option value="">Không dùng</option>
              {Object.entries(optionIcons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </AssessmentSelect></label>
            <label className="ops-field">Đường dẫn ảnh<input name="optionImage" defaultValue={item?.image?.src} maxLength={260} /></label>
            <label className="ops-field">Mô tả ảnh<input name="optionAlt" defaultValue={item?.image?.alt} maxLength={240} /></label>
          </>}
          {knowledge && <label className="bank-check"><input key={String(multichoice)} type={multichoice ? "checkbox" : "radio"} name="correct" value={id}
            defaultChecked={Boolean(item && question?.answer.includes(item.id))} /> Đáp án đúng</label>}
          {optionInterest && <label className="ops-field">Nhóm RIASEC<AssessmentSelect name="optionGroup" defaultValue={item?.group}>
            {Object.entries(interestGroups).map(([group, label]) => <option key={group} value={group}>{label}</option>)}
          </AssessmentSelect></label>}
          {(optionInterest || optionRubric) && <label className="ops-field">Trọng số lựa chọn<input name="optionWeight" type="number" min={optionInterest ? ".01" : "0"} max="1" step=".01" defaultValue={item?.weight ?? 1} /></label>}
        </div>;
      })}
      <div className="assessment-admin-links">
        <button type="button" className="festival-button outlined admin-button-refined" disabled={count >= 10} onClick={() => setCount(count + 1)}>Thêm dòng</button>
        <button type="button" className="festival-button outlined admin-button-refined" disabled={count <= 2} onClick={() => setCount(count - 1)}>Bỏ dòng cuối</button>
      </div>
    </fieldset>}
    {track === "digital" && <label className="ops-field">Giải thích đáp án<textarea name="explanation" rows={2} defaultValue={question?.explanation} maxLength={1800} /></label>}
  </>;
}

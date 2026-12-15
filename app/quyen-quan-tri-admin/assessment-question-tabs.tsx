"use client";

import AssessmentSelect from "./assessment-select";
import { FileUp, ListChecks, Plus, Trash2 } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { assessmentChoices } from "@/lib/admin-import-columns";
import AdminImportFile from "./admin-import-file";
import { OperationField, OperationFieldError } from "./operation-field-error";

const tabs = [
  { label: "Tải file lên", icon: FileUp },
  { label: "Soạn câu trắc nghiệm", icon: ListChecks },
] as const;

const subscribe = () => () => {};

export default function AssessmentQuestionTabs() {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const id = useId();
  const [active, setActive] = useState(0);
  const [questions, setQuestions] = useState([1]);
  const nextQuestion = useRef(2);
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : 1 - active;
    setActive(next);
    tabButtons.current[next]?.focus();
  }

  return <div className="assessment-question-editor">
    <div className="assessment-question-tabs" role="tablist" aria-label="Cách nhập đề bài">
      {tabs.map(({ label, icon: Icon }, index) => <button key={label} type="button" role="tab" disabled={!ready}
        id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-selected={active === index}
        tabIndex={active === index ? 0 : -1} ref={element => { tabButtons.current[index] = element; }}
        onClick={() => setActive(index)} onKeyDown={navigate}>
        <Icon size={17} aria-hidden="true" /> {label}
      </button>)}
    </div>
    <fieldset className="assessment-question-panel" id={`${id}-panel-0`} role="tabpanel" aria-labelledby={`${id}-tab-0`}
      hidden={active !== 0} disabled={active !== 0}>
      <AdminImportFile name="assessmentFile" label="Tệp đề bài"
        template={{ docx: "/techfest/mau-de-danh-gia.docx", pdf: "/techfest/mau-de-danh-gia.pdf" }}
        hint="DOCX gồm 1–20 câu. Viết “Câu 1:” và bốn lựa chọn A–D trên từng dòng. Để tự chấm, thêm dòng “Đáp án: B” sau mỗi câu hoặc nhập đáp án trong Ngân hàng câu hỏi. Với PDF, dùng văn bản chọn được và không đưa đáp án vào tệp công khai." />
    </fieldset>
    <fieldset className="assessment-question-panel" id={`${id}-panel-1`} role="tabpanel" aria-labelledby={`${id}-tab-1`}
      hidden={active !== 1} disabled={active !== 1}>
      <p className="supporting">Bài năng lực số cần 20 câu, bài năng lực nghề nghiệp cần 12 câu.</p>
      <OperationFieldError name="manualQuestions" />
      {questions.map((question, index) => <fieldset key={question} className="assessment-question-card">
        <legend>Câu {index + 1}</legend>
        <OperationField><span>Câu hỏi</span><textarea name="mcqPrompt" rows={2} maxLength={500} required /></OperationField>
        <div className="ops-grid ops-grid-two">
          {assessmentChoices.map(letter => <OperationField key={letter}>
            <span>Lựa chọn {letter}</span><input name={`mcqOption${letter}`} maxLength={500} required />
          </OperationField>)}
        </div>
        <div className="assessment-question-footer">
          <OperationField><span>Đáp án đúng</span>
            <AssessmentSelect name="mcqAnswer" defaultValue="" required>
              <option value="" disabled>Chọn đáp án</option>
              {assessmentChoices.map(letter => <option key={letter}>{letter}</option>)}
            </AssessmentSelect>
          </OperationField>
          <button className="festival-button outlined admin-button-refined" type="button" disabled={questions.length === 1}
            aria-label={`Xóa câu ${index + 1}`} onClick={() => setQuestions(items => items.filter(item => item !== question))}>
            <Trash2 size={16} aria-hidden="true" /> Xóa câu
          </button>
        </div>
      </fieldset>)}
      <button className="festival-button outlined admin-button-refined assessment-add-question" type="button"
        disabled={questions.length >= 20} onClick={() => {
          const question = nextQuestion.current++;
          setQuestions(items => [...items, question]);
        }}>
        <Plus size={16} aria-hidden="true" /> Thêm câu hỏi
      </button>
    </fieldset>
  </div>;
}

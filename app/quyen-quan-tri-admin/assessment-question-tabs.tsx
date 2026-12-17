"use client";

import { RemoveDraftItem } from "./delete-dialog";

import AssessmentSelect from "./assessment-select";
import { ChevronDown, ChevronUp, FileUp, ListChecks, Plus, X } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { assessmentChoices, assessmentLetters } from "@/lib/admin-import-columns";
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
        template={{ docx: "/techfest/mau-de-danh-gia.docx", pdf: "/techfest/mau-de-danh-gia.pdf" }} />
    </fieldset>
    <fieldset className="assessment-question-panel" id={`${id}-panel-1`} role="tabpanel" aria-labelledby={`${id}-tab-1`}
      hidden={active !== 1} disabled={active !== 1}>
      <p className="supporting">Bài năng lực số cần 20 câu, bài năng lực nghề nghiệp cần 12 câu.</p>
      <OperationFieldError name="manualQuestions" />
      {questions.map((question, index) => <QuestionCard key={question} index={index}>
          <RemoveDraftItem label={`Xóa câu ${index + 1}`} showText disabled={questions.length === 1}
            onRemove={() => setQuestions(items => items.filter(item => item !== question))} />
      </QuestionCard>)}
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

function QuestionCard({ index, children }: { index: number; children: ReactNode }) {
  const id = useId();
  const [collapsed, setCollapsed] = useState(false);
  const [prompt, setPrompt] = useState("");
  const Chevron = collapsed ? ChevronDown : ChevronUp;
  return <fieldset className="assessment-question-card" aria-labelledby={`${id}-title`}
    onInvalidCapture={() => setCollapsed(false)}>
    <div className="assessment-question-heading">
      <label id={`${id}-title`} htmlFor={`${id}-prompt`}>Câu {index + 1}</label>
      <span>{collapsed && prompt.trim()}</span>
      <button type="button" aria-expanded={!collapsed} aria-controls={id}
        onClick={() => setCollapsed(value => !value)}>
        <Chevron size={16} aria-hidden />{collapsed ? "Mở rộng" : "Thu gọn"}
      </button>
    </div>
    <div id={id} className="assessment-question-body" hidden={collapsed}>
      <OperationField>
        <textarea id={`${id}-prompt`} aria-label={`Câu hỏi ${index + 1}`} placeholder="Nhập nội dung câu hỏi"
          name="mcqPrompt" rows={2} maxLength={500} required value={prompt} onChange={event => setPrompt(event.target.value)} />
      </OperationField>
      <QuestionAnswers index={index}>{children}</QuestionAnswers>
    </div>
  </fieldset>;
}

function QuestionAnswers({ index, children }: { index: number; children: ReactNode }) {
  const [count, setCount] = useState<number>(assessmentChoices.length);
  const letters = assessmentLetters.slice(0, count);
  const [answer, setAnswer] = useState("");

  return <>
    {letters.map((letter, position) => <div key={letter} className="assessment-answer-row">
      <OperationField>
        <span>Đáp án {letter}</span>
        <input name={position < assessmentChoices.length ? `mcqOption${letter}` : `mcqExtra${index}`} maxLength={500} required />
      </OperationField>
      {position >= assessmentChoices.length && position === count - 1 &&
        <button type="button" className="admin-icon-button admin-details-trigger" aria-label={`Bỏ đáp án ${letter}`}
          onClick={() => {
            if (answer === letter) setAnswer("");
            setCount(count - 1);
          }}><X size={16} aria-hidden /></button>}
    </div>)}
    {count < assessmentLetters.length && <button type="button" className="assessment-add-answer"
      onClick={() => setCount(count + 1)}><Plus size={16} aria-hidden />Thêm đáp án</button>}
    <div className="assessment-question-footer">
      <OperationField><span>Đáp án đúng</span>
        <AssessmentSelect name="mcqAnswer" value={answer} onChange={event => setAnswer(event.target.value)} required>
          <option value="" disabled>Chọn đáp án</option>
          {letters.map(letter => <option key={letter} value={letter}>Đáp án {letter}</option>)}
        </AssessmentSelect>
      </OperationField>
      {children}
    </div>
  </>;
}

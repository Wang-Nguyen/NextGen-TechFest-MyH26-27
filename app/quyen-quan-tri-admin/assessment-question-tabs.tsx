"use client";

import { recognizeAssessment, type RecognizedQuestion } from "./assessment-ai";
import { ConfirmationDialog, RemoveDraftItem } from "./delete-dialog";

import AssessmentSelect from "./assessment-select";
import { ChevronDown, ChevronUp, FileUp, ListChecks, Sparkles, Plus, X } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { assessmentChoices, assessmentLetters, recognizedQuestionLimit } from "@/lib/admin-import-columns";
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
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
      (active + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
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
      <AssessmentUpload />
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

function AssessmentUpload() {
  const [items, setItems] = useState<(RecognizedQuestion & { key: number })[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const progress = useRef<HTMLDialogElement>(null);
  const reset = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const next = useRef(0);
  const prompts = items.map(item => item.prompt.trim().toLocaleLowerCase("vi"));
  const duplicates = prompts.flatMap((p,i) => p && prompts.indexOf(p) !== i ? [i+1] : []);
  async function analyze() {
    if (!file || file.size > 4194304) return setError("Chọn tệp tối đa 4 MB.");
    const data = new FormData();
    data.set("source", file);
    setBusy(true);
    setError("");
    try {
      progress.current?.showModal();
      const result = await recognizeAssessment(data);
      if ("error" in result) return setError(result.error);
      setItems(result.questions.map(q => ({ ...q, key: next.current++ })));
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      progress.current?.close();
      setBusy(false);
    }
  }
  return <>
    <dialog ref={progress} className="assessment-progress" aria-label="Đang nhận diện câu hỏi"
      onCancel={event => event.preventDefault()}>
      <span role="status">Đang nhận diện câu hỏi…</span>
    </dialog>
    {!items.length ? <>
      <div inert={busy}>
        <AdminImportFile name="assessmentFile" label="Tệp đề bài"
          onFileChange={selected => { setFile(selected); setError(""); }}
          template={{ docx: "/techfest/mau-de-danh-gia.docx", pdf: "/techfest/mau-de-danh-gia.pdf" }} />
      </div>
      {!file?.name.toLowerCase().endsWith(".xlsx") && <div className="assessment-ai-source">
        <small>Tối đa {recognizedQuestionLimit} câu hỏi</small>
        <button type="button" className="admin-primary" disabled={!file || busy} onClick={async event => {
          const input = event.currentTarget.form?.querySelector<HTMLInputElement>('input[name="assessmentFile"]');
          const validity = input?.validationMessage ?? "";
          input?.setCustomValidity("Vui lòng chờ nhận diện xong.");
          try { await analyze(); } finally { input?.setCustomValidity(validity); }
        }}>
          <Sparkles size={16} aria-hidden />{busy ? "Đang nhận diện…" : "Nhận diện câu hỏi"}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>}
    </> : <>
      <div className="bank-heading">
        <strong>{items.length} câu · Kiểm tra nội dung và đáp án trước khi lưu</strong>
        <button type="button" className="festival-button outlined admin-button-refined" onClick={() => reset.current?.showModal()}>
          <FileUp size={16} aria-hidden /> Nhập lại
        </button>
        <ConfirmationDialog dialog={reset} kind="discard" title="Nhập lại đề?" message="Các câu vừa nhận diện và thay đổi chưa lưu sẽ bị bỏ." actionLabel="Nhập lại" onConfirm={() => { setItems([]); setFile(null); }} />
      </div>
      {!!duplicates.length && <p role="status">Trùng nội dung với câu trước · Câu {duplicates.join(", ")}</p>}
      <input type="hidden" name="questionSource" value="recognized" />
      <OperationFieldError name="manualQuestions" />
      {items.map((item, index) => <QuestionCard key={item.key} index={index} initial={item} onPrompt={prompt => setItems(rows => rows.map(q => q.key === item.key ? {...q,prompt} : q))}>
        <RemoveDraftItem label={`Xóa câu ${index+1}`} showText onRemove={() => setItems(list => list.filter(q => q.key !== item.key))} />
      </QuestionCard>)}
      <button type="button" className="festival-button outlined admin-button-refined assessment-add-question"
        disabled={items.length >= recognizedQuestionLimit} onClick={() => setItems([...items, { key:next.current++, prompt:"", options:[], answer:"" }])}>
        <Plus size={16} aria-hidden /> Thêm câu hỏi
      </button>
    </>}
  </>;
}

type CardProps = { onPrompt?: (prompt: string) => void; index: number; initial?: RecognizedQuestion; children: ReactNode };

function QuestionCard({ index, initial, children, onPrompt }: CardProps) {
  const id = useId();
  const [collapsed, setCollapsed] = useState(false);
  const [prompt, setPrompt] = useState(initial?.prompt ?? "");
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
          name="mcqPrompt" rows={2} maxLength={500} required value={prompt} onChange={event => { setPrompt(event.target.value); onPrompt?.(event.target.value); }} />
      </OperationField>
      <QuestionAnswers index={index} initial={initial}>{children}</QuestionAnswers>
    </div>
  </fieldset>;
}

function QuestionAnswers({ index, initial, children }: CardProps) {
  const [count, setCount] = useState(Math.max(assessmentChoices.length, initial?.options.length ?? 0));
  const letters = assessmentLetters.slice(0, count);
  const [answer, setAnswer] = useState(initial?.answer ?? "");

  return <>
    {letters.map((letter, position) => <div key={letter} className="assessment-answer-row">
      <OperationField>
        <span>Đáp án {letter}</span>
        <input defaultValue={initial?.options[position]} name={position < assessmentChoices.length ? `mcqOption${letter}` : `mcqExtra${index}`} maxLength={500} required />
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
      <OperationField><span>Đáp án đúng{initial && !answer && " · Cần kiểm tra"}</span>
        <AssessmentSelect name="mcqAnswer" value={answer} onChange={event => setAnswer(event.target.value)} required>
          <option value="" disabled>Chọn đáp án</option>
          {letters.map(letter => <option key={letter} value={letter}>Đáp án {letter}</option>)}
        </AssessmentSelect>
      </OperationField>
      {children}
    </div>
  </>;
}

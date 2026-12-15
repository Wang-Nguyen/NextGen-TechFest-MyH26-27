"use client";

import { Flag, GripVertical, ChevronLeft, ChevronRight, Wrench, FlaskConical, Palette, Users, ClipboardList, Send, LayoutGrid } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { acceptsMultiple, isAnswer, likertLabels, type DraftState, type PublicQuestion } from "@/lib/assessment-model";
import type { OnlineAttempt } from "@/lib/assessment-store";
import { saveAssessmentProgress } from "./assessment-actions";

type SaveStatus = "saved" | "saving" | "error" | "conflict";
const optionGraphics = { tools: Wrench, science: FlaskConical, art: Palette, people: Users, plan: ClipboardList };

function Ordering({ question, answer, onChange }: {
  question: PublicQuestion; answer: string[]; onChange: (answer: string[]) => void;
}) {
  const order = answer.length ? answer : question.options.map(option => option.id);
  const [dragged, setDragged] = useState<string>();
  function move(from: number, to: number) {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }
  return <>
    <p>Kéo bằng tay nắm hoặc dùng nút lên và xuống.</p>
    <ol className="assessment-order">
      {order.map((id, index) => <li key={id} data-option-id={id} data-dragged={dragged === id || undefined}>
        <button type="button" className="assessment-grip" aria-label={`Kéo mục ${index + 1}`}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragged(id);
          }}
          onPointerUp={event => {
            const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-option-id]");
            const next = target?.dataset.optionId;
            if (next) move(index, order.indexOf(next));
            setDragged(undefined);
          }} onPointerCancel={() => setDragged(undefined)}>
          <GripVertical size={18} aria-hidden="true" />
        </button>
        <span>{question.options.find(option => option.id === id)?.label}</span>
        <div className="assessment-order-controls">
          <button type="button" disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={`Đưa mục ${index + 1} lên`}>↑</button>
          <button type="button" disabled={index === order.length - 1} onClick={() => move(index, index + 1)}
            aria-label={`Đưa mục ${index + 1} xuống`}>↓</button>
        </div>
      </li>)}
    </ol>
    {!answer.length && <button className="festival-button outlined" type="button" onClick={() => onChange(order)}>Dùng thứ tự này</button>}
  </>;
}

function Options({ question, answer, onChange }: {
  question: PublicQuestion; answer: string[]; onChange: (answer: string[]) => void;
}) {
  if (question.type === "ordering") return <Ordering question={question} answer={answer} onChange={onChange} />;
  const isMultiple = acceptsMultiple(question);
  const options: PublicQuestion["options"] = question.type === "likert" ? likertLabels.map((label, index) => ({
    id: String(index + 1), label, description: undefined, image: undefined, icon: undefined,
  })) : question.options;
  return <fieldset className="assessment-options">
    <legend>{isMultiple ? "Chọn một hoặc nhiều phương án" : "Chọn một phương án"}</legend>
    {options.map(option => {
      const Icon = option.icon ? optionGraphics[option.icon] : undefined;
      return <label className="assessment-option" key={option.id}>
      <input name={question.id} type={isMultiple ? "checkbox" : "radio"} checked={answer.includes(option.id)}
        onChange={() => onChange(isMultiple
          ? answer.includes(option.id) ? answer.filter(id => id !== option.id) : [...answer, option.id]
          : [option.id])} />
      {Icon && <Icon size={20} aria-hidden="true" />}
      {option.image && // eslint-disable-next-line @next/next/no-img-element
        <img className="assessment-option-photo" src={option.image.src} alt={option.image.alt} width={72} height={52} loading="lazy" />}
      <span><strong>{option.label}</strong>{option.description && <small>{option.description}</small>}</span>
    </label>;
    })}
  </fieldset>;
}

export default function AssessmentRunner({ attempt, questions, initial }: {
  attempt: OnlineAttempt; questions: PublicQuestion[]; initial: DraftState;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState("");
  const [left, setLeft] = useState<number | null>(() => attempt.deadline === null ? null :
    Math.max(0, Math.ceil((attempt.deadline - attempt.serverNow) / 1000)));
  const [sending, setSending] = useState(false);
  const latest = useRef(initial);
  const saved = useRef(initial);
  const [confirmedDraft, setConfirmedDraft] = useState(initial);
  const revision = useRef(attempt.revision);
  const inFlight = useRef<Promise<void> | null>(null);
  const hasConflict = useRef(false);
  const completed = useRef(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sessionKey = `techfest-assessment-${attempt.id}`;
  const question = questions[draft.position];
  const answered = Object.keys(draft.answers).length;

  function storeLocal(value: DraftState, version: number) {
    try { sessionStorage.setItem(sessionKey, JSON.stringify({ version, value })); } catch {}
  }

  useEffect(() => {
    try {
      const pending = JSON.parse(sessionStorage.getItem(sessionKey) ?? "null") as { version: number; value: DraftState } | null;
      const restored = pending?.value;
      if (pending?.version === revision.current && restored && Number.isInteger(restored.position) &&
        restored.position >= 0 && restored.position < questions.length && restored.answers && Array.isArray(restored.flags) &&
        Object.entries(restored.answers).every(([id, answer]) => {
          const item = questions.find(question => question.id === id);
          return item && isAnswer(item, answer);
        }) && restored.flags.every(id => questions.some(question => question.id === id))) {
        latest.current = restored;
        queueMicrotask(() => setDraft(restored));
      }
    } catch {}
    queueMicrotask(() => setReady(true));
  }, [questions, sessionKey]);

  const send = useCallback(async (submit = false, expired = false) => {
    if (completed.current || (hasConflict.current && !expired)) return;
    if (inFlight.current) {
      if (!submit) return;
      await inFlight.current;
    }
    if (completed.current || (hasConflict.current && !expired)) return;
    const payload = latest.current;
    if (!submit && saved.current === payload) return;
    if (submit) setSending(true);
    setStatus("saving");
    const operation = async () => {
      try {
        const result = await saveAssessmentProgress(attempt.id, revision.current, payload, submit);
        if ("error" in result && result.error) throw new Error(result.error);
        if ("conflict" in result && result.conflict) {
          hasConflict.current = true;
          setStatus("conflict");
          return;
        }
        if ("revision" in result && typeof result.revision === "number") revision.current = result.revision;
        if ("submitted" in result && result.submitted) {
          completed.current = true;
          try { sessionStorage.removeItem(sessionKey); } catch {}
          router.refresh();
          return;
        }
        saved.current = payload;
        setConfirmedDraft(payload);
        try {
          if (latest.current === payload) sessionStorage.removeItem(sessionKey);
          else sessionStorage.setItem(sessionKey, JSON.stringify({ version: revision.current, value: latest.current }));
        } catch {}
        setStatus("saved");
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Chưa thể lưu bài.");
        setStatus("error");
      } finally {
        if (submit) setSending(false);
      }
    };
    inFlight.current = operation();
    try { await inFlight.current; } finally { inFlight.current = null; }
  }, [attempt.id, router, sessionKey]);

  useEffect(() => {
    if (status !== "saved" || saved.current === latest.current) return;
    const timer = window.setTimeout(() => void send(), 400);
    return () => window.clearTimeout(timer);
  }, [draft, status, send]);

  useEffect(() => {
    function resume() { void send(left === 0, left === 0); }
    window.addEventListener("online", resume);
    return () => window.removeEventListener("online", resume);
  }, [left, send]);

  useEffect(() => {
    if (attempt.deadline === null) return;
    const milliseconds = attempt.deadline - attempt.serverNow;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((milliseconds - (performance.now() - start)) / 1000));
      setLeft(remaining);
      if (!remaining) {
        window.clearInterval(timer);
        void send(true, true);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [attempt.deadline, attempt.serverNow, send]);

  function update(changes: Partial<DraftState>) {
    if (left === 0 || sending || hasConflict.current || completed.current) return;
    const next = { ...latest.current, ...changes };
    latest.current = next;
    setDraft(next);
    storeLocal(next, revision.current);
    if (status === "error") setStatus("saved");
  }
  function goTo(position: number) {
    update({ position });
    requestAnimationFrame(() => heading.current?.focus());
  }

  return <main className="festival-page assessment-player" data-theme="assessment">
    <div className="container">
      <header className="assessment-player-header">
        <h1>{attempt.title}</h1>
        {left !== null && <span className="assessment-timer" aria-label="Thời gian còn lại">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>}
        <label className="assessment-progress"><span>Đã trả lời {answered}/{questions.length} câu</span>
          <progress max={questions.length} value={answered} />
        </label>
      </header>
      <div className="assessment-player-grid" inert={!ready}>
        <section className="tile assessment-question" aria-label="Câu hỏi đang làm">
          <div className="assessment-question-top">
            <span>Câu {draft.position + 1}/{questions.length}</span>
            <button className="festival-button outlined" type="button" aria-pressed={draft.flags.includes(question.id)}
              onClick={() => update({ flags: draft.flags.includes(question.id) ? draft.flags.filter(id => id !== question.id) : [...draft.flags, question.id] })}>
              <Flag size={16} aria-hidden="true" /> Đánh dấu
            </button>
          </div>
          <div key={question.id} className="assessment-question-content">
            <h2 ref={heading} tabIndex={-1}>{question.prompt}</h2>
            {question.context && <p>{question.context}</p>}
            {question.image && <button type="button" className="assessment-image" onClick={() => preview.current?.showModal()}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={question.image.src} alt={question.image.alt} decoding="async" />
              Phóng to ảnh
            </button>}
            <fieldset disabled={!ready || left === 0 || sending || status === "conflict"}>
              <Options question={question} answer={draft.answers[question.id] ?? []} onChange={answer => {
                const next = { ...draft.answers };
                if (answer.length) next[question.id] = answer;
                else delete next[question.id];
                update({ answers: next });
              }} />
            </fieldset>
          </div>
          <footer className="assessment-question-top">
            <button className="festival-button outlined" disabled={draft.position === 0} type="button" onClick={() => goTo(draft.position - 1)}>
              <ChevronLeft size={17} aria-hidden="true" /> Câu trước
            </button>
            {draft.position < questions.length - 1 ? <button className="festival-button filled" type="button" onClick={() => goTo(draft.position + 1)}>
              Câu tiếp theo <ChevronRight size={17} aria-hidden="true" />
            </button> : <button className="festival-button filled" type="button" disabled={sending || status === "conflict"} onClick={() => confirm.current?.showModal()}>Nộp bài</button>}
          </footer>
        </section>
        <aside className="tile assessment-navigator">
          <h2><LayoutGrid size={20} aria-hidden />Danh sách câu hỏi</h2>
          <div className="question-key">
            <span>Đã trả lời ({answered})</span>
            <span>Chưa trả lời ({questions.length - answered})</span>
          </div>
          <nav aria-label="Chuyển câu hỏi">{questions.map((item, index) => {
            const marked = draft.flags.includes(item.id);
            const done = Boolean(draft.answers[item.id]);
            return <button type="button" key={item.id} data-answered={done || undefined}
              aria-current={index === draft.position ? "step" : undefined}
              aria-label={`Câu ${index + 1}, ${done ? "đã trả lời" : "chưa trả lời"}${marked ? ", đã đánh dấu" : ""}`}
              onClick={() => goTo(index)}>{index + 1}{marked && <Flag size={11} aria-hidden="true" />}</button>;
          })}</nav>
          <p role="status">{sending ? "Đang nộp bài…" : status === "saving" ? "Đang lưu…" : status === "error" ? error :
            status === "conflict" ? "Bài đã được cập nhật ở tab khác. Tải lại để tiếp tục." : draft === confirmedDraft ? "Đã lưu" : "Chờ tự động lưu"}</p>
          {status === "error" && <button className="festival-button outlined" type="button" onClick={() => void send(left === 0, left === 0)}>Thử lại</button>}
          {status === "conflict" && <button className="festival-button outlined" type="button" onClick={() => window.location.reload()}>Tải lại bài làm</button>}
          <button className="festival-button filled" disabled={sending || status === "conflict" || left === 0} type="button" onClick={() => confirm.current?.showModal()}>
            <Send size={17} aria-hidden /> Nộp bài
          </button>
        </aside>
      </div>
    </div>
    <dialog ref={confirm} className="assessment-dialog" aria-labelledby="confirm-assessment-title">
      <h2 id="confirm-assessment-title">Nộp bài đánh giá?</h2>
      <p>{answered === questions.length ? "Bạn đã trả lời tất cả câu hỏi." : `Còn ${questions.length - answered} câu chưa trả lời.`}</p>
      <div className="action-row">
        <button type="button" className="festival-button outlined" onClick={() => confirm.current?.close()}>Quay lại</button>
        <button type="button" className="festival-button filled" onClick={() => { confirm.current?.close(); void send(true); }}>Xác nhận nộp</button>
      </div>
    </dialog>
    {question.image && <dialog ref={preview} className="assessment-dialog assessment-image-dialog" aria-label="Ảnh câu hỏi">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={question.image.src} alt={question.image.alt} />
      <button type="button" className="festival-button outlined" onClick={() => preview.current?.close()}>Đóng ảnh</button>
    </dialog>}
  </main>;
}

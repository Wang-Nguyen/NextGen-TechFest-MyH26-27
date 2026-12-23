"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminPath } from "@/lib/admin-path";
import { ConfirmationDialog } from "../delete-dialog";
import { startTransition, useActionState, useRef, useState, useTransition } from "react";
import { ClipboardPenLine, Eye, Save, Plus, UserRoundPlus, Settings2, Globe, EyeOff, Trash2, X, BookOpen } from "lucide-react";
import { copyLinkedQuiz, createQuizDraft, manage, updateListing, openWork } from "./actions";
import type { Task, Notice } from "@/lib/experience-model";
import { stamp, stages } from "@/lib/experience-model";
import Gallery from "../../trai-nghiem/gallery";
import WorkPeople, { type WorkPerson } from "../work-people";
import RowDetailsDialog from "../row-details-dialog";

type Option = { id: string; label: string };
function Feedback({ notice }: { notice: Notice }) {
  return notice.error ? (
    <p role="alert">{notice.error}</p>
  ) : notice.success ? (
    <p role="status">{notice.success}</p>
  ) : null;
}
export function QuizDraft() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notice, create, busy] = useActionState(createQuizDraft, {});
  return <>
    <div className="xp-quiz">
      {notice.draftHref ? <Link className="admin-primary" href={notice.draftHref}>
        <Eye size={17} aria-hidden />Xem bản nháp
      </Link> : <button type="button" disabled={busy} onClick={() => dialog.current?.showModal()}>
        <Plus size={17} aria-hidden/>{busy ? "Đang tạo đề…" : "Tạo đề AI Quest"} <span>20 câu · 12 phút</span>
      </button>}
      <Feedback notice={notice} />
    </div>
    <ConfirmationDialog dialog={dialog} title="Tạo đề AI Quest?" busy={busy}
      message="Tạo bản nháp gồm 20 câu trong 12 phút. Đề chưa mở cho học sinh."
      actionLabel="Tạo bản nháp" onConfirm={() => startTransition(() => create())} />
  </>;
}
function MentorPicker({ people, assigned }: { people: WorkPerson[]; assigned: string[] }) {
  return <div className="xp-wide">
    <WorkPeople people={people} label="Mentor chấm bài" name="mentor" initial={assigned}
      description={people.length ? "Để trống nếu quản trị viên tự chấm." : "Chưa có tài khoản Mentor trong phạm vi này."} />
  </div>;
}

export function AssignMentors({ task, people, assigned }: { task: Task; people: WorkPerson[]; assigned: string[] }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  return <RowDetailsDialog title={task.title} label="Phân công Mentor" icon={<UserRoundPlus size={17} aria-hidden />} showText>
    <form className="xp xp-settings" onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      start(async () => {
        const result = await manage("assign", task.id, {}, data);
        setError(result.error || "");
        if (result.success) form.closest("dialog")?.close();
      });
    }}>
      <input type="hidden" name="revision" value={task.revision} />
      <MentorPicker people={people} assigned={assigned} />
      {error && <p role="alert" className="xp-wide">{error}</p>}
      <div className="xp-wide xp-settings-footer">
        <button type="button" disabled={busy} onClick={event => {setError(""); event.currentTarget.closest("dialog")?.close();}}><X size={16}/>Hủy</button>
        <button className="xp-main" disabled={busy}><Save size={16}/>Lưu</button>
      </div>
    </form>
  </RowDetailsDialog>;
}

export function Settings({
  task,
  assigned,
  sites,
  mentors,
  quizzes,
}: {
  task: Task;
  assigned: string[];
  sites: Option[];
  mentors: Option[];
  quizzes: Option[];
}) {
  const [notice, setNotice] = useState<Notice>({});
  const router = useRouter();
  const [busy, start] = useTransition();
  const [operation, setOperation] = useState<"publish" | "hide" | "delete">();
  const visibility = task.config.listed ? "Gỡ công khai" : "Công khai";
  const label = operation === "delete" ? "Xóa" : visibility;
  const [error, setError] = useState("");
  const c = task.config,
    quiz = task.id === "digital";
  return (
    <div className="xp-controls">
    <RowDetailsDialog title={task.title} label="Cấu hình" icon={<Settings2 size={16} aria-hidden/>}>
      <form className="xp xp-settings" onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        start(async () => {
          const result = await manage("config", task.id, {}, data);
          setNotice(result);
          if (result.success) form.closest("dialog")?.close();
        });
      }}>
        <label>Tên hoạt động<input name="title" required maxLength={120} defaultValue={task.title} /></label>
        <input type="hidden" name="revision" value={task.revision} />
        <label>
          <input type="checkbox" name="open" defaultChecked={c.open} /> Mở đăng ký
        </label>
        <label className="xp-wide">
          Hướng dẫn nhiệm vụ
          <textarea required name="instruction" defaultValue={c.instruction} />
        </label>
        <label>
          Điều kiện tham gia
          <select name="site" defaultValue={task.site}>
            <option value="">Mọi tài khoản đã xác thực</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                Có suất tại {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Địa điểm
          <input name="venue" defaultValue={c.venue} />
        </label>
        <label>
          Số suất · 0 là không giới hạn
          <input type="number" name="capacity" min={0} required defaultValue={c.capacity} />
        </label>
        <label>
          Hạn đăng ký
          <input type="datetime-local" name="deadline" defaultValue={c.deadline} />
        </label>
        {quiz && (
          <label className="xp-wide">
            Đề năng lực số đang mở
            <select name="quiz" defaultValue={task.quiz}>
              <option value="">Chưa liên kết</option>
              {task.quiz && !quizzes.some(q => q.id === task.quiz) && <option value={task.quiz}>Đề đã ngừng mở</option>}
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {quiz && <Link className="xp-wide" href={adminPath + "/danh-gia-truc-tuyen" + (task.quiz ? "/" + task.quiz : "")}>
          <BookOpen size={16} aria-hidden /> {task.quiz ? "Quản lý đề đã liên kết" : "Ngân hàng bộ đề"}
        </Link>}
        {quiz && task.quiz && <button className="xp-wide" type="button" disabled={busy} onClick={() => start(async () => {
          const result = await copyLinkedQuiz(task.quiz);
          if (result.href) router.push(result.href);
          else setNotice(result);
        })}>
          <ClipboardPenLine size={16} aria-hidden /> Tạo bản nháp để sửa câu hỏi
        </button>}
        <fieldset className="xp-wide" hidden={quiz}>
          <label>
            Mở làm bài
            <input type="datetime-local" name="start" defaultValue={c.start} />
          </label>
          <label>
            Hạn nộp
            <input type="datetime-local" name="end" defaultValue={c.end} />
          </label>
          <label className="xp-wide">
            Hình thức
            <select name="mode" defaultValue={c.mode}>
              <option value="solo">Cá nhân</option>
              <option value="team">Theo đội</option>
              <option value="both">Cả hai</option>
            </select>
          </label>
          <label>
            Số ảnh tối đa
            <input type="number" name="count" min={1} max={20} defaultValue={c.count} />
          </label>
          <label>
            Dung lượng mỗi ảnh (MB)
            <input type="number" name="mb" min={1} max={10} defaultValue={c.mb} />
          </label>
          <label>
            Tiêu chí và điểm tối đa, mỗi dòng một mục
            <textarea name="criteria" rows={5} defaultValue={c.criteria.map((p) => p.join(": ")).join("\n")} />
          </label>
          <label>
            Tổng hợp điểm sau khi tất cả Mentor hoàn tất
            <select name="rule" defaultValue={c.rule}>
              <option value="average">Trung bình</option>
              <option value="max">Cao nhất</option>
              <option value="min">Thấp nhất</option>
            </select>
          </label>
          {!quiz && <MentorPicker assigned={assigned} people={mentors.map(m => ({id:m.id, name:m.label, detail:"Mentor"}))} />}
        </fieldset>
        {notice.error && <p className="xp-wide" role="alert">{notice.error}</p>}
        <div className="xp-wide xp-settings-footer">
          <button type="button" disabled={busy} onClick={e => { setNotice({}); e.currentTarget.closest("dialog")?.close(); }}>
            <X size={16} aria-hidden /> Hủy
          </button>
          <button className="xp-main" disabled={busy}>
            <Save size={16} aria-hidden /> {busy ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </form>
    </RowDetailsDialog>
    <button type="button" className="xp-visibility" data-listed={!!c.listed} title={visibility} aria-label={visibility} disabled={busy} onClick={() => setOperation(c.listed ? "hide" : "publish")}>
      {c.listed ? <EyeOff size={16} aria-hidden/> : <Globe size={16} aria-hidden/>}
    </button>
    <button type="button" className="xp-remove" disabled={busy} title="Xóa" aria-label={"Xóa " + task.title} onClick={() => setOperation("delete")}>
      <Trash2 size={16} aria-hidden/>
    </button>
    {operation && <ConfirmationDialog kind={operation === "delete" ? "delete" : "confirm"}
      title={label + " hoạt động?"} actionLabel={label}
      message={operation === "delete" ? "Xóa “" + task.title + "” khỏi danh sách hoạt động? Bộ đề liên kết vẫn được giữ." :
        (c.listed ? "Gỡ “" : "Hiển thị “") + task.title + "” " + (c.listed ? "khỏi" : "trên") + " trang Đánh giá năng lực?"}
      onCancel={() => setOperation(undefined)}
      onConfirm={() => {
        setOperation(undefined);
        setError("");
        start(async () => {
          const result = await updateListing(task.id, task.revision, operation);
          setError(result.error || "");
        });
      }} />}
    {error && <span role="alert">{error}</span>}
    </div>
  );
}

type Detail = Awaited<ReturnType<typeof openWork>>;
export function ReviewButton({ id, student, stage }: { id: string; student: string[]; stage: string }) {
  const canGrade = ["sent", "grading", "graded"].includes(stage);
  const Icon = canGrade ? ClipboardPenLine : Eye;
  const label = canGrade ? "Chấm điểm" : "Xem bài";
  const ref = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<Detail>(),
    [error, setError] = useState("");
  const [loading, start] = useTransition();
  async function load() {
    try {
      setData(await openWork(id));
      setError("");
    } catch {
      setData(undefined);
      setError("Không thể mở bài. Hãy kiểm tra quyền và tải lại.");
    }
  }
  const [scores, setScores] = useState<Record<number, number>>({});
  const [notice, action, busy] = useActionState(async (_: Notice, f: FormData) => {
    const n = await manage("grade", id, {}, f);
    await load();
    setScores({});
    return n;
  }, {});
  const last = data?.reviews.find((r) => r.actor === data.actor && r.version === data.work.version)?.detail;
  return (
    <>
      <button
        type="button"
        className="xp-mark-button"
        title={label}
        aria-label={label + " · " + student.filter(Boolean).join(" · ")}
        aria-haspopup="dialog"
        onClick={() => {
          ref.current?.showModal();
          setScores({});
          start(load);
        }}
      >
        <Icon size={19} aria-hidden />
      </button>
      <dialog className="xp-modal xp-review xp" aria-label="Xem và chấm bài" ref={ref}>
        <div className="xp-review-head">
          <span><ClipboardPenLine size={22} aria-hidden/></span>
          <div><strong>{student[1]}</strong><small>{[student[0], ...student.slice(2)].filter(s => s && s !== "—").join(" · ")}</small></div>
          <button type="button" aria-label="Đóng" onClick={() => ref.current?.close()}>
            <X size={19} aria-hidden/>
          </button>
        </div>
        {loading ? (
          <p>Đang tải bài…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          data && (
            <div className="xp-split">
              <section className="xp-stack">
                <h2>{data.task.title}</h2>
                <p className="xp-brief">{data.task.config.instruction}</p>
                <strong className="xp-review-state">{data.work.released ? "Đã công bố kết quả" : stages[data.work.state]}</strong>
                {!data.entries.length && <p>Chưa có bài nộp.</p>}
                {data.entries.map((entry, i) => (
                  <details key={entry.version} open={!i}>
                    <summary>
                      Lần nộp {entry.version} · {stamp(entry.submitted)}
                    </summary>
                    {entry.note && <p><strong>Ghi chú bài làm</strong><br/>{entry.note}</p>}
                    {entry.link && (
                      <a href={entry.link} target="_blank" rel="noreferrer">
                        Mở sản phẩm ↗
                      </a>
                    )}
                    <Gallery photos={entry.photos} staff download={data.manager} />
                  </details>
                ))}
                <details open={!data.canScore}>
                  <summary>Lịch sử chấm ({data.reviews.length})</summary>
                  {data.reviews.map((r, i) => (
                    <article key={i}>
                      <strong>
                        {stamp(r.recorded)} · {r.reviewer} · Bản {r.version}
                      </strong>
                      <p>
                        {r.action === "revise" ? "Bổ sung" : r.action === "save" ? "Lưu điểm" : "Hoàn tất"} ·{" "}
                        {r.detail.scores.join(" + ")} = {r.detail.total}
                      </p>
                      <p>{r.detail.feedback}</p>
                      {r.detail.internal && <p>Nội bộ · {r.detail.internal}</p>}
                      {data.task.group === "B" && (
                        <p>
                          {r.detail.outcome} · {r.detail.seconds}s · {r.detail.accuracy}% · {r.detail.tries} lượt
                        </p>
                      )}
                    </article>
                  ))}
                </details>
              </section>
              <section>
                <Feedback notice={notice} />
                {!data.work.released && ["sent", "grading", "graded"].includes(data.work.state) && (
                  <form key={data.work.revision} action={action} className="xp-stack">
                    <input type="hidden" name="revision" value={data.work.revision} />
                    <input type="hidden" name="configRevision" value={data.task.revision} />
                    {data.canScore ? <>
                    <h3>{data.work.team ? "Chấm điểm đội" : "Chấm điểm cá nhân"}</h3>
                    {data.task.config.criteria.map(([label, max], i) => (
                      <label className="xp-criterion" key={label}>
                        <span>{label}</span>
                        <input
                          placeholder="0" name={"score" + i}
                          type="number"
                          min={0}
                          max={max}
                          required
                          defaultValue={last?.scores[i]}
                          onChange={(e) => setScores({ ...scores, [i]: Number(e.target.value) })}
                        />
                        <span>/ {max}</span>
                      </label>
                    ))}
                    <div className="xp-total" aria-live="polite">
                      Tổng điểm <strong>
                      {data.task.config.criteria.reduce((sum, _, i) => sum + (scores[i] ?? last?.scores[i] ?? 0), 0)} / {data.task.config.criteria.reduce((sum, [,max]) => sum + max, 0)}
                      </strong>
                    </div>
                    {data.task.group === "B" && (
                      <>
                        <label>
                          Thời gian (giây)
                          <input type="number" min={0} name="seconds" required defaultValue={last?.seconds} />
                        </label>
                        <label>
                          Độ chính xác (%)
                          <input
                            type="number"
                            min={0}
                            max={100}
                            name="accuracy"
                            required
                            defaultValue={last?.accuracy}
                          />
                        </label>
                        <label>
                          Số lượt
                          <input type="number" min={1} name="tries" required defaultValue={last?.tries} />
                        </label>
                      </>
                    )}
                    <label>
                      Kết quả thực hiện
                      <input name="outcome" defaultValue={last?.outcome} />
                    </label>
                    </> : <h3>{data.work.state === "graded" ? "Chờ công bố kết quả" : "Đã phân công cho Mentor"}</h3>}
                    <label>
                      {data.canScore ? "Nhận xét gửi người tham gia" : "Nội dung yêu cầu bổ sung"}
                      <textarea name="feedback" defaultValue={last?.feedback} />
                    </label>
                    <label>
                      Ghi chú nội bộ
                      <textarea name="internal" defaultValue={last?.internal} />
                    </label>
                    <div className="xp-bar xp-grade-actions">
                      <button disabled={busy} name="intent" value="revise" formNoValidate>
                        Yêu cầu bổ sung
                      </button>
                      {data.canScore && <>
                      <button disabled={busy} name="intent" value="save" data-confirm-save="Lưu điểm">
                        <Save size={16} aria-hidden/> Lưu điểm
                      </button>
                      <button disabled={busy} name="intent" value="finish" className="xp-main">
                        Hoàn tất chấm điểm
                      </button>
                      </>}
                      {data.manager && data.work.state === "graded" && (
                        <button
                          disabled={busy}
                          name="intent"
                          value="release"
                          formNoValidate
                          onClick={(e) => {
                            if (!confirm("Công bố kết quả và khóa điểm?")) e.preventDefault();
                          }}
                        >
                          Công bố kết quả
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </section>
            </div>
          )
        )}
      </dialog>
    </>
  );
}

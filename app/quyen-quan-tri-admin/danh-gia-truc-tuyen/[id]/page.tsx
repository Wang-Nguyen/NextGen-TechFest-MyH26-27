import AssessmentSelect from "../../assessment-select";
import Link from "next/link";
import { ArrowLeft, BarChart3, CalendarDays, ChevronDown, Clock3, CopyPlus, Download, Eye, ExternalLink, Files, ListChecks, Pencil, Repeat, School, Search, SlidersHorizontal, Users } from "lucide-react";
import { notFound } from "next/navigation";
import { assessmentAttempts, assessmentVersion, onlineAssessmentDashboard } from "@/lib/assessment-store";
import { groupName, interestGroups, questionTypes, type DraftState } from "@/lib/assessment-model";
import type { AssessmentResult } from "@/lib/assessment-score";
import { verificationMode } from "@/lib/mail";
import { assessmentAdmin, onlineAdminPath, validAdminId } from "../access";
import AdminAssessmentForm from "../admin-form";

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const timestamp = (value: unknown) => value == null ? "—" : date.format(Number(value));
const states: Record<string, string> = { draft: "Bản nháp", published: "Đã công bố", closed: "Đã đóng", archived: "Lưu trữ" };

export default async function OnlineVersion({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; trang?: string; trangthai?: string }>;
}) {
  if (!await assessmentAdmin()) notFound();
  const { id } = await params;
  const version = validAdminId(id) && assessmentVersion(id);
  if (!version) notFound();
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.slice(0, 160) : "";
  const state = typeof query.trangthai === "string" ? query.trangthai : "";
  const attempts = assessmentAttempts(id, search, state, 25, Number(query.trang));
  const data = onlineAssessmentDashboard(id, verificationMode());
  const { definition } = version;
  const byType = new Map<string, number>();
  const byGroup = new Map<string, number>();
  for (const question of definition.questions) {
    const type = questionTypes[question.type];
    const group = groupName(question.group, definition.track);
    byType.set(type, (byType.get(type) ?? 0) + 1);
    byGroup.set(group, (byGroup.get(group) ?? 0) + 1);
  }
  const getHref = (page: number) => `${onlineAdminPath}/${id}?${new URLSearchParams({ q: search, trangthai: state, trang: String(page) })}#luot-lam-bai`;
  const metrics = [
    ["Tài khoản đủ điều kiện", data.eligible], ["Người đã bắt đầu", data.people], ["Chưa bắt đầu", data.unstarted],
    ["Đang làm", data.working], ["Đã hoàn thành", data.completed], ["Lượt cần chốt", data.expired],
    ["Kết quả đã phát hành", data.released], ["Tỷ lệ hoàn thành", data.eligible ? `${Math.round(data.completed * 100 / data.eligible)}%` : "—"],
    ...(definition.track === "digital" ? [["Điểm TB đã phát hành", data.digitalAverage ?? "—"]] : []),
  ];
  const secondary = "festival-button outlined admin-button-refined";
  return <>
    <header className="assessment-page-heading">
      <Link href={onlineAdminPath} className="ops-program-back"><ArrowLeft size={16} aria-hidden />Bộ đề trực tuyến</Link>
      <div className="review-title">
        <h1 className="definition-title">{definition.title}</h1>
        <span className="version-state" data-state={version.state}>{states[version.state]}</span>
      </div>
    </header>
    <section className="ops-block bank-panel review-panel">
      <div className="bank-heading">
        <h2><Files size={19} aria-hidden />Phiên bản {version.version}</h2>
        <div className="assessment-admin-links">
          {version.state === "draft" && <Link className={secondary} href={`${onlineAdminPath}/tao?sua=${id}`}><Pencil size={16} aria-hidden />Sửa bản nháp</Link>}
          <Link className={secondary} href={`${onlineAdminPath}/tao?tu=${id}`}><CopyPlus size={16} aria-hidden />Tạo phiên bản mới</Link>
          {version.state === "published" && <Link className={secondary} href={`/danh-gia/truc-tuyen/${id}`}><ExternalLink size={16} aria-hidden />Xem trang công khai</Link>}
        </div>
      </div>
      <div className="review-facts">
        <span><ListChecks size={17} aria-hidden />{definition.questions.length} câu hỏi</span>
        <span><Clock3 size={17} aria-hidden />{definition.minutes} phút</span>
        <span><Repeat size={17} aria-hidden />{definition.attemptLimit} lượt mặc định</span>
        <span><CalendarDays size={17} aria-hidden />{definition.opensAt == null ? "Không giới hạn giờ mở" : "Mở " + timestamp(definition.opensAt)}</span>
        <span><CalendarDays size={17} aria-hidden />{definition.closesAt == null ? "Không giới hạn giờ đóng" : "Đóng " + timestamp(definition.closesAt)}</span>
      </div>
      <details className="review-disclosure">
        <summary><Eye size={18} aria-hidden />Xem trước toàn bộ câu hỏi và đáp án<ChevronDown size={17} aria-hidden /></summary>
        <div className="review-breakdown">
          <p><strong>Loại câu hỏi</strong> {[...byType].map(([label, count]) => `${label} (${count})`).join(" · ")}</p>
          <p><strong>Nhóm đánh giá</strong> {[...byGroup].map(([label, count]) => `${label} (${count})`).join(" · ")}</p>
        </div>
        <ol className="review-questions">{definition.questions.map(question => <li key={question.id}>
          <strong>{question.prompt}</strong>
          <small>{questionTypes[question.type]} · {groupName(question.group, definition.track)} · Hệ số {question.weight}</small>
          {question.context && <p>{question.context}</p>}
          {question.image && <a href={question.image.src}>{question.image.alt}</a>}
          {question.options.length > 0 && <ul>{question.options.map(option => <li key={option.id}>{option.label}{option.weight !== undefined ? ` · ${option.weight}` : ""}</li>)}</ul>}
          {question.answer.length > 0 && <p className="review-answer"><strong>Đáp án đúng</strong> {question.answer.map(key => question.options.find(option => option.id === key)?.label ?? key).join(question.type === "ordering" ? " → " : ", ")}</p>}
          {question.explanation && <p>{question.explanation}</p>}
        </li>)}</ol>
      </details>
      <div className="assessment-admin-links review-actions">
        {(version.state === "draft" || version.state === "closed") && <AdminAssessmentForm operation="state" id={id} label="Lưu trữ" archive
          confirmation="Lưu trữ phiên bản này?"><input type="hidden" name="state" value="archived" /></AdminAssessmentForm>}
        {version.state === "draft" && <AdminAssessmentForm operation="state" id={id} label="Công bố" primary
          confirmation="Công bố phiên bản này sau khi đã thẩm định toàn bộ câu hỏi và quy tắc chấm?">
          <input type="hidden" name="state" value="published" /></AdminAssessmentForm>}
        {version.state === "published" && <AdminAssessmentForm operation="state" id={id} label="Đóng nhận lượt mới" confirmation="Dừng nhận lượt làm bài mới?">
          <input type="hidden" name="state" value="closed" /></AdminAssessmentForm>}
      </div>
    </section>
    <section className="ops-block bank-panel review-panel">
      <div className="bank-heading"><h2><BarChart3 size={19} aria-hidden />Thống kê</h2></div>
      <dl className="assessment-admin-metrics">{metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {Object.keys(data.levels).length > 0 && <p>Mức năng lực đã phát hành · {Object.entries(data.levels).map(([label, count]) => `${label} (${count})`).join(" · ")}</p>}
      {Object.keys(data.interests).length > 0 && <p>RIASEC nổi bật đã phát hành · {Object.entries(data.interests).map(([label, count]) => `${interestGroups[label as keyof typeof interestGroups]} (${count})`).join(" · ")}</p>}
      {!!data.audience.length && <details className="review-disclosure"><summary><School size={18} aria-hidden />Thống kê theo trường<ChevronDown size={17} aria-hidden /></summary><ul className="assessment-admin-list">{data.audience.map(row =>
        <li key={String(row.school)}><strong>{row.school}</strong><span>{row.eligible} đủ điều kiện · {row.unstarted} chưa bắt đầu · {row.working} đang làm · {row.completed} hoàn thành</span></li>)}</ul></details>}
    </section>
    <section className="ops-block bank-panel review-panel" id="luot-lam-bai">
      <div className="bank-heading">
        <h2><Users size={19} aria-hidden />Lượt làm bài và kết quả <span>{attempts.total}</span></h2>
        <a className={secondary} href={`${onlineAdminPath}/excel?${new URLSearchParams({ id, q: search, trangthai: state, trang: String(attempts.page) })}`}><Download size={16} aria-hidden />Xuất Excel theo bộ lọc</a>
      </div>
      <form className="bank-filter review-filter" action="#luot-lam-bai" role="search" aria-label="Lọc lượt làm bài">
        <label className="ops-field">Email<span><Search size={17} aria-hidden /><input type="search" placeholder="Tìm theo email" name="q" defaultValue={search} maxLength={160} /></span></label>
        <label className="ops-field">Trạng thái<AssessmentSelect name="trangthai" defaultValue={state}><option value="">Tất cả</option>
          <option value="active">Đang làm hoặc cần chốt</option><option value="submitted">Chờ phát hành</option>
          <option value="released">Đã phát hành</option></AssessmentSelect></label>
        <button className="festival-button filled admin-button-refined" type="submit"><SlidersHorizontal size={16} aria-hidden />Lọc</button>
      </form>
      <div className="assessment-admin-links review-actions">
        {(search || state) && <Link className="definition-clear" href={`${onlineAdminPath}/${id}#luot-lam-bai`}>Xóa bộ lọc</Link>}
        {data.expired > 0 && <AdminAssessmentForm operation="expire" id={id} label="Chốt lượt hết giờ" />}
        {data.submitted > data.released && <AdminAssessmentForm operation="release" id={id} label="Phát hành tất cả"
          confirmation="Phát hành kết quả đã chấm của phiên bản này cho người tham gia?" />}
      </div>
      {attempts.rows.length ? <ul className="assessment-admin-list">{attempts.rows.map(row => {
        const attemptId = String(row.id);
        const result = row.result ? JSON.parse(String(row.result)) as AssessmentResult : null;
        const draft = JSON.parse(String(row.draft)) as DraftState;
        return <li key={attemptId}><details><summary><strong>{row.email}</strong> · {Object.keys(draft.answers).length}/{definition.questions.length} câu · {
          row.status === "released" ? "Đã phát hành" : row.status === "submitted" ? "Chờ phát hành" : row.status === "expired" ? "Hết giờ, cần chốt" : "Đang làm"}</summary>
          <p>Bắt đầu {timestamp(row.started_at)} · Nộp {timestamp(row.submitted_at)} · Phát hành {timestamp(row.released_at)}</p>
          {result && <><p>{result.track === "digital" ? `${result.total}/100 · ${result.level}` : `Mã Holland ${result.holland || "—"}`}</p>
            <ul>{Object.entries(result.track === "digital" ? result.groups : { ...result.groups, ...result.skills }).map(([group, score]) =>
              <li key={group}>{groupName(group, result.track)} · {score ?? "—"}</li>)}</ul></>}
        </details><div className="assessment-admin-links">
          {!!row.submitted_at && !row.released_at && <AdminAssessmentForm operation="release" id={id} label="Phát hành" confirmation="Phát hành kết quả này cho người tham gia?">
            <input type="hidden" name="attemptId" value={attemptId} /></AdminAssessmentForm>}
          {version.state === "published" && <AdminAssessmentForm operation="grant" id={id} label="Cấp thêm lượt" confirmation="Cấp thêm một lượt cho tài khoản này?">
            <input type="hidden" name="attemptId" value={attemptId} /></AdminAssessmentForm>}
        </div></li>;
      })}</ul> : <div className="definition-empty"><Users size={20} aria-hidden />{search || state ? "Không có lượt làm bài phù hợp với bộ lọc." : "Chưa có lượt làm bài."}</div>}
      {attempts.total > 25 && <nav className="assessment-admin-links" aria-label="Phân trang lượt làm bài">
        {attempts.page > 1 && <Link href={getHref(attempts.page - 1)}>Trang trước</Link>}
        <span>Trang {attempts.page}/{Math.ceil(attempts.total / 25)}</span>
        {attempts.page * 25 < attempts.total && <Link href={getHref(attempts.page + 1)}>Trang sau</Link>}
      </nav>}
    </section>
  </>;
}

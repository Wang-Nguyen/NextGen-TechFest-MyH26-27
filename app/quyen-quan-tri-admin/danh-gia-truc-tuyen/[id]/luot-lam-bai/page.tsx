import AdminBackLink from "../../../admin-back-link";
import AssessmentSelect from "../../../assessment-select";
import Link from "next/link";
import { Eye, Download, Search, SlidersHorizontal, Users } from "lucide-react";
import { notFound } from "next/navigation";
import { assessmentAttempts, assessmentVersion, onlineAssessmentDashboard } from "@/lib/assessment-store";
import { scoreLabel, type AssessmentResult } from "@/lib/assessment-score";
import type { DraftState } from "@/lib/assessment-model";
import { verificationMode } from "@/lib/mail";
import { assessmentAdmin, onlineAdminPath, validAdminId } from "../../access";
import AdminAssessmentForm from "../../admin-form";

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const timestamp = (value: unknown) => value == null ? "—" : date.format(Number(value));
export default async function VersionAttempts({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; trang?: string; trangthai?: string }>;
}) {
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  const { id } = await params;
  const version = validAdminId(id) && assessmentVersion(id,viewer);
  if (!version) notFound();
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.slice(0, 160) : "";
  const state = typeof query.trangthai === "string" ? query.trangthai : "";
  const attempts = assessmentAttempts(id, search, state, 25, Number(query.trang));
  const data = onlineAssessmentDashboard(id, verificationMode());
  const { definition } = version;
  const getHref = (page: number) => `${onlineAdminPath}/${id}/luot-lam-bai?${new URLSearchParams({ q: search, trangthai: state, trang: String(page) })}#luot-lam-bai`;
  const secondary = "festival-button outlined admin-button-refined";
  return <>
    <header className="assessment-page-heading">
      <AdminBackLink href={`${onlineAdminPath}/${id}`} destination={definition.title} />
      <h1 className="definition-title">Danh sách người làm bài</h1>
    </header>
    <section className="ops-block bank-panel review-panel" id="luot-lam-bai">
      <div className="bank-heading">
        <h2><Users size={19} aria-hidden />Lượt làm bài và kết quả <span>{attempts.total}</span></h2>
        <a className={secondary} href={`${onlineAdminPath}/excel?${new URLSearchParams({ id, q: search, trangthai: state, trang: String(attempts.page) })}`}><Download size={16} aria-hidden />Xuất Excel theo bộ lọc</a>
      </div>
      <form className="bank-filter review-filter" action="#luot-lam-bai" role="search" aria-label="Lọc lượt làm bài">
        <label className="ops-field">Người làm bài<span><Search size={17} aria-hidden /><input type="search" placeholder="Tìm theo tên hoặc email" name="q" defaultValue={search} maxLength={160} /></span></label>
        <label className="ops-field">Trạng thái<AssessmentSelect name="trangthai" defaultValue={state}><option value="">Tất cả</option>
          <option value="active">Đang làm hoặc cần chốt</option><option value="submitted">Chờ phát hành</option>
          <option value="released">Đã phát hành</option></AssessmentSelect></label>
        <button className="festival-button filled admin-button-refined" type="submit"><SlidersHorizontal size={16} aria-hidden />Lọc</button>
      </form>
      <div className="assessment-admin-links review-actions">
        {(search || state) && <Link className="definition-clear" href={`${onlineAdminPath}/${id}/luot-lam-bai#luot-lam-bai`}>Xóa bộ lọc</Link>}
        {data.expired > 0 && <AdminAssessmentForm operation="expire" id={id} label="Chốt lượt hết giờ" />}
        {data.submitted > data.released && <AdminAssessmentForm operation="release" id={id} label="Phát hành tất cả"
          confirmation="Phát hành kết quả đã chấm của phiên bản này cho người tham gia?" />}
      </div>
      {attempts.rows.length ? <div className="table-scroll"><table className="review-table">
        <thead><tr><th>STT</th><th>Người làm bài</th><th>Bắt đầu</th><th>Đã trả lời</th><th>Điểm và kết quả</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>{attempts.rows.map((row, index) => {
          const attemptId = String(row.id);
          const draft = JSON.parse(String(row.draft)) as DraftState;
          const href = `${onlineAdminPath}/${id}/luot-lam-bai/${attemptId}`;
          return <tr key={attemptId}>
            <td>{(attempts.page - 1) * 25 + index + 1}</td>
            <td><Link prefetch={false} href={href} className="attempt-person review-name">
              {row.name || String(row.email)}{row.name && <small>{row.email}</small>}
            </Link></td>
            <td>{timestamp(row.started_at)}</td>
            <td>{Object.keys(draft.answers).length}/{definition.questions.length}</td>
            <td>{row.result ? scoreLabel(JSON.parse(row.result) as AssessmentResult) : "Chưa nộp"}</td>
            <td><span className="version-state" data-state={row.status === "released" ? "published" : row.status === "submitted" ? "draft" : row.status}>{
              row.status === "released" ? "Đã phát hành" : row.status === "submitted" ? "Chờ phát hành" : row.status === "expired" ? "Hết giờ, cần chốt" : "Đang làm"}</span></td>
            <td><div className="review-icons">
              <Link prefetch={false} href={href} aria-label={`Xem bài làm của ${row.email}`} title="Xem bài làm"><Eye size={18} aria-hidden /></Link>
          {!!row.submitted_at && !row.released_at && <AdminAssessmentForm iconOnly operation="release" id={id} label="Phát hành" confirmation="Phát hành kết quả này cho người tham gia?">
            <input type="hidden" name="attemptId" value={attemptId} /></AdminAssessmentForm>}
          {version.state === "published" && <AdminAssessmentForm iconOnly operation="grant" id={id} label="Cấp thêm lượt" confirmation="Cấp thêm một lượt cho tài khoản này?">
            <input type="hidden" name="attemptId" value={attemptId} /></AdminAssessmentForm>}
        </div></td></tr>;
      })}</tbody></table></div> : <div className="definition-empty"><Users size={20} aria-hidden />{search || state ? "Không có lượt làm bài phù hợp với bộ lọc." : "Chưa có lượt làm bài."}</div>}
      {attempts.total > 25 && <nav className="assessment-admin-links" aria-label="Phân trang lượt làm bài">
        {attempts.page > 1 && <Link href={getHref(attempts.page - 1)}>Trang trước</Link>}
        <span>Trang {attempts.page}/{Math.ceil(attempts.total / 25)}</span>
        {attempts.page * 25 < attempts.total && <Link href={getHref(attempts.page + 1)}>Trang sau</Link>}
      </nav>}
    </section>
  </>;
}

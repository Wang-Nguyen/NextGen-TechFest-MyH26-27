import AdminBackLink from "../../admin-back-link";
import Link from "next/link";
import { BarChart3, CalendarDays, ChevronDown, Clock3, ExternalLink, Files, ListChecks, Pencil, Repeat, School } from "lucide-react";
import { notFound } from "next/navigation";
import { assignedReviewer, canPublishAssessment, assessmentVersion, onlineAssessmentDashboard } from "@/lib/assessment-store";
import { interestGroups } from "@/lib/assessment-model";
import { verificationMode } from "@/lib/mail";
import { reviewers, assessmentAdmin, onlineAdminPath, validAdminId } from "../access";
import AdminAssessmentForm from "../admin-form";

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const timestamp = (value: unknown) => value == null ? "—" : date.format(Number(value));
const states: Record<string, string> = { draft: "Bản nháp", published: "Đã công bố", closed: "Đã đóng", archived: "Lưu trữ" };

export default async function OnlineVersion({ params }: {
  params: Promise<{ id: string }>;
}) {
  const viewer=await assessmentAdmin();
  if (!viewer) notFound();
  const { id } = await params;
  const version = validAdminId(id) && assessmentVersion(id,viewer,true);
  if (!version) notFound();
  if (version.reviewOnly) return <section className="ops-block bank-panel">
    <h1>{version.definition.title}</h1>
    <div className="assessment-admin-links">
      <Link className="festival-button outlined" href={onlineAdminPath+"/"+id+"/cau-hoi"}>Xem câu hỏi và đáp án</Link>
      {version.delegated && <AdminAssessmentForm operation="state" id={id} label="Công bố" primary confirmation="Công bố bộ đề đã thẩm định?">
        <input type="hidden" name="state" value="published" />
      </AdminAssessmentForm>}
    </div>
  </section>;
  const data = onlineAssessmentDashboard(id, verificationMode());
  const { definition } = version;
  const mayPublish=version.state==="draft" && canPublishAssessment(id,viewer.id);
  const metrics = [
    ["Tài khoản đủ điều kiện", data.eligible], ["Người đã bắt đầu", data.people], ["Chưa bắt đầu", data.unstarted],
    ["Đang làm", data.working], ["Đã hoàn thành", data.completed], ["Lượt cần chốt", data.expired],
    ["Kết quả đã phát hành", data.released], ["Tỷ lệ hoàn thành", data.eligible ? `${Math.round(data.completed * 100 / data.eligible)}%` : "—"],
    ...(definition.track === "digital" ? [["Điểm TB đã phát hành", data.digitalAverage ?? "—"]] : []),
  ];
  const secondary = "festival-button outlined admin-button-refined";
  return <>
    <header className="assessment-page-heading">
      <AdminBackLink href={onlineAdminPath} destination="ngân hàng bộ đề" />
      <div className="review-title">
        <h1 className="definition-title">{definition.title}</h1>
        <span className="version-state" data-state={version.state}>{states[version.state]}</span>
      </div>
      {version.state === "draft" && <details className="rename-version">
        <summary className={secondary}><Pencil size={16} aria-hidden />Đổi tên</summary>
        <AdminAssessmentForm operation="rename" label="Lưu" id={id}>
          <label className="ops-field">Tên bộ đề<input name="title" defaultValue={definition.title} required maxLength={160} /></label>
        </AdminAssessmentForm>
      </details>}
    </header>
    <section className="ops-block bank-panel review-panel">
      <div className="bank-heading">
        <h2><Files size={19} aria-hidden />Phiên bản {version.version}</h2>
        <div className="assessment-admin-links">
          {version.state === "draft" && <Link className={secondary} href={`${onlineAdminPath}/tao?sua=${id}`}><Pencil size={16} aria-hidden />Sửa bản nháp</Link>}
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
      {["super","administrator"].includes(viewer.role) && version.author===viewer.id && version.state==="draft" &&
        <AdminAssessmentForm operation="reviewer" id={id} label="Lưu phân công">
          <label className="ops-field">Người thẩm định và công bố
            <select name="reviewer" defaultValue={assignedReviewer(id)}>
              <option value="">Chưa phân công</option>
              {reviewers().map(person=><option key={person.id} value={person.id}>{person.label}</option>)}
            </select>
          </label>
        </AdminAssessmentForm>}
      <div className="assessment-admin-links review-actions">
        {(version.state === "draft" || version.state === "closed") && <AdminAssessmentForm operation="state" id={id} label="Lưu trữ" archive
          confirmation="Lưu trữ phiên bản này?"><input type="hidden" name="state" value="archived" /></AdminAssessmentForm>}
        {version.state==="draft" && !mayPublish && <p>Cần người khác thẩm định và công bố bộ đề do bạn soạn hoặc chỉnh sửa.</p>}
        {mayPublish && <AdminAssessmentForm operation="state" id={id} label="Công bố" primary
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
  </>;
}

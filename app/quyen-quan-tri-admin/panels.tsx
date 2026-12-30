import { directoryUnitScope, programUnits, activeRoles, isSuperAdmin, departmentPrograms, canModerateArticle, ownsResource, directoryScope, visibleResource, protectedResource } from "@/lib/admin-operations";
import { permitted } from "@/lib/access-policy";
import { ProgramUnitField, WorkAccess } from "./program-work";
import { canManageWorkAccess, workPrograms } from "@/lib/admin-operations";
import { workPath } from "./work-path";
import AdminBackLink from "./admin-back-link";
import ZoneTools from "./zone-tools";
import WorkPeople from "./work-people";
import { adminPath } from "@/lib/admin-path";
import Image from "next/image";
import Link from "next/link";
import Form from "next/form";
import { MapPinPlus, UserRoundPlus, MapPinned, School, Activity, Archive, ArrowLeft, ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleX, ClipboardCheck, ClipboardList, Clock3, Download, Eye, FileText, FolderOpen, FolderTree, History, ImageIcon, Inbox, LockKeyhole, Pencil, QrCode, Save, Search, Send, Square, Ticket, Trash2, Trophy, Upload, UserMinus, UserRound, UsersRound, X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import DefinitionEditor from "./danh-gia-truc-tuyen/tao/editor";
import { libraryFiles, articleCategoryIds, assessmentBankStatus, can, canExportSupport, canManageProgramAttendance, configuredAdmin, globalOperator as ops, hasAdminAccess, isAdministrator, programRegistrationResponseCount, programRegistrationResponses, publishedSites, rosterFor, rows, roles, schoolsFor, groupAccess, zoneEventAccess, zoneManagers, schoolScope, scopeFilter, siteScope, type Viewer } from "@/lib/admin-operations";
import { reportData, parseReportDates, reportDateParams, reportTable, reportTitles, type ReportKind } from "@/lib/admin-reports";
import ReportDownloadList from "./report-download-list";
import ExperiencePanel from "./trai-nghiem/panel";
import AssessmentProgress from "./assessment-progress";
import AssessmentTable from "./assessment-table";
import NewsSelectionTable from "./news-selection-table";
import ReviewRefreshButton from "./review-refresh-button";
import { articleDateValue, articleFormat } from "@/lib/article-editorial";
import { articleFileLink } from "@/lib/article-file";
import { verificationMode } from "@/lib/mail";
import OperationForm from "./operation-form";
import ProgramAttendanceScanner from "./program-attendance-scanner";
import { showProgramQr } from "./program-attendance-action";

import RowDetailsDialog from "./row-details-dialog";
import { staffPasswordMin, staffPasswordMax } from "@/lib/password";
import StaffDirectory, { OwnerFields, StaffAccountForm, StaffPhone, StaffPassword, StaffScopeFields, StaffTotpField, type StaffAccount } from "./staff-directory";
import ParticipantDirectory from "./participant-directory";
import ContestDirectory from "./contest-directory";
import { todayInVietnam } from "@/lib/registration";
import { countVerified, listVerified } from "@/lib/store";
import { contestFields, contestFormats, defaultRegistrationQuestions, editorialData, eventFields, maxProgramCapacity, missingProgramFields, registrationQuestions, registrationQuestionTypes, type ProgramKind } from "@/lib/program-editorial";
import { ProgramEditor, ProgramLongText, ScheduleEditor } from "./program-editor";
import ProgramPicker from "./program-picker";
import ProgramTimeInput from "./program-time-input";
import ProgramCoverInput from "./program-cover-input";
import ProgramRegistrationEditor from "./program-registration-editor";
import { OperationField, OperationFieldError } from "./operation-field-error";
import EnrolmentImportForm from "./enrolment-import-form";
import AssessmentQuestionTabs from "./assessment-question-tabs";
import IntegerInput from "./integer-input";
import { registrationNamePattern } from "@/lib/registration";
import { programResponseTable } from "@/lib/program-response-table";
import { adminListPageSize, paginate, pageWindow } from "@/lib/admin-pagination";
import type { AdminModule } from "./admin-navigation";
import ArticleBody from "../article-body";
import AssessmentQuestionList from "../assessment-question-list";
import RegistrationQrDialog from "../registration-qr-dialog";
import ArticleEditor, { ArticlePreviewButton, ArticlePublicationFields } from "./article-editor";
import CreateBlock from "./create-block";
import { PaginatedItems, PaginatedTable } from "./paginated-list";
import MediaLibrary from "./media-library";


import MentorPanel from "./mentor/panel";
export const moduleTitles = {
  mentor: "Đặt lịch Mentor",
  events: "Ngày hội", schools: "Trường và Đơn vị", tests: "Đánh giá năng lực", experiences: "Hoạt động trải nghiệm",
  contests: "Cuộc thi", "news-categories": "Danh mục tin tức", content: "Bài viết", media: "Medias", "news-review": "Duyệt Tin", reports: "Báo cáo",
  participants: "Tài khoản người tham gia", staff: "Tài khoản Quản trị", audit: "Nhật ký",
} satisfies Record<AdminModule, string>;

export function canViewAdminModule(v: Viewer, module: AdminModule) {
  if (module === "staff") return Object.hasOwn(activeRoles,v.role);
  if (module === "experiences") return can(v, "tests");
  if (module === "reports") return can(v,"reports");
  if (module === "content" || module === "media") return permitted(v,"author");
  if (module === "news-review") return permitted(v,"moderate");
  if (module === "mentor") return hasAdminAccess(v);
  if (module === "news-categories") return hasAdminAccess(v);
  return can(v, module) || (module === "events" && v.role==="checkin" && permitted(v,"check"));
}

export function adminModuleLinks(v: Viewer, assigned = isAdministrator(v) ? [] : workPrograms(v)) {
  return (Object.keys(moduleTitles) as AdminModule[])
    .filter(key => canViewAdminModule(v, key) || assigned.some(p => p.kind === key))
    .map(key => ({ key, label: moduleTitles[key] }));
}

type DataRow = ReturnType<typeof rows>[number];
type Option = { value: string; label: string; disabled?:boolean };
const s = (v: unknown) => v == null ? "" : String(v);
const statuses: Record<string,string> = {
  draft: "Nháp", published: "Đã công bố", pending: "Chờ duyệt", approved: "Đã duyệt", review: "Chờ duyệt",
  archived: "Đã lưu trữ", paper: "Phiếu giấy chờ nhập", done: "Hoàn tất", active: "Đang hoạt động",
};
const status = (value: unknown) => statuses[s(value)] || "Chưa ghi nhận";
const trackLabel = (t: unknown) => t === "digital" ? "Năng lực số" : "Nghề nghiệp";
const dateTime = new Intl.DateTimeFormat("vi-VN",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Ho_Chi_Minh"});
const articleDate = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});
const options = (data: DataRow[], label = "label"): Option[] => data.map(r => ({value:s(r.id),label:s(r[label])}));
const fixed = (values: readonly (readonly [string,string])[]): Option[] => values.map(([value,label])=>({value,label}));
export function Block({ id, title, icon: Icon = ClipboardList, action, create, children }: {
  id?: string; title: string; icon?: LucideIcon; action?: ReactNode; create?: { label: string; form: ReactNode }; children?: ReactNode;
}) {
  const heading = <h2 className="ops-block-heading"><span><Icon size={19} aria-hidden="true" /></span>{title}</h2>;
  if (create) return <CreateBlock id={id} heading={heading} action={action} label={create.label} form={create.form}>{children}</CreateBlock>;
  return <section className="ops-block" id={id}>{action ? <div className="ops-block-toolbar">{heading}{action}</div> : heading}{children}</section>;
}
function Table({ heads, children, count, tableClassName, pageSize }: {pageSize?:number;heads:string[];children:ReactNode;count:number;tableClassName?:string}) {
  return count ? <PaginatedTable pageSize={pageSize} label={heads.join(", ")} tableClassName={tableClassName} tableRole={tableClassName ? "table" : undefined}
    headers={<tr>{heads.map(h=><th key={h} scope="col">{h}</th>)}</tr>}>
    {children}
  </PaginatedTable> : <div className="ops-empty"><Inbox size={22} aria-hidden="true" /><p>Chưa có dữ liệu trong phạm vi của bạn.</p></div>;
}
function Input({label,name,type="text",value,min,max,minLength,maxLength=160,required=true,personalName=false}:{
  label:string;name:string;type?:string;value?:string;min?:number;max?:number;minLength?:number;maxLength?:number;required?:boolean;personalName?:boolean;
}) {
  if (type === "time") return <ProgramTimeInput label={label} name={name} value={value} required={required} />;
  if (type === "date" || type === "datetime-local") {
    return <ProgramPicker label={label} name={name} type={type} value={value} required={required} />;
  }
  return <OperationField required={required}><span>{label}</span>
    {type === "number" ? <IntegerInput name={name} value={value} min={min} max={max} required={required} /> :
      <input name={name} type={type} defaultValue={value} required={required} minLength={minLength} maxLength={maxLength}
        pattern={personalName ? registrationNamePattern : type === "text" && required ? ".*\\S.*" : undefined}
        title={personalName ? "Nhập ít nhất 2 chữ cái. Họ tên chỉ gồm chữ và khoảng trắng." : undefined}
        autoComplete={type==="password"?"new-password":undefined} />}
    <OperationFieldError name={name} />
  </OperationField>;
}
function TextArea({label,name,value,maxLength=5000,required=true,placeholder}:{label:string;name:string;value?:string;maxLength?:number;required?:boolean;placeholder?:string}) {
  return <OperationField required={required}><span>{label}</span><textarea required={required} name={name} defaultValue={value} maxLength={maxLength} rows={4} placeholder={placeholder} />
    <OperationFieldError name={name} />
  </OperationField>;
}
function Select({label,name,items,required=true,emptyLabel,value=""}:{label:string;name:string;items:Option[];required?:boolean;emptyLabel?:string;value?:string}) {
  return <OperationField required={required}><span>{label}</span>
    <span className="ops-select-control">
      <select name={name} required={required} defaultValue={value}>
        <option value="">{emptyLabel ?? (required ? "Chọn một mục" : "Toàn hệ thống")}</option>
        {items.map(item=><option key={item.value} value={item.value} disabled={item.disabled}>{item.label}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </span>
    <OperationFieldError name={name} />
  </OperationField>;
}

function ProgramFields({ viewer,row, contest=false }: { viewer:Viewer; row?:DataRow; contest?:boolean }) {
  const info=editorialData(row?.details);
  const limits=new Map<string,number | "words">(contest ? contestFields : eventFields);
  function characterLimit(name: string) {
    const limit = limits.get(name);
    return typeof limit === "number" ? limit : undefined;
  }
  const field=(name:string,label:string,type="text")=><Input name={name} label={label} type={type}
    value={info[name] || ""} required={false} maxLength={characterLimit(name)} min={type==="number"?1:undefined} max={type==="number"?999:undefined} />;
  const paragraph=(name:string,label:string,placeholder?:string)=>limits.get(name) === "words" ?
    <ProgramLongText name={name} label={label} value={info[name] || ""} placeholder={placeholder} /> :
    <TextArea name={name} label={label} value={info[name] || ""}
    required={false} maxLength={characterLimit(name)} placeholder={placeholder} />;
  const localDeadline=row?.deadline ? new Date(Number(row.deadline)+7*3_600_000).toISOString().slice(0,16) : "";
  return <ProgramEditor sections={[
    { title:"Thông tin chung", icon:<FileText size={15} aria-hidden="true" />, content:<>
      <div className="ops-grid">
        {contest ? <>
          <Input name="title" label="Tên hạng mục" value={s(row?.title)} />
          <Input name="deadline" label="Hạn nộp (giờ Việt Nam)" type="datetime-local" value={localDeadline} />
          <Input name="quota" label="Số suất chung kết" type="number" min={0} max={1000} value={s(row?.quota ?? 0)} />
        </> : <>
          <Input name="label" label="Tên ngày hội hoặc điểm tổ chức" value={s(row?.label)} />
          <Input name="day" label="Ngày bắt đầu" type="date" value={s(row?.day)} />
          {field("endDay","Ngày kết thúc (nếu kéo dài nhiều ngày)","date")}
          <Input name="capacity" label="Sức chứa" type="number" min={1} max={maxProgramCapacity} value={s(row?.capacity)} />
        </>}
      </div>
      {contest ? field("venue","Địa điểm hoặc hình thức tổ chức") :
        <Input name="venue" label="Tên địa điểm và địa chỉ đầy đủ" maxLength={300} value={s(row?.venue)} />}
      <div className="ops-grid ops-grid-two">{field("organizer","Đơn vị tổ chức")}{field("audience","Đối tượng tham gia")}</div>
      {field("coorganizers","Đơn vị phối hợp, đối tác hoặc nhà tài trợ")}
      {field("summary","Mô tả ngắn trên danh sách")}
      {paragraph("description","Nội dung giới thiệu đầy đủ")}
      {contest ? paragraph("theme","Chủ đề, mục tiêu và đề bài") : paragraph("highlights","Điểm nổi bật, khách mời và hoạt động trải nghiệm")}
    </> },
    { title:contest ? "Các vòng thi" : "Lịch hoạt động", icon:<CalendarDays size={15} aria-hidden="true" />, ownHeading:true, content:<>
      <ScheduleEditor value={contest ? info.rounds : info.agenda} contest={contest} />
      {contest && paragraph("milestones","Ghi chú các mốc thời gian", "Ví dụ: thời gian thông báo kết quả, lịch tập huấn hoặc lịch dự kiến.")}
    </> },
    { title:contest ? "Thể lệ và bài nộp" : "Tham gia và di chuyển", icon:<ClipboardList size={15} aria-hidden="true" />, content:contest ? <>
        <div className="ops-grid">
          <Select name="format" label="Hình thức dự thi" items={contestFormats} value={info.format} required={false} emptyLabel="Chọn hình thức" />
          {field("teamMin","Số thành viên tối thiểu nếu thi đội","number")}
          {field("teamMax","Số thành viên tối đa nếu thi đội","number")}
        </div>
        <TextArea name="rules" label="Thể lệ, điều kiện và cách xử lý đồng điểm" value={s(row?.rules)} required={false} />
        {paragraph("submission","Yêu cầu bài nộp và cách nộp")}
        {paragraph("rubric","Tiêu chí chấm và cách tính điểm")}
        {paragraph("appeals","Quy trình phúc khảo và thời hạn tiếp nhận")}
        {field("rulesUrl","Liên kết văn bản thể lệ","url")}
    </> : <>
      {paragraph("participation","Điều kiện và cách tham gia, check-in")}
      {paragraph("preparation","Chuẩn bị, di chuyển và hỗ trợ tại điểm", "Ví dụ: giấy tờ cần mang, cổng vào, điểm đón và gửi xe.")}
      {paragraph("accessibility","Hỗ trợ tiếp cận và lưu ý an toàn", "Ví dụ: lối đi xe lăn, hỗ trợ y tế, phương án khi thời tiết xấu.")}
      {field("mapUrl","Liên kết bản đồ","url")}
    </> },
    { title:contest ? "Đăng ký và giải thưởng" : "Đăng ký và tài liệu", icon:<Ticket size={15} aria-hidden="true" />, content:<>
      <div className="ops-grid ops-grid-two">
        {contest && field("registrationOpen","Mở đăng ký (giờ Việt Nam)","datetime-local")}
        {field("registrationClose","Đóng đăng ký (giờ Việt Nam)","datetime-local")}
        <Input name="fee" label="Phí tham gia (đồng, nhập 0 nếu miễn phí)" type="number" min={0} value={info.fee} required={false} />
      </div>
      <ProgramRegistrationEditor initialMode={info.registrationMode || "external"} initialUrl={info.registrationUrl || ""}
        initialQuestions={info.registrationMode === "internal" ? registrationQuestions(info.registrationQuestions) : defaultRegistrationQuestions}
        questionTypes={registrationQuestionTypes} contest={contest} />
      {contest && paragraph("prizes","Giải thưởng và quyền lợi", "Nêu cơ cấu giải, chứng nhận và quyền lợi nếu có.")}
      {field("documentUrl","Liên kết tài liệu hoặc biểu mẫu","url")}
      {paragraph("faq","Câu hỏi thường gặp", "Ghi từng câu hỏi và câu trả lời, cách nhau bằng một dòng trống.")}
    </> },
    { title:"Ảnh bìa và liên hệ", icon:<ImageIcon size={15} aria-hidden="true" />, content:<>
      <ProgramCoverInput current={info.coverUrl} alt={info.coverAlt} />
      {paragraph("contact","Đại diện hoặc kênh hỗ trợ công khai", "Ví dụ: tên bộ phận, email, số điện thoại và giờ hỗ trợ.")}
    </> },
    ...(!row && canManageWorkAccess(viewer) ? [{title:"Phân quyền công việc", icon:<ClipboardCheck size={15} aria-hidden/>, content:<WorkAccess viewer={viewer}/>}] : []),
  ]} />;
}

function ProgramReadiness({ missing }: { missing:string[] }) {
  return <p className="ops-readiness" data-ready={missing.length===0}>
    {missing.length ? <><strong>Cần bổ sung</strong> {missing.join(", ")}</> : "Đã điền các mục nội dung chính"}
  </p>;
}

export function ProgramResponses({ viewer, kind, id, requestedPage }: {
  viewer: Viewer; kind: ProgramKind; id: string; requestedPage: number;
}) {
  const total = programRegistrationResponseCount(viewer, kind, id);
  if (total === undefined) return null;
  const size = 10;
  const { page, pages, start } = pageWindow(total, requestedPage, size);
  const responses = total ? programRegistrationResponses(viewer, kind, id, { limit: size, offset: start }) : [];
  const { columns, rows: data } = programResponseTable(responses);
  const path = programManagementPath(kind, id) + "/phan-hoi";
  return <Block title="Phản hồi đăng ký" icon={UsersRound} action={total > 0 &&
    <a className="festival-button outlined admin-button-compact" href={path + "/xlsx"}>
      <Download size={16} aria-hidden="true" /> Xuất Excel
    </a>}>
    <p className="supporting"><strong>{total.toLocaleString("vi-VN")}</strong> người đã đăng ký</p>
    {data.length ? <div className="table-scroll" role="region" aria-label="Bảng phản hồi đăng ký" tabIndex={0}>
      <table className="ops-response-table" role="table" aria-label="Phản hồi đăng ký">
        <thead><tr role="row">{columns.map(title => <th key={title} scope="col" role="columnheader">{title}</th>)}</tr></thead>
        <tbody>{data.map((values, index) => <tr key={responses[index].email} role="row">
          {values.map((value, column) => <td key={columns[column]} role="cell">
            <span className="ops-response-cell-label" aria-hidden="true">{columns[column]}</span>
            <span>{typeof value === "number" ? <time dateTime={new Date(value).toISOString()}>{dateTime.format(value)}</time> : value || "—"}</span>
          </td>)}
        </tr>)}</tbody>
      </table>
    </div> : <p className="ops-empty">Chưa có phản hồi đăng ký.</p>}
    {pages > 1 && <nav className="admin-pagination" aria-label="Phân trang phản hồi đăng ký">
      {page > 1 && <Link prefetch={false} className="festival-button outlined" href={`${path}?trang=${page - 1}`}>
        <ChevronLeft size={16} aria-hidden="true" /> Trang trước
      </Link>}
      <span>Trang {page} / {pages}</span>
      {page < pages && <Link prefetch={false} className="festival-button outlined" href={`${path}?trang=${page + 1}`}>
        Trang sau <ChevronRight size={16} aria-hidden="true" />
      </Link>}
    </nav>}
  </Block>;
}

function ProgramAction({ kind, id, title, action, version }: { kind: ProgramKind; id: string; title: string; action: "publish" | "end"; version?: number }) {
  const ending = action === "end";
  return <OperationForm module={kind} record={id} version={version}
    operation={ending ? "end" : kind === "events" ? "publish" : "track-publish"}
    label={ending ? "Kết thúc" : "Công khai chương trình"}
    buttonIcon={ending ? <Square size={14} aria-hidden="true" /> : <Upload size={14} aria-hidden="true" />}
    buttonTone={ending ? "danger" : "success"}
    confirmation={{
      actionLabel: ending ? "Kết thúc" : "Công khai",
      message: ending
        ? `Bạn có chắc chắn muốn kết thúc chương trình “${title}”? TechFest sẽ dừng tiếp nhận đăng ký cho chương trình này.`
        : `Bạn có chắc chắn muốn công khai chương trình “${title}”? Chương trình sẽ hiển thị trên website TechFest.`,
    }} />;
}

function ProgramPublicationSchedule({ kind, id, version, scheduled }: { kind: ProgramKind; id: string; version?: number; scheduled: boolean }) {
  if (scheduled) return <OperationForm module={kind} operation="cancel-publication" record={id}
    version={version} label="Hủy lịch công bố" confirmation={{ message: "Bạn có muốn hủy lịch công bố này không?", actionLabel: "Hủy lịch công bố" }} buttonIcon={<CalendarDays size={14} aria-hidden="true" />} />;
  return <RowDisclosure label="Hẹn giờ công bố" icon={CalendarDays}>
    <OperationForm module={kind} operation="schedule-publication" record={id} version={version}
      label="Lưu lịch công bố" buttonIcon={<CalendarDays size={14} aria-hidden="true" />}>
      <Input name="publishAt" type="datetime-local" label="Ngày giờ công bố (giờ Việt Nam)" />
    </OperationForm>
  </RowDisclosure>;
}

function Metrics({ items }: { items:{ label:string; value:number; icon:LucideIcon }[] }) {
  return <dl className="ops-metrics">{items.map(({ label, value, icon: Icon }) =>
    <div key={label}><Icon size={20} aria-hidden="true" /><div><dt>{label}</dt><dd>{value.toLocaleString("vi-VN")}</dd></div></div>)}</dl>;
}

function RowDisclosure({ label, icon: Icon, children }: { label: string; icon: LucideIcon; children: ReactNode }) {
  const compact = label.split(" ").length > 3;
  return <details>
    <summary className={compact ? "festival-button outlined program-icon" : "festival-button outlined"} title={label} aria-label={label}>
      <Icon size={18} aria-hidden="true" /><span>{label}</span>
      {!compact && <ChevronDown size={13} className="row-action-chevron" aria-hidden="true" />}
    </summary>
    {children}
  </details>;
}

function eventRows(v: Viewer, id?: string) {
  const shared=departmentPrograms(v,"events","s.id");
  const scope=siteScope(v);
  return rows(`SELECT s.*,e.details,p.ended_at,v.version,v.author,a.submitted_by,a.approved_at,
      (SELECT COUNT(*) FROM ops_program_registrations WHERE site_id=s.id) AS registration_count,
      live.published_at AS publication_at, COALESCE(live.published_at<=?,false) AS has_live
    FROM ops_sites s JOIN ops_site_versions v ON v.site_id=s.id AND
      v.version=(SELECT MAX(version) FROM ops_site_versions WHERE site_id=s.id)
    LEFT JOIN ops_site_versions live ON live.site_id=s.id AND live.version=(
      SELECT MAX(version) FROM ops_site_versions WHERE site_id=s.id AND published_at IS NOT NULL)
    LEFT JOIN ops_site_versions first ON first.site_id=s.id AND first.version=1
    LEFT JOIN ops_site_editorial e ON e.site_id=v.site_id AND e.version=v.version
    LEFT JOIN ops_site_reviews a ON a.site_id=v.site_id AND a.version=v.version
    LEFT JOIN ops_program_endings p ON p.site_id=s.id
    WHERE ${visibleResource(v,"events","s.id")} AND (${scopeFilter("s.id")} OR ${shared.sql}) AND (? IS NULL OR s.id=?) AND s.id NOT IN (SELECT site_id FROM ops_removed_sites)
    AND (?=0 OR EXISTS(SELECT 1 FROM ops_groups g WHERE g.site_id=s.id AND ${scopeFilter("g.school_id", "school")}))
    ORDER BY COALESCE(p.ended_at,CASE WHEN COALESCE(v.saved_at,0)>COALESCE(NULLIF(live.published_at,0),first.saved_at,0)
      THEN v.saved_at ELSE COALESCE(NULLIF(live.published_at,0),first.saved_at,0) END) DESC,s.rowid DESC`,
    Date.now(),scope,...shared.values,id ?? null,id ?? null,Number(v.role==="school"),schoolScope(v));
}

function eventStatus(r: DataRow) {
  const ended = Boolean(r.ended_at);
  const published = Number(r.has_live) === 1;
  const scheduled = Number(r.publication_at) > Date.now();
  const draft = r.status === "draft" && !published && !scheduled;
  const reviewState = r.approved_at ? "approved" : r.submitted_by ? "review" : "draft";
  return { ended, draft, scheduled, reviewState, state: ended ? "ended" : scheduled ? "review" : published || !draft ? "active" : reviewState,
    label: ended ? "Đã kết thúc" : scheduled ? `Hẹn công bố ${dateTime.format(Number(r.publication_at))}`
      : published ? "Đã công bố" : draft ? status(reviewState) : status(r.status) };
}

export function programManagementPath(kind: ProgramKind, id: string) {
  return `${adminPath}/chuong-trinh/${kind === "events" ? "ngay-hoi" : "cuoc-thi"}/${encodeURIComponent(id)}`;
}

function ProgramEditDisclosure({ label, children }: { label: string; children: ReactNode }) {
  return <details className="ops-edit">
    <summary className="festival-button outlined program-icon" title={label} aria-label={label}>
      <Pencil size={18} aria-hidden="true" /><span>{label}</span>
    </summary>
    {children}
  </details>;
}

function ProgramFacts({ facts }: { facts: [string, ReactNode][] }) {
  return <div className="program-facts">
    <table aria-label="Thông tin chương trình">
      <thead><tr>{facts.map(([name]) => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody><tr>{facts.map(([name, value]) => <td key={name}>
        <span aria-hidden="true">{name}</span><div>{value}</div>
      </td>)}</tr></tbody>
    </table>
  </div>;
}

function ProgramCapacity({ registered, capacity }: { registered: number; capacity?: number }) {
  const count = registered.toLocaleString("vi-VN");
  const limit = capacity?.toLocaleString("vi-VN");
  const label = limit === undefined ? `${count} người đã đăng ký` : `${count} người đã đăng ký trên sức chứa ${limit}`;
  return <p className="ops-program-meta" role="group" aria-label={label} title={label}>
    <UsersRound size={16} aria-hidden="true" /> {limit === undefined ? count : `${count} / ${limit}`}
  </p>;
}

function EventManagement({ v, r }: { v: Viewer; r: DataRow }) {
  const mayPublishDirectly = isAdministrator(v);
  const info = editorialData(r.details);
  const missing = missingProgramFields(info, false);
  const { ended, draft, scheduled, reviewState, state, label } = eventStatus(r);
  const version = Number(r.version);
  const id = s(r.id);
  return (
    <section className="ops-program-card">
      <div className="ops-program-head">
        <ProgramSummary kind="events" id={id} summary={info.summary}/>
        <div className="ops-program-head-actions">
          {ops(v) && !ended && Number(r.has_live) === 1 &&
            <RegistrationQrDialog title={s(r.label)} label="Hiện QR chương trình" loadProgramImages={showProgramQr.bind(null, "events", id)} />}
        </div>
      </div>
      <ProgramFacts facts={[
        ["Ngày tổ chức", s(r.day).split("-").reverse().join("/")], ["Địa điểm", r.venue],
        ["Đã đăng ký", <ProgramCapacity registered={Number(r.registration_count)} capacity={Number(r.capacity)} />],
        ["Trạng thái", <span key="state" className="admin-status" data-program-state={state}>{label}</span>],
      ]} />
      {!ended && draft && <ProgramReadiness missing={missing} />}
      {!ended && draft && <ProgramEditDisclosure label="Chỉnh sửa nội dung">
        <OperationForm editorial module="events" operation="save" record={id} label="Lưu bản nháp mới"><ProgramFields viewer={v} row={r} /></OperationForm>
      </ProgramEditDisclosure>}
      {Number(r.has_live) === 1 && <p className="supporting">Ngày hội đã công khai, không thể sửa.</p>}
      <div className="admin-row-actions" key={version}>
        {(draft || scheduled) && <Link className="festival-button outlined program-icon" title="Xem trước bản nháp" aria-label="Xem trước bản nháp" prefetch={false} href={`${adminPath}/xem-truoc/ngay-hoi/${id}`}><Eye size={16} aria-hidden="true" /></Link>}
        {r.has_live===1 && <Link className="festival-button outlined program-icon" title="Xem trang công khai" aria-label="Xem trang công khai" href={`/ngay-hoi/${id}`}><ArrowUpRight size={14} aria-hidden="true" /></Link>}
        {!mayPublishDirectly && !ended && draft && reviewState==="draft" && !missing.length &&
          <OperationForm module="events" operation="submit" record={id} version={version} label="Gửi duyệt" buttonIcon={<Send size={14} aria-hidden="true" />} />}
        {ops(v) && !ended && draft && reviewState==="review" && r.author!==v.id && r.submitted_by!==v.id &&
          <OperationForm module="events" operation="approve" record={id} version={version} label="Duyệt phiên bản" buttonIcon={<Check size={14} aria-hidden="true" />} />}
        {ops(v) && !ended && draft && (mayPublishDirectly ? !missing.length : reviewState==="approved") &&
          <><ProgramAction kind="events" id={id} title={s(r.label)} action="publish" version={version} />
            <ProgramPublicationSchedule kind="events" id={id} version={version} scheduled={false} /></>}
        {ops(v) && !ended && scheduled && <ProgramPublicationSchedule kind="events" id={id} version={version} scheduled />}
        {ops(v) && !ended && r.has_live===1 && <ProgramAction kind="events" id={id} title={s(r.label)} action="end" />}
        {mayPublishDirectly && <OperationForm module="events" operation="delete" record={id}
          label="Xóa ngày hội" buttonTone="danger" buttonIcon={<Trash2 size={14} aria-hidden="true" />} confirmation={{
            actionLabel: "Xóa ngày hội",
            message: `Xóa “${s(r.label)}” khỏi danh sách và website? TechFest sẽ đóng đăng ký, đồng thời giữ dữ liệu đã ghi nhận để đối soát.`,
          }} />}
      </div>
    </section>
  );
}

export function ProgramCreationForm({ v, kind }: { v: Viewer; kind: "events" | "contests" }) {
  const mayPublishDirectly = isAdministrator(v);
  const contest = kind === "contests";
  const instructions = contest
    ? (mayPublishDirectly ? "Lưu bản nháp rồi công bố khi đã điền đủ thể lệ và hạng mục còn hạn đăng ký." :
      "Cần người khác duyệt thể lệ trước khi công bố.")
    : (mayPublishDirectly ? "Lưu bản nháp rồi công bố khi đã điền đủ nội dung." :
      "Cần người khác duyệt trước khi công bố.");
  return <section className="ops-block ops-program-create-form" aria-label="Biểu mẫu tạo chương trình">
    <p className="supporting">{instructions}</p>
    <OperationForm editorial module={kind} operation={contest ? "track" : "save"}
      label={contest ? "Lưu hạng mục nháp" : "Lưu ngày hội nháp"} showCancel={false} iconOnly={false}>
      <ProgramFields viewer={v} contest={contest} />
    </OperationForm>
  </section>;
}

function Events({v}:{v:Viewer}) {
  const scope=siteScope(v);
  const data=eventRows(v);
  const history=can(v,"events") ? rows(`SELECT v.* FROM ops_site_versions v JOIN ops_sites s ON s.id=v.site_id
    WHERE ${scopeFilter("s.id")} AND ${visibleResource(v,"events","s.id")} AND s.id NOT IN (SELECT site_id FROM ops_removed_sites)
    ORDER BY v.rowid DESC`,scope) : [];
  const headings = ["STT", "Ngày hội", "Ngày tổ chức", "Địa điểm", "Đăng ký / Sức chứa", "Trạng thái", "Chi tiết"];
  return <>
    <Metrics items={[
      {label:"Ngày hội trong phạm vi",value:data.length,icon:CalendarDays},
      {label:"Đang hiển thị trên website",value:data.filter(row=>row.has_live).length,icon:Eye},
      {label:"Bản nháp cần xử lý",value:data.filter(row=>row.status==="draft" && !row.ended_at).length,icon:FileText},
    ]} />
    <Block title="Danh sách ngày hội" icon={CalendarDays}>
      {data.length===0 ? <div className="ops-empty"><CalendarDays size={24} aria-hidden="true" /><p>Chưa có ngày hội trong phạm vi của bạn.</p></div> :
      <PaginatedTable label="Danh sách ngày hội" tableLabel="Danh sách ngày hội" tableRole="table" tableClassName="ops-program-table"
        headers={<tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr>}>
      {data.map((r, index) => {
        const { state, label } = eventStatus(r);
        const id = s(r.id);
        const day = s(r.day);
        return <tr key={id} role="row">
          <td className="ops-program-list-number" role="cell">{index + 1}</td>
          <th className="ops-program-list-name" scope="row" role="rowheader">{r.label}</th>
          <td className="ops-program-list-value" role="cell">
            <span className="ops-program-list-label" aria-hidden="true">Ngày tổ chức</span>
            <time dateTime={day}>{day.split("-").reverse().join("/")}</time>
          </td>
          <td className="ops-program-list-value" role="cell"><span className="ops-program-list-label" aria-hidden="true">Địa điểm</span>{r.venue}</td>
          <td className="ops-program-list-value" role="cell">
            <span className="ops-program-list-label" aria-hidden="true">Đăng ký / Sức chứa</span>
            <ProgramCapacity registered={Number(r.registration_count)} capacity={Number(r.capacity)} />
          </td>
          <td className="ops-program-list-value" role="cell">
            <span className="ops-program-list-label" aria-hidden="true">Trạng thái</span>
            <span className="admin-status" data-program-state={state}>{label}</span>
          </td>
          <td className="ops-program-list-action" role="cell">
            <Link className="admin-icon-button admin-details-trigger" href={programManagementPath("events", id)} prefetch={false}
              aria-label={`Xem chi tiết ngày hội ${s(r.label)}`} title="Xem chi tiết">
              <Eye size={19} aria-hidden="true" />
            </Link>
          </td>
        </tr>;
      })}</PaginatedTable>}
    </Block>
    {history.length>0 && <Block title="Lịch sử phiên bản ngày hội">
      <Table heads={["Điểm","Phiên bản","Ngày tổ chức","Địa chỉ","Sức chứa","Công bố"]} count={history.length}>
        {history.map(r=><tr key={`${r.site_id}-${r.version}`}><td>{r.label}</td><td>{r.version}</td><td>{r.day}</td><td>{r.venue}</td><td>{r.capacity}</td>
          <td>{r.published_at===null ? "Chưa công bố" : r.published_at===0 ? "Đã công bố trước đây" : dateTime.format(Number(r.published_at))}</td></tr>)}
      </Table>
    </Block>}
  </>;
}

function EventSlots({ site, capacity }: { site: string; capacity: number }) {
  const slots = rows("SELECT id,team,starts,ends,capacity FROM ops_slots WHERE site_id=? ORDER BY rowid DESC", site);

  return <Block title="Khung giờ theo cụm" icon={Ticket} create={{ label: "Thêm khung giờ", form:
    <div className="ops-slot-editor"><OperationForm module="sites" operation="slot" label="Lưu khung giờ">
        <input type="hidden" name="site" value={site} />
        <div className="ops-grid">
          <Select name="team" label="Cụm" items={fixed([["A","A"],["B","B"],["C","C"]])} />
          <Input name="starts" label="Bắt đầu" type="time" />
          <Input name="ends" label="Kết thúc" type="time" />
          <Input name="capacity" label="Sức chứa" type="number" min={1} max={capacity} />
        </div>
      </OperationForm>
    </div> }}>
    <Table heads={["Cụm","Khung giờ","Sức chứa"]} count={slots.length}>
      {slots.map(r=><tr key={r.id}><td>{r.team}</td><td>{r.starts}–{r.ends}</td><td>{r.capacity}</td></tr>)}
    </Table>
  </Block>;
}

function SchoolZones({ v, schools, zoneTab, zoneId }: { v: Viewer; schools: DataRow[]; zoneTab?: string; zoneId?: string }) {
  const zones = rows("SELECT id,label FROM ops_zones WHERE kind='school' ORDER BY label");
  const membership = new Map(rows("SELECT school_id,zone_id FROM ops_zone_schools").map(r=>[r.school_id,r.zone_id]));
  const managers = zoneManagers(v);
  const assignments = rows(`SELECT s.scope,s.username,s.label FROM ops_staff s JOIN ops_zones z ON z.id=s.scope
    WHERE z.kind='school' AND s.active=1 AND s.role IN ('super','administrator') ORDER BY s.username`);
  const editor = (zone?: DataRow) => {
    const choices = schools.filter(h=>!membership.has(h.id) || membership.get(h.id)===zone?.id);
    return <OperationForm module="schools" operation="zone" record={zone ? s(zone.id) : undefined}
      label={zone ? "Lưu thay đổi" : "Tạo vùng"} showCancel={false} submitDisabled={!choices.length}>
      <Input name="label" label="Tên vùng" value={s(zone?.label)} />
      <strong>Trường và đơn vị trong vùng</strong>
      <small>Mỗi đơn vị chỉ thuộc một vùng.</small>
      <div className="zone-choices">
        {choices.map(h=><label key={h.id}><input type="checkbox" name="schools" value={s(h.id)}
          defaultChecked={!!zone && membership.get(h.id)===zone.id}/>{h.label}</label>)}
        {!choices.length && <p>Chưa có trường hoặc đơn vị ngoài vùng.</p>}
      </div>
    </OperationForm>;
  };
  const listHref = adminPath + "?m=schools&view=vung";
  const selectedId = zones.some(z=>z.id===zoneId) ? zoneId : undefined;
  if (zoneTab) return <Block title="Thiết lập vùng" icon={MapPinned} id="vung-quan-ly"
    action={<AdminBackLink href={listHref} destination="danh sách vùng" />}>
    <ZoneTools key={zoneTab + (selectedId ?? "")} assigning={zoneTab === "phan-cong"} create={editor()}
      assign={zones.length ? (
        <OperationForm module="schools" operation="zone-assign" label="Gán vùng" successHref={listHref} showCancel={false}
          confirmation={{message:"Tài khoản chuyển vùng sẽ đăng xuất, mất quyền chương trình cũ và các việc cũ sẽ được lưu trữ. Tiếp tục?",actionLabel:"Xác nhận gán vùng"}}>
          <Select name="zone" label="Vùng quản lý" items={options(zones)} value={selectedId} />
          {managers.length ? <WorkPeople key={managers.map(m=>m.scope).join(",")} name="accounts" label="Tài khoản phụ trách"
            description="Tìm theo tên, tài khoản hoặc đơn vị để chọn người phụ trách."
            people={managers.map(m=>({
              id:s(m.id), name:s(m.label),
              detail:[m.username,roles[m.role as keyof typeof roles],zones.find(z=>z.id===m.scope)?.label ?? schools.find(h=>h.id===m.scope)?.label ?? "Chưa gán vùng"].join(" · ")
            }))} /> : <p>Chưa có tài khoản nhân sự phù hợp đang hoạt động.</p>}
        </OperationForm>
      ) : <p className="supporting">Tạo vùng trước khi gán tài khoản.</p>} />
  </Block>;

  return <>
    <div className="zone-stats">
      <div><MapPinned aria-hidden/><strong>{zones.length}</strong>Vùng quản lý</div>
      <div><School aria-hidden/><strong>{schools.filter(h=>!membership.has(h.id)).length}</strong>Đơn vị chưa gán</div>
      <div><UsersRound aria-hidden/><strong>{assignments.length}</strong>Tài khoản phụ trách</div>
    </div>
    <Block title="Danh sách vùng" icon={MapPinned} id="vung-quan-ly" action={
      <div className="zone-tools">
        <Link className="admin-primary" href={listHref+"&them=vung"}><MapPinPlus size={17} aria-hidden/>Tạo vùng quản lý</Link>
        {!!zones.length && <Link className="zone-secondary" href={listHref+"&them=phan-cong"}><UserRoundPlus size={17} aria-hidden/>Gán tài khoản vào vùng</Link>}
      </div>}>
      <Table heads={["Tên vùng","Đơn vị","Tài khoản","Thao tác"]} count={zones.length} tableClassName="school-directory-table zone-directory">
        {zones.map(zone=>{
          const units = schools.filter(h=>membership.get(h.id)===zone.id);
          const assigned = assignments.filter(m=>m.scope===zone.id);
          return <tr key={zone.id} role="row">
            <td role="cell" className="school-directory-name"><strong>{zone.label}</strong>{assigned.length>0 && <div className="supporting">{assigned.map(m=>m.username).join(", ")}</div>}</td>
            <td role="cell"><span className="school-directory-mobile-label">Đơn vị</span>{units.length}</td>
            <td role="cell"><span className="school-directory-mobile-label">Tài khoản</span>{assigned.length}</td>
            <td role="cell" className="school-directory-actions">
              <div className="admin-row-actions">
                <RowDetailsDialog title={s(zone.label)} label={"Xem vùng "+zone.label}>
                  <p><b>Đơn vị</b> · {units.map(h=>h.label).join(", ") || "Chưa có đơn vị"}</p>
                  <p><b>Phụ trách</b> · {assigned.map(m=>m.label+" ("+m.username+")").join(", ") || "Chưa phân công"}</p>
                </RowDetailsDialog>
                <RowDetailsDialog title={"Sửa vùng "+zone.label} label={"Sửa vùng "+zone.label} icon={<Pencil size={16} aria-hidden/>}>
                  {editor(zone)}
                </RowDetailsDialog>
                <Link className="admin-icon-button admin-details-trigger" aria-label={"Gán tài khoản vào "+zone.label} title="Gán tài khoản"
                  href={listHref+"&them=phan-cong&zone="+encodeURIComponent(s(zone.id))}><UserRoundPlus size={16} aria-hidden/></Link>
                <OperationForm module="schools" operation="zone-delete" record={s(zone.id)} iconOnly
                  buttonIcon={<Trash2 size={16} aria-hidden/>} label={"Xóa vùng "+zone.label} buttonTone="danger"
                  confirmation={{actionLabel:"Xóa vùng",message:`Xóa vùng “${zone.label}” và gỡ liên kết với các tài khoản, trường và đơn vị? Dữ liệu của các trường vẫn được giữ.`}} />
              </div>
            </td>
          </tr>;
        })}
      </Table>
    </Block>
  </>;
}

function Schools({ v, addingUnit }: { v: Viewer; addingUnit?: boolean }) {
  const scope=siteScope(v); const school=directoryUnitScope(v);
  const canManageUnits = ops(v);
  const pupils=v.role==="school" && v.scope ? rosterFor(v) : [];
  const events=zoneEventAccess(v);
  const access=groupAccess(v);
  const sites=v.role==="school" ? publishedSites().filter(row=>!row.ended_at && events?.has(String(row.id))!==false) :
    rows(`SELECT s.id,s.label FROM ops_sites s LEFT JOIN ops_program_endings p ON p.site_id=s.id
      WHERE p.ended_at IS NULL AND ${visibleResource(v,"events","s.id")} AND ${scopeFilter("s.id")} ORDER BY s.day,s.label`,scope);
  const schools = schoolsFor(v);
  const managersByUnit = new Map<string,string[]>();
  if (isAdministrator(v)) for (const person of rows(`SELECT u.school_id,a.username FROM ops_staff_units u
    JOIN ops_staff a ON a.id=u.staff WHERE a.active=1 ORDER BY a.username`)) {
    const unit=s(person.school_id);
    managersByUnit.set(unit,[...(managersByUnit.get(unit) ?? []),s(person.username)]);
  }
  const shared=v.role==="super" && v.scope
    ? {sql:"(g.school_id=? OR g.school_id IN (SELECT school_id FROM ops_zone_schools WHERE zone_id=?))",values:[v.scope,v.scope]}
    : {sql:"1=0",values:[]};
  const normal=`(${scopeFilter("s.id")} AND ${access.sql})`;
  const groups=rows(`SELECT CASE WHEN ${normal} THEN 1 ELSE 0 END AS can_enrol, CASE WHEN ? IN ('super','administrator') OR ?=(SELECT actor FROM ops_audit WHERE target=g.id AND action='schools.group' ORDER BY id LIMIT 1) THEN 1 ELSE 0 END AS editable,g.id,g.school_id,g.status,g.expected,h.label AS school,s.label AS site,d.contact_name,d.contact_email,d.contact_phone,d.closed_at,p.ended_at,
    COALESCE(r.issued, 0) AS issued
    FROM ops_groups g JOIN ops_sites s ON s.id=g.site_id JOIN ops_schools h ON h.id=g.school_id
    LEFT JOIN ops_group_details d ON d.group_id=g.id
    LEFT JOIN (SELECT group_id,COUNT(*) AS issued FROM ops_roster GROUP BY group_id) r ON r.group_id=g.id
    LEFT JOIN ops_program_endings p ON p.site_id=g.site_id
    WHERE (${normal} OR ${shared.sql}) AND ${scopeFilter("h.id", "school")} AND s.id NOT IN (SELECT site_id FROM ops_removed_sites)
    ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log WHERE log.target=g.id AND log.action LIKE 'schools.%'),g.rowid) DESC,g.rowid DESC`,scope,...access.values,v.role,v.id,scope,...access.values,...shared.values,school);
  const approved=groups.filter(r=>r.status==="approved" && r.closed_at===null && !r.ended_at).map(r=>({value:s(r.id),disabled:!r.can_enrol,label:`${r.school} · ${r.site}${r.can_enrol ? "" : " · Chỉ xem"}`}));
  const delegationColumns = ["Trường hoặc đơn vị", "Điểm tổ chức", "Đã cấp", "Trạng thái", "Chi tiết"];
  const schoolTotals = new Map<string, { groups: number; issued: number }>();
  for (const group of groups) {
    const id = s(group.school_id);
    const totals = schoolTotals.get(id) ?? { groups: 0, issued: 0 };
    totals.groups++;
    totals.issued += Number(group.issued);
    schoolTotals.set(id,totals);
  }
  return <>
    {addingUnit && can(v,"schools") && <Block title="Thêm trường hoặc đơn vị" id="them-don-vi">
      <OperationForm module="schools" operation="school" label="Lưu đơn vị" buttonIcon={<Save size={16} aria-hidden/>}
        cancelHref={`${adminPath}?m=schools`} successHref={`${adminPath}?m=schools`}>
        <Input name="label" label="Tên trường hoặc đơn vị" />
      </OperationForm>
    </Block>}
    <Block id="unit-directory" title="Danh sách trường và đơn vị" action={<div className="zone-actions"><span className="supporting school-directory-count">{schools.length} mục</span>
        {isSuperAdmin(v) && <Link className="admin-primary unit-icon" title="Vùng quản lý" aria-label="Vùng quản lý" href={adminPath+"?m=schools&view=vung"}><MapPinned size={18} aria-hidden/></Link>}</div>}>
      <Table tableClassName="school-directory-table" heads={["Trường hoặc đơn vị", ...(isAdministrator(v) ? ["Tài khoản phụ trách"] : []), "Số đoàn", "Suất đã cấp", ...(canManageUnits ? ["Thao tác"] : [])]} count={schools.length}>
        {schools.map(row => <tr key={row.id} role="row"><td role="cell" className="school-directory-name">{row.label}</td>
          {isAdministrator(v) && <td role="cell" className="school-directory-creator"><span className="school-directory-mobile-label">Tài khoản phụ trách</span>{managersByUnit.get(s(row.id))?.join(", ") || "Chưa gán"}
            {isSuperAdmin(v) && row.deletion_status && <span className="school-directory-delete-note"><LockKeyhole size={13} aria-hidden/>
              {row.deletion_status==="delegation" ? "Còn đoàn đã đăng ký" : "Đơn vị đang được sử dụng"}
            </span>}
          </td>}
          <td role="cell"><span className="school-directory-mobile-label">Số đoàn</span>{row.group_count ?? schoolTotals.get(s(row.id))?.groups ?? 0}</td>
          <td role="cell"><span className="school-directory-mobile-label">Suất đã cấp</span>{row.issued_count ?? schoolTotals.get(s(row.id))?.issued ?? 0}</td>
          {canManageUnits && <td role="cell" className="school-directory-actions">
            <div className="admin-row-actions">
              {Boolean(row.editable) && <Link href={`${adminPath}/don-vi/${encodeURIComponent(s(row.id))}`} className="festival-button outlined admin-icon-action" title="Sửa" aria-label={`Sửa ${row.label}`}><Pencil size={16} aria-hidden/></Link>}
              {isSuperAdmin(v) && <OperationForm submitDisabled={Boolean(row.deletion_status)} module="schools" operation="school-delete" iconOnly record={s(row.id)} label="Xóa"
                buttonTone="danger" buttonIcon={<Trash2 size={17} aria-hidden="true" />}
                confirmation={{ message: `Xóa “${row.label}” khỏi danh sách trường và đơn vị?`, actionLabel: "Xác nhận xóa" }} />}
            </div>
            {!row.editable && <span>Chỉ xem</span>}
          </td>}
        </tr>)}
      </Table>
    </Block>
    {sites.length>0 && schools.length>0 && <Block title="Đăng ký đoàn" id="dang-ky-doan">
      <div className="ops-delegation-form">
        <p className="supporting">Mỗi đơn vị đăng ký một đoàn tại mỗi điểm.</p>
        <OperationForm module="schools" operation="group" label="Gửi yêu cầu" editorial>
          <div className="ops-delegation-groups">
            <fieldset className="ops-delegation-group">
              <legend>Thông tin đoàn</legend>
              <div className="ops-delegation-fields">
                <Input label="Số học sinh dự kiến" name="expected" type="number" min={1} max={100000} />
                <Select name="school" label="Trường hoặc đơn vị" items={options(schools)} emptyLabel="Chọn trường hoặc đơn vị" />
                <Select name="site" label="Điểm tổ chức" items={options(sites)} emptyLabel="Chọn điểm tổ chức" />
              </div>
            </fieldset>
            <fieldset className="ops-delegation-group" aria-describedby="delegation-contact-hint">
              <legend>Người đại diện</legend>
              <div className="ops-delegation-fields">
                <Input name="contact" label="Họ và tên" maxLength={100} personalName />
                <div className="ops-grid ops-grid-two">
                  <Input name="email" label="Email" type="email" maxLength={254} required={false} />
                  <Input name="phone" label="Số điện thoại" type="tel" maxLength={24} required={false} />
                </div>
                <p className="ops-delegation-hint" id="delegation-contact-hint">Cần ít nhất một kênh liên hệ của người đại diện.</p>
              </div>
            </fieldset>
          </div>
        </OperationForm>
      </div>
    </Block>}
    <Block title="Đoàn theo điểm tổ chức"><Table heads={delegationColumns} count={groups.length} tableClassName="ops-response-table ops-delegation-table">
      {groups.map(r => {
        const canApprove = canManageUnits && !!r.can_enrol && !!r.editable && r.status === "pending";
        const canClose = canManageUnits && !!r.can_enrol && !!r.editable && r.status === "approved" && !r.closed_at;
        const canDelete = canManageUnits && !!r.can_enrol && !!r.editable && Number(r.issued) === 0;
        const status = r.closed_at ? "Đã đóng" : r.status === "approved" ? "Đã xác nhận" : "Chờ duyệt";
        const cells = [r.school, r.site, r.issued, status];
        return <tr key={r.id} role="row">{cells.map((cell, i) => <td key={delegationColumns[i]} role="cell">
          <span className="ops-response-cell-label" aria-hidden="true">{delegationColumns[i]}</span>
          {cell}
        </td>)}<td className="admin-details-cell" role="cell">
          <RowDetailsDialog key={status} title="Chi tiết đoàn" label={`Xem chi tiết đoàn ${r.school} tại ${r.site}`}>
            <dl className="admin-details-meta">
              <div><dt>Trường hoặc đơn vị</dt><dd>{r.school}</dd></div>
              <div><dt>Điểm tổ chức</dt><dd>{r.site}</dd></div>
              {!!r.can_enrol && Number(r.issued)>0 && <div><dt>Mã tham gia</dt><dd><a href={adminPath+"/doan-qr?group="+encodeURIComponent(s(r.id))}>Tải danh sách và mã QR (ZIP)</a></dd></div>}
              <div><dt>Số học sinh dự kiến</dt><dd>{r.expected}</dd></div>
              <div><dt>Đã cấp</dt><dd>{r.issued}</dd></div>
              <div><dt>Trạng thái</dt><dd>{status}</dd></div>
              <div><dt>Người đại diện</dt><dd>{r.contact_name || "—"}</dd></div>
              <div><dt>Email</dt><dd>{r.contact_email || "—"}</dd></div>
              <div><dt>Số điện thoại</dt><dd>{r.contact_phone || "—"}</dd></div>
            </dl>
            {(canApprove || canClose || canDelete) && <div className="admin-row-actions">
              {canApprove && <OperationForm module="schools" operation="approve" record={s(r.id)} label="Duyệt đoàn"
                buttonIcon={<Check size={14} aria-hidden="true" />} />}
              {canClose && <OperationForm module="schools" operation="close" record={s(r.id)} label="Đóng cấp suất"
                buttonTone="danger" buttonIcon={<LockKeyhole size={14} aria-hidden="true" />}
                confirmation={{ message: `Dừng cấp thêm suất cho đoàn “${r.school}” tại “${r.site}”. Các suất đã cấp vẫn có hiệu lực.`,
                  actionLabel: "Xác nhận đóng" }} />}
              {canDelete && <OperationForm module="schools" operation="delete" record={s(r.id)}
                label="Xóa đoàn" buttonTone="danger" buttonIcon={<Trash2 size={14} aria-hidden="true" />}
                confirmation={{ message: `Xóa đăng ký đoàn “${r.school}” tại “${r.site}”? Trường vẫn có thể đăng ký lại.`, actionLabel: "Xác nhận xóa" }} />}
            </div>}
          </RowDetailsDialog>
        </td></tr>;
      })}
    </Table></Block>
    {v.role==="school" && v.scope && <Block title="Theo dõi học sinh">
      <Table heads={["Mã tham gia","Điểm tổ chức","Điểm danh","Năng lực số","Nghề nghiệp","Kết quả đã phát hành"]} count={pupils.length}>
        {pupils.map(r=><tr key={s(r.id)}><td>{r.code}</td><td>{r.site}</td><td>{r.checked_at?"Đã đến":"Chưa đến"}</td>
          <td>{status(r.digital)}</td><td>{status(r.career)}</td><td>{r.released?<>{r.digital_score!=null && <strong>{r.digital_score}/100 · </strong>}{r.summary}</>:"Đang xử lý"}</td></tr>)}
      </Table>
      {canExportSupport(v) && <a className="festival-button outlined admin-button-refined" href={adminPath+"/bao-cao/csv?loai=ho-tro"}><Download size={16}/> Tải danh sách cần hỗ trợ (CSV)</a>}
    </Block>}
    <Block id="cap-suat-hoc-sinh" title="Cấp suất tham gia cho học sinh" action={approved.length === 0 && <a className="festival-button outlined admin-button-refined"
      href={`${adminPath}/mau-excel/cap-suat`}><Download size={16} aria-hidden="true" /> Tải file mẫu Excel</a>}>
      <p className="supporting">Tối đa 1.500 suất mỗi lần. Chỉ lưu dòng hợp lệ.</p>
      {approved.length > 0 ? <EnrolmentImportForm>
        <Select name="group" label="Đoàn đã duyệt" items={approved} />
      </EnrolmentImportForm> : <p className="ops-empty">Cần có đoàn đã duyệt và đang mở cấp suất để nhập danh sách Excel.</p>}
    </Block>
  </>;
}

function ProgramScanPanel({ kind, id }: { kind: ProgramKind; id: string }) {
  return <Block title={kind === "events" ? "Điểm danh bằng mã hoặc QR" : "Điểm danh bằng QR đăng ký"} icon={QrCode}>
    <p className="supporting">{kind === "events"
      ? "Nhập mã tham gia hoặc quét mã QR trong hồ sơ của người tham gia. Với đầu đọc rời, chọn ô check-in hoặc check-out trước khi quét."
      : "Quét mã QR trong hồ sơ của người tham gia. Với đầu đọc rời, chọn ô check-in hoặc check-out trước khi quét."}</p>
    <ProgramAttendanceScanner kind={kind} id={id} />
  </Block>;
}

function EventAttendance({ v, site, published }: { v: Viewer; site: string; published: boolean }) {
  const data=v.role==="checkin"?[]:rosterFor(v,false,site);
  return <>
    {published && canManageProgramAttendance(v, "events", site) && <ProgramScanPanel kind="events" id={site} />}
    {v.role!=="checkin" && <Block title="Danh sách suất tham gia"><Table heads={["Mã tham gia","Trường","Điểm","Check-in","Bài số","Bài nghề"]} count={data.length}>
      {data.map(r=><tr key={r.id}><td><code>{r.code}</code></td><td>{r.school}</td><td>{r.site}</td><td>{r.checked_at?dateTime.format(Number(r.checked_at)):"Chưa có mặt"}</td><td>{status(r.digital)}</td><td>{status(r.career)}</td></tr>)}
    </Table></Block>}
  </>;
}

export function AssessmentCreationForm({ viewer }: { viewer: Viewer }) {
  const direct = hasAdminAccess(viewer);
  return <OperationForm module="tests" operation="bank" label="Lưu"
    buttonIcon={<Save size={16} aria-hidden />} editorial showCancel={false}>
    <ProgramEditor sections={[{title:"Thông tin bài đánh giá",icon:<FileText size={15} aria-hidden/>,ownHeading:true,content:<>
    <DefinitionEditor initial="digital" settings={{ opensAt: "", closesAt: "" }} info={<>
      <label className="ops-field">Tên bộ đề<input name="title" placeholder="Ví dụ: Đánh giá năng lực số năm 2026" maxLength={160} required /></label>
      <label className="ops-field">Mục đích đánh giá<textarea name="purpose" rows={2} placeholder="Nêu những kiến thức hoặc kỹ năng cần đánh giá" maxLength={1000} /></label>
      <label className="ops-field">Hướng dẫn làm bài<textarea name="instructions" rows={2} placeholder="Mô tả cách trả lời, cách nộp bài và những lưu ý cho người làm bài" maxLength={2000} /></label>
    </>} />
    <Block id="tao-bai-danh-gia" title="Nội dung đề tài liệu" icon={FileText}>
      <AssessmentQuestionTabs />
      {!direct && <p className="supporting">Sau khi lưu, bài đánh giá sẽ được gửi duyệt.</p>}
    </Block>
    </>}, ...(programUnits(viewer).length ? [{title:"Phân quyền",icon:<ClipboardCheck size={15} aria-hidden/>,content:<ProgramUnitField viewer={viewer}/>}] : [])]} />
  </OperationForm>;
}

function Tests({ v,filters }: { v: Viewer; filters:Record<string,string> }) {
  const manage = ops(v);
  const data = v.role === "school" ? [] : rosterFor(v).filter(r => r.checked_at);
  const versions=manage?rows(`SELECT id,track,title,version FROM ops_assessment_versions WHERE state='published' AND ${visibleResource(v,"versions","id")} ORDER BY title,version DESC`):[];
  const code=(filters.maHoSo??"").trim().slice(0,64).toUpperCase();
  const completed=data.filter(r=>r.digital==="done" && r.career==="done" && !r.released);
  const profiles=paginate(completed.filter(r=>s(r.code).toUpperCase().includes(code)),Number(filters.hoSo),20);
  const banks=manage?rows(`SELECT b.id,b.track,b.title,b.version,${assessmentBankStatus} AS status,b.author,b.questions,b.published_at,k.answers,
    CASE WHEN b.document IS NULL THEN 0 ELSE 1 END as has_document FROM ops_banks b LEFT JOIN ops_bank_answer_keys k ON k.bank_id=b.id WHERE ${visibleResource(v,"banks","b.id")}
    ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log WHERE log.target=b.id AND log.action LIKE 'tests.%'),b.rowid) DESC,b.rowid DESC`):[];
  return <>
    {manage && <Block title="Bài đánh giá" icon={FileText}
      action={<div className="admin-row-actions"><Link className="festival-button filled admin-button-compact" href={`${adminPath}/danh-gia-truc-tuyen`}>Ngân hàng bộ đề</Link>
        <Link className="festival-button outlined admin-button-compact" href={`${adminPath}/bai-danh-gia/tao`}>Tạo bộ đề tài liệu</Link>
        <Link className="festival-button outlined admin-button-compact" href="/danh-gia#bai-danh-gia">Xem trang công khai <ArrowUpRight size={16} aria-hidden="true" /></Link></div>}>
      <AssessmentTable className="assessment-bank-table" label="Bài đánh giá"
        columns={["STT", "Tên bài", "Loại bài", "Phiên bản", "Trạng thái", "Thao tác"]}
        empty="Chưa có bài đánh giá. Chọn “Tạo bộ đề tài liệu” để thêm bài đầu tiên.">
        {banks.map((r, index) => <tr key={r.id}><td>{index + 1}</td><td><strong>{r.title}</strong></td>
          <td>{trackLabel(r.track)}</td><td>{r.version}</td>
          <td><span className="admin-status" data-program-state={r.published_at ? "active" : r.status === "approved" ? "approved" : "review"}>
            {r.published_at ? "Đang công bố" : r.status === "approved" ? "Đã duyệt" : "Chờ duyệt"}
          </span></td>
          <td><div className="assessment-actions">
            {isAdministrator(v) && <Link href={workPath("tests",s(r.id))} title="Công việc" aria-label={"Công việc · " + r.title}>
              <ClipboardCheck size={18} aria-hidden />
            </Link>}
            {Boolean(r.published_at) && <RegistrationQrDialog title={s(r.title)} label="Hiện QR bài đánh giá"
              loadProgramImages={showProgramQr.bind(null, "assessments", s(r.id))} />}
            {r.status === "approved" && <Link title="Thiết lập tự chấm" aria-label="Thiết lập tự chấm"
              href={`${adminPath}/danh-gia-truc-tuyen/ngan-hang/${r.id}`}><ClipboardCheck size={18} aria-hidden /></Link>}
            {Number(r.has_document) === 1 && <a title="Tải PDF" aria-label="Tải PDF" href={`${adminPath}/bai-danh-gia/${r.id}/tai-ve`}>
              <Download size={18} aria-hidden />
            </a>}
            {isAdministrator(v) && r.status === "review" && r.author !== v.id &&
              <OperationForm iconOnly module="tests" operation="approve" record={s(r.id)} label="Duyệt bài" buttonIcon={<Check size={18} aria-hidden />} />}
            {r.status === "approved" && (isAdministrator(v) || r.author===v.id) && !r.published_at &&
              <OperationForm iconOnly module="tests" operation="bank-publish" record={s(r.id)} label="Công bố" buttonIcon={<Upload size={18} aria-hidden />}
                confirmation={{ actionLabel: "Công bố bài", message: `Công bố “${r.title}” trên trang Đánh giá năng lực?` }} />}
            {Boolean(r.published_at) && <>
              <Link title="Xem bài" aria-label="Xem bài" href={`/danh-gia/bai/${r.id}`}><Eye size={18} aria-hidden /></Link>
              {(isAdministrator(v) || r.author===v.id) && <OperationForm iconOnly module="tests" operation="bank-unpublish" record={s(r.id)} label="Gỡ khỏi website"
                buttonIcon={<Archive size={18} aria-hidden />}
                confirmation={{ actionLabel: "Gỡ bài", message: `Gỡ “${r.title}” khỏi trang Đánh giá năng lực?` }} />}
            </>}
            {r.questions && <RowDetailsDialog label="Đọc câu hỏi" title={s(r.title)} icon={<FileText size={18} aria-hidden />}>
              <AssessmentQuestionList questions={s(r.questions)} answers={r.answers ? JSON.parse(s(r.answers)) as string[] : undefined} />
            </RowDetailsDialog>}
            {hasAdminAccess(v) && (isAdministrator(v) || r.author===v.id) && <OperationForm iconOnly module="tests" operation="bank-delete" record={s(r.id)}
              label="Xóa bài đánh giá" buttonTone="danger" buttonIcon={<Trash2 size={18} aria-hidden />}
              confirmation={{ actionLabel: "Xóa bài", message: `Xóa vĩnh viễn “${r.title}” cùng tệp đề và đáp án? Bài sẽ bị gỡ khỏi website nếu đang công bố. Thao tác này không thể hoàn tác.` }} />}
          </div></td></tr>)}
      </AssessmentTable>
    </Block>}
    {manage && <Block title="Đồng bộ bài đánh giá theo ngày hội">
      <p className="supporting">Chỉ nhận bài có câu trả lời sau điểm danh, khớp một suất. Bỏ qua bài đã ghi nhận hoặc chờ nhập phiếu giấy.</p>
      <OperationForm module="tests" operation="link-event" label="Lưu phân công" showCancel={false}>
        <Select name="site" label="Điểm tổ chức" items={options(publishedSites().filter(site=>ownsResource(v,"events",String(site.id))))}/>
        {["digital","career"].map(track=><Select key={track} name={track} label={trackLabel(track)}
          items={versions.filter(r=>r.track===track).map(r=>({value:s(r.id),label:r.title+" · Phiên bản "+r.version}))}/>)}
      </OperationForm>
      {rows(`SELECT s.label,v.title,v.version FROM ops_event_tests e JOIN ops_sites s ON s.id=e.site_id JOIN ops_assessment_versions v ON v.id=e.version_id WHERE ${visibleResource(v,"versions","v.id")} AND ${visibleResource(v,"events","s.id")} ORDER BY s.day`).map((r,i)=><p key={i}>{r.label} · {r.title} · Phiên bản {r.version}</p>)}
    </Block>}
    {(manage || v.role==="mentor") && completed.length>0 && <Block title="Hồ sơ năng lực chờ phát hành">
      <form method="get" action="/quyen-quan-tri-admin#ho-so">
        <input type="hidden" name="m" value="tests"/>
        <label id="ho-so">Tìm theo mã học sinh<input name="maHoSo" maxLength={64} defaultValue={code}/></label>
        <button className="festival-button outlined">Tìm hồ sơ</button>
      </form>
      {!profiles.total && <p>Không tìm thấy hồ sơ phù hợp.</p>}
      {profiles.pages>1 && <nav className="admin-pagination" aria-label="Phân trang hồ sơ năng lực">
        {profiles.page>1 && <Link prefetch={false} href={"?m=tests&maHoSo="+encodeURIComponent(code)+"&hoSo="+(profiles.page-1)+"#ho-so"}>Trang trước</Link>}
        <span>Trang {profiles.page} / {profiles.pages}</span>
        {profiles.page<profiles.pages && <Link prefetch={false} href={"?m=tests&maHoSo="+encodeURIComponent(code)+"&hoSo="+(profiles.page+1)+"#ho-so"}>Trang sau</Link>}
      </nav>}
      {profiles.items.map(r=><details key={s(r.id)}><summary>{r.code} · {r.site} · {r.profile?"Đã có bản nháp":"Chưa có nhận xét"}</summary>
        <p>Năng lực số: {r.digital_score ?? "Chưa có điểm"}. Đã hoàn thành bài đánh giá nghề nghiệp.</p>
        <OperationForm module="tests" operation="profile" label="Lưu bản nháp" showCancel={false}>
          <input type="hidden" name="member" value={s(r.id)}/>
          <label>Nhận xét và gợi ý nhóm ngành<textarea required name="summary" maxLength={4000} defaultValue={s(r.summary??"")}/></label>
        </OperationForm>
        {isAdministrator(v) && !!r.profile && r.author!==v.id && <OperationForm module="tests" operation="release" record={s(r.id)} label="Duyệt và phát hành" confirmation={{message:"Phát hành hồ sơ cho học sinh?",actionLabel:"Phát hành"}}/>}
      </details>)}
    </Block>}
    {permitted(v,"progress") && <Block title="Ghi nhận bài đánh giá">
      <AssessmentProgress members={data.map(r => ({
        id: s(r.id), code: s(r.code), site: s(r.site), digital: s(r.digital), career: s(r.career),
      }))} />
    </Block>}
  </>;
}

function trackRows(v: Viewer, id?: string) {
  const shared=departmentPrograms(v,"contests","t.id");
  if (!ops(v)) return [];
  return rows(`SELECT t.*,a.author,a.deadline,a.approved_at,e.details,e.published_at,p.ended_at,
      (SELECT COUNT(*) FROM ops_program_registrations WHERE track_id=t.id) AS registration_count
    FROM ops_tracks t LEFT JOIN ops_track_approvals a ON a.track_id=t.id
    LEFT JOIN ops_track_editorial e ON e.track_id=t.id
    LEFT JOIN ops_program_endings p ON p.track_id=t.id
    WHERE (${visibleResource(v,"contests","t.id")} OR ${shared.sql}) AND t.id NOT IN (SELECT track_id FROM ops_removed_tracks) AND (? IS NULL OR t.id=?)
    ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log WHERE log.target=t.id AND log.action LIKE 'contests.track%'),
      e.published_at,a.approved_at,t.rowid) DESC,t.rowid DESC`, ...shared.values,id ?? null, id ?? null);
}

function contestStatus(r: DataRow) {
  const info = editorialData(r.details);
  const draft = !r.approved_at && info.reviewState === "draft";
  const ended = Boolean(r.ended_at);
  const scheduled = Number(r.published_at) > Date.now();
  const published = r.published_at != null && !scheduled;
  return { info, draft, ended,
    published, scheduled,
    state: ended ? "ended" : scheduled ? "review" : published ? "active" : r.approved_at ? "approved" : draft ? "draft" : "review",
    label: ended ? "Đã kết thúc" : scheduled ? `Hẹn công bố ${dateTime.format(Number(r.published_at))}`
      : published ? "Đã công bố" : r.approved_at ? "Đã duyệt · Chờ công bố" : draft ? "Nháp" : r.author ? "Chờ duyệt" : "Chưa gửi duyệt",
    deadline: r.deadline ? `Hạn nộp ${dateTime.format(Number(r.deadline))}` : "Chưa có hạn nộp",
  };
}

function ProgramSummary({kind,id,summary}:{kind:"events"|"contests";id:string;summary?:string}) {
  const unit=rows(`SELECT h.label FROM ops_program_units u JOIN ops_schools h ON h.id=u.school_id
    WHERE u.kind=? AND u.program=?`,kind,id)[0];
  return <div className="program-summary">
    <h2 className="ops-program-title">{kind==="events" ? "Thông tin ngày hội" : "Thông tin cuộc thi"}</h2>
    {unit && <p>Đơn vị được gán <strong>{unit.label}</strong></p>}
    {summary && <p>{summary}</p>}
  </div>;
}

function ContestManagement({ v, r }: { v: Viewer; r: DataRow }) {
  const mayPublishDirectly = isAdministrator(v);
  const { info, draft, ended, published, scheduled, state, label, deadline } = contestStatus(r);
  const id = s(r.id);
  const stillOpen = Number(r.deadline) > Date.now();
  const missing = missingProgramFields(info, true);
  if (!r.rules) missing.push("thể lệ");
  return <>
    <section className="ops-program-card">
      <div className="ops-program-head">
        <ProgramSummary kind="contests" id={id} summary={info.summary}/>
        <div className="ops-program-head-actions">
          {ops(v) && published && !ended &&
            <RegistrationQrDialog title={s(r.title)} label="Hiện QR chương trình" loadProgramImages={showProgramQr.bind(null, "contests", id)} />}
        </div>
      </div>
      <ProgramFacts facts={[
        ["Hạn nộp", deadline.replace(/^Hạn nộp /, "")], ["Suất chung kết", r.quota],
        ["Đã đăng ký", <ProgramCapacity registered={Number(r.registration_count)} />],
        ["Trạng thái", <span key="state" className="admin-status" data-program-state={state}>{label}</span>],
      ]} />
      {!ended && !r.approved_at && missing.length > 0 && <ProgramReadiness missing={missing} />}
      {r.approved_at ? <details className="contest-rules">
        <summary><ClipboardCheck size={17} aria-hidden/>Thể lệ đã duyệt</summary>
        <p>{r.rules}</p>
      </details> :
        !ended && !published && <ProgramEditDisclosure label="Chỉnh sửa nội dung và thể lệ">
          <OperationForm editorial module="contests" operation="track-edit" record={id} label="Lưu bản nháp"><ProgramFields viewer={v} contest row={r} /></OperationForm>
        </ProgramEditDisclosure>}
      <div className="admin-row-actions contest-controls">
        {published && <p className="supporting">Đã công bố nên không thể chỉnh sửa.</p>}
        {!published && <Link className="festival-button outlined program-icon" title="Xem trước hạng mục" aria-label="Xem trước hạng mục" prefetch={false} href={`${adminPath}/xem-truoc/cuoc-thi/${id}`}><Eye size={16} aria-hidden="true" /></Link>}
        {!mayPublishDirectly && !ended && draft && !missing.length && stillOpen &&
          <OperationForm module="contests" operation="track-submit" record={id} label="Gửi duyệt" buttonIcon={<Send size={14} aria-hidden="true" />} />}
        {!ended && !draft && !missing.length && !r.approved_at && r.author && r.author!==v.id && stillOpen &&
          <OperationForm module="contests" operation="track-approve" record={id} label="Duyệt thể lệ" buttonIcon={<Check size={14} aria-hidden="true" />} />}
        {!ended && !published && !scheduled && (r.approved_at || (mayPublishDirectly && !missing.length && stillOpen)) &&
          <><ProgramAction kind="contests" id={id} title={s(r.title)} action="publish" />
            {stillOpen && <ProgramPublicationSchedule kind="contests" id={id} scheduled={false} />}</>}
        {ops(v) && !ended && scheduled && <ProgramPublicationSchedule kind="contests" id={id} scheduled />}
        {published && <Link className="festival-button outlined" href={`/cuoc-thi/${id}`}><ArrowUpRight size={16} aria-hidden="true" />Xem trang công khai</Link>}
        {!ended && published && <ProgramAction kind="contests" id={id} title={s(r.title)} action="end" />}
        {mayPublishDirectly && <OperationForm module="contests" operation="delete" record={id}
          label="Xóa hạng mục" buttonTone="danger" buttonIcon={<Trash2 size={14} aria-hidden="true" />} confirmation={{
            actionLabel: "Xóa hạng mục",
            message: `Xóa “${s(r.title)}” khỏi danh sách và website? TechFest sẽ đóng đăng ký, đồng thời giữ đăng ký, bài thi và kết quả để đối soát.`,
          }} />}
      </div>
    </section>
    {published && canManageProgramAttendance(v, "contests", id) && <ProgramScanPanel kind="contests" id={id} />}
  </>;
}

export function managedProgram(v: Viewer, kind: ProgramKind, id: string) {
  if (!canViewAdminModule(v, kind)) return;
  if (kind === "events") {
    const [event] = eventRows(v, id);
    const editable = event && ownsResource(v,"events",id);
    if (event) return { title: s(event.label), content: <>
      {!editable && <Block title="Thông tin ngày hội">
        <p>{event.venue} · {s(event.day).split("-").reverse().join("/")}</p>
        <Link className="festival-button outlined" href={adminPath+"/xem-truoc/ngay-hoi/"+id}><Eye size={16} aria-hidden /> Xem ngày hội</Link>
      </Block>}
      {editable && can(v,"events") && <EventManagement v={v} r={event} />}
      {editable && can(v,"sites") && <EventSlots site={id} capacity={Number(event.capacity)} />}
      {!protectedResource(v,"events",id) && can(v,"attendance") && <EventAttendance v={v} site={id} published={Number(event.has_live) === 1} />}
    </> };
  } else {
    const [track] = trackRows(v, id);
    if (track) return { title: s(track.title), content: ownsResource(v,"contests",id) ? <ContestManagement v={v} r={track} /> : <Block title="Thể lệ">
      <p className="ops-wrap">{track.rules}</p>
      <Link className="festival-button outlined" href={adminPath+"/xem-truoc/cuoc-thi/"+id}><Eye size={16} aria-hidden /> Xem cuộc thi</Link>
    </Block> };
  }
}

function Contests({v}:{v:Viewer}) {
  const all=ops(v);
  const now=Date.now();
  const tracks=trackRows(v);
  const openTracks=tracks.filter(r=>!r.ended_at && r.approved_at!==null && Number(r.deadline)>now);
  const entries=all?rows(`SELECT e.*,(SELECT author FROM ops_contest_submissions WHERE entry_id=e.id AND version=1) AS creator,t.title,t.quota,q.deadline,q.approved_at,p.ended_at,
    RANK() OVER(PARTITION BY e.track_id ORDER BY e.result DESC NULLS LAST) AS score_rank,
    SUM(e.finalist) OVER(PARTITION BY e.track_id) AS finalist_count,(SELECT COUNT(*) FROM ops_assignments a WHERE a.entry_id=e.id) AS assigned,
    (SELECT COUNT(*) FROM ops_marks m WHERE m.entry_id=e.id) AS scored FROM ops_entries e JOIN ops_tracks t ON t.id=e.track_id
    LEFT JOIN ops_track_approvals q ON q.track_id=e.track_id
    LEFT JOIN ops_program_endings p ON p.track_id=e.track_id
    WHERE ${visibleResource(v,"contests","e.track_id")} AND ${visibleResource(v,"entries","e.id")} AND NOT EXISTS(SELECT 1 FROM ops_removed_tracks x WHERE x.track_id=e.track_id)
      ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log WHERE log.target=e.id AND log.action LIKE 'contests.%'),
        (SELECT MAX(recorded) FROM ops_contest_submissions x WHERE x.entry_id=e.id),e.rowid) DESC,e.rowid DESC`):
    rows(`SELECT e.id,e.alias,e.submission,e.status,t.title,t.rules,m.score,j.score AS draft_score,j.feedback FROM ops_assignments a
      JOIN ops_entries e ON e.id=a.entry_id JOIN ops_tracks t ON t.id=e.track_id
      LEFT JOIN ops_marks m ON m.entry_id=e.id AND m.judge_id=a.judge_id LEFT JOIN ops_judge_reviews j ON j.entry_id=e.id AND j.judge_id=a.judge_id WHERE a.judge_id=?
      AND NOT EXISTS(SELECT 1 FROM ops_removed_tracks x WHERE x.track_id=e.track_id)
      ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log WHERE log.target=e.id AND log.action LIKE 'contests.%'),
        (SELECT MAX(recorded) FROM ops_contest_submissions x WHERE x.entry_id=e.id),e.rowid) DESC,e.rowid DESC`,v.id);
  const managesEntry = (row:DataRow) => all && (isAdministrator(v) || row.creator===v.id);
  const judges=all?rows("SELECT id,label FROM ops_staff WHERE role='judge' AND active=1 ORDER BY label"):[];
  const pendingAssignments = new Map<string, DataRow[]>();
  if (all) {
    for (const assignment of rows(`SELECT a.entry_id,a.judge_id,s.label,s.active FROM ops_assignments a
      JOIN ops_entries e ON e.id=a.entry_id LEFT JOIN ops_staff s ON s.id=a.judge_id
      WHERE e.status='review' AND NOT EXISTS(SELECT 1 FROM ops_removed_tracks x WHERE x.track_id=e.track_id)
      AND NOT EXISTS(SELECT 1 FROM ops_marks m WHERE m.entry_id=a.entry_id AND m.judge_id=a.judge_id)
      ORDER BY a.rowid DESC`)) {
      const key = s(assignment.entry_id);
      const assignments = pendingAssignments.get(key) ?? [];
      assignments.push(assignment);
      pendingAssignments.set(key, assignments);
    }
  }
  const versions=all?rows("SELECT entry_id,version,content,recorded FROM ops_contest_submissions ORDER BY entry_id,version DESC"):[];
  const revisions=new Map<string,DataRow[]>();
  for (const revision of versions) {
    const key=s(revision.entry_id);
    const previous=revisions.get(key) || [];
    previous.push(revision);
    revisions.set(key,previous);
  }
  return <>
    {all && <>
      <Metrics items={[
        {label:"Hạng mục đã tạo",value:tracks.length,icon:Trophy},
        {label:"Đang hiển thị trên website",value:tracks.filter(row=>contestStatus(row).published).length,icon:Eye},
        {label:"Hồ sơ dự thi",value:entries.length,icon:FileText},
      ]} />
      <Block title="Hạng mục thi và thể lệ" icon={Trophy}>
        {tracks.length===0 ? <div className="ops-empty"><Trophy size={24} aria-hidden="true" /><p>Chưa có hạng mục do Ban tổ chức tạo.</p></div> :
        <ContestDirectory items={tracks.map(r=>{
          const { state, label, deadline } = contestStatus(r);
          return {
            id: s(r.id), title: s(r.title), quota: Number(r.quota), state, status: label, deadline,
            href: programManagementPath("contests", s(r.id)),
            workHref: canManageWorkAccess(v) ? workPath("contests", s(r.id)) : undefined,
          };
        })} />}
      </Block>
    </>}
    {all && openTracks.length>0 && <Block title="Tiếp nhận hồ sơ nội bộ" create={{ label: "Tạo hồ sơ", form: <OperationForm module="contests" operation="entry" label="Lưu hồ sơ">
      <div className="ops-grid"><Select name="track" label="Hạng mục đã duyệt và còn hạn" items={options(openTracks,"title")} /><Input name="label" label="Tên đội hoặc tên hồ sơ nội bộ" /></div>
      <TextArea name="submission" label="Mô tả hoặc mã tham chiếu bài nộp" maxLength={4000} />
    </OperationForm> }} />}
    {all && judges.length>0 && entries.some(r=>r.status==="review" && managesEntry(r)) && <Block title="Phân công chấm"><OperationForm module="contests" operation="assign" label="Phân công">
      <div className="ops-grid"><Select name="entry" label="Hồ sơ" items={options(entries.filter(r=>r.status==="review" && managesEntry(r)),"alias")} />
      <Select name="judge" label="Giám khảo" items={options(judges)} /></div>
    </OperationForm></Block>}
    <Block title={all?"Hồ sơ và kết quả":"Bài được giao"}>
      <Table heads={["Mã hồ sơ","Hạng mục","Trạng thái","Điểm","Thao tác"]} count={entries.length}>{entries.map(r=><tr key={r.id}>
        <td>{r.alias}{all && <><br />{r.label}</>}</td><td>{r.title}</td><td>{status(r.status)}{all && r.status==="review" && <><br />{r.scored}/{r.assigned} đã chấm</>}</td><td>{all?r.result:r.score}</td>
        <td><div className="admin-row-actions"><RowDisclosure label="Xem bài" icon={Eye}>
          <p className="ops-wrap">{r.submission}</p>{!all && <p className="ops-wrap">{r.rules}</p>}
        </RowDisclosure>
          {all && (revisions.get(s(r.id))?.length ?? 0)>1 && <RowDisclosure label="Lịch sử phiên bản" icon={History}>
            <PaginatedItems className="ops-contest-revision-list" label="phiên bản bài nộp">
              {(revisions.get(s(r.id)) || []).map(item=><div key={item.version}><strong>Phiên bản {item.version}</strong>
                <p className="ops-wrap">{item.content}</p></div>)}
            </PaginatedItems>
          </RowDisclosure>}
          {managesEntry(r) && !r.ended_at && r.status==="review" && r.approved_at!==null && Number(r.deadline)>now && r.assigned===0 &&
            <RowDisclosure label="Bổ sung bài nộp" icon={Pencil}><OperationForm module="contests" operation="revise" record={s(r.id)} label="Lưu phiên bản mới">
              <TextArea name="submission" label="Nội dung bài nộp" value={s(r.submission)} maxLength={4000} />
            </OperationForm></RowDisclosure>}
          {!all && permitted(v,"grade") && r.status==="review" && r.score==null && <>
            <OperationForm module="contests" operation="mark-draft" label="Lưu điểm nháp" buttonIcon={<Save size={14} aria-hidden="true" />}>
              <input type="hidden" name="entry" value={s(r.id)}/>
              <Input name="score" label="Điểm / 100" type="number" min={0} max={100} value={s(r.draft_score)} />
              <TextArea name="feedback" label="Nhận xét" value={s(r.feedback)} maxLength={2000} required={false}/>
            </OperationForm>
            {r.draft_score!=null && <OperationForm module="contests" operation="mark" label="Gửi điểm" showCancel={false}
              confirmation={{message:"Gửi bản nháp đã lưu với "+r.draft_score+" điểm? Sau khi gửi, điểm sẽ bị khóa.",actionLabel:"Xác nhận gửi điểm"}}>
              <input type="hidden" name="entry" value={s(r.id)}/><input type="hidden" name="score" value={s(r.draft_score)}/>
              <input type="hidden" name="feedback" value={s(r.feedback)}/>
            </OperationForm>}
          </>}
          {managesEntry(r) && pendingAssignments.has(s(r.id)) && <RowDisclosure label="Giám khảo chưa chấm" icon={UsersRound}>
            <PaginatedItems className="ops-pending-assignment-list" label="giám khảo chưa chấm">
              {pendingAssignments.get(s(r.id))?.map(assignment=><OperationForm key={assignment.judge_id} module="contests" operation="unassign" label="Hủy phân công"
                confirmation={{ message: `Hủy phân công chấm bài của ${assignment.label ?? assignment.judge_id}?`, actionLabel: "Hủy phân công" }}
                buttonIcon={<UserMinus size={14} aria-hidden="true" />}>
                <input type="hidden" name="entry" value={s(r.id)} /><input type="hidden" name="judge" value={s(assignment.judge_id)} />
                <p>{assignment.label ?? assignment.judge_id}{assignment.active===0 ? " · Đã khóa" : ""}</p>
              </OperationForm>)}
            </PaginatedItems>
          </RowDisclosure>}
          {managesEntry(r) && r.status==="review" && <OperationForm module="contests" operation="approve" label="Duyệt điểm" buttonIcon={<Check size={14} aria-hidden="true" />}>
            <input type="hidden" name="entry" value={s(r.id)} />
          </OperationForm>}
          {managesEntry(r) && r.status==="approved" && <OperationForm module="contests" operation="publish" label="Công bố theo mã" buttonIcon={<Upload size={14} aria-hidden="true" />}>
            <input type="hidden" name="entry" value={s(r.id)} />
            <p className="supporting">Hạng {r.score_rank} theo điểm đã duyệt · Còn {Math.max(0, Number(r.quota)-Number(r.finalist_count))} suất chung kết</p>
            {Number(r.quota)>Number(r.finalist_count) && <label className="check-option"><input type="checkbox" name="finalist" /> Chọn vào chung kết theo thể lệ</label>}
          </OperationForm>}
        </div></td></tr>)}</Table>
    </Block>
  </>;
}

function managedArticles(v: Viewer) {
  return rows(`SELECT a.*,c.alt AS cover_alt,staff.label AS author_label,e.slug,e.excerpt,e.featured,
    p.display_at,p.byline,p.format,p.media_url,m.id AS media_id,m.name AS media_name
    FROM ops_content a
    LEFT JOIN ops_article_covers c ON c.article_id=a.id
    LEFT JOIN ops_article_editorial e ON e.article_id=a.id
    LEFT JOIN ops_article_presentation p ON p.article_id=a.id
    LEFT JOIN ops_article_files m ON m.article_id=a.id AND m.kind=p.format
    LEFT JOIN ops_staff staff ON staff.id=a.author
    WHERE ${visibleResource(v,"articles","a.id")} AND (?=1 OR a.author=?)
    ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log WHERE log.target=a.id AND log.action LIKE 'content.%'),a.rowid) DESC,a.rowid DESC`,
    Number(hasAdminAccess(v)),v.id);
}

function articlesForReview(v: Viewer) {
  return rows(`SELECT a.*,c.alt AS cover_alt,staff.label AS author_label,e.excerpt,e.featured,p.byline,p.format,p.media_url,
    m.id AS media_id,m.name AS media_name,
    workflow.recorded AS workflow_at,
    CASE WHEN a.status='draft' THEN 'returned' ELSE a.status END AS review_status
    FROM ops_content a
    LEFT JOIN ops_article_covers c ON c.article_id=a.id
    LEFT JOIN ops_article_editorial e ON e.article_id=a.id
    LEFT JOIN ops_article_presentation p ON p.article_id=a.id
    LEFT JOIN ops_article_files m ON m.article_id=a.id AND m.kind=p.format
    LEFT JOIN ops_staff staff ON staff.id=a.author
    LEFT JOIN (
      SELECT target, MAX(recorded) AS recorded,
        MAX(CASE WHEN action='content.return' THEN 1 ELSE 0 END) AS was_returned
      FROM ops_audit
      WHERE action IN ('content.review','content.approve','content.return','content.publish','content.archive')
      GROUP BY target
    ) workflow ON workflow.target=a.id
    WHERE ${visibleResource(v,"articles","a.id")} AND (?=1 OR (a.author<>? AND a.status IN ('review','approved','published')))
      AND (a.status IN ('review','approved','published','archived') OR (a.status='draft' AND workflow.was_returned=1))
    ORDER BY COALESCE(workflow.recorded,a.published_at,a.rowid) DESC,a.rowid DESC`,
  Number(hasAdminAccess(v)),v.id);
}

function managedArticleCategories(v: Viewer) {
  return rows(`SELECT c.id,c.name FROM ops_article_categories c WHERE ${visibleResource(v,"categories","c.id")}
    ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log
      WHERE log.target=c.id AND log.action LIKE 'content.category-%'),c.rowid) DESC,c.rowid DESC`)
    .map(row => ({ id: s(row.id), name: s(row.name) }));
}

const uncategorizedArticles = { id: "chua-phan-muc", name: "Chưa phân mục" };
const newsCategoryPath = `${adminPath}?m=news-categories`;

function articleAdminPath(categoryId?: string, articleId?: string, query?: string, state?: string) {
  const params = new URLSearchParams({ m: "content" });
  if (categoryId) params.set("muc", categoryId);
  if (articleId) params.set("bai", articleId);
  if (query) params.set("q", query);
  if (state) params.set("loai", state);
  return `${adminPath}?${params}`;
}

function newsSearchText(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").replace(/\s+/g, " ").trim();
}

function NewsCategories({ v, query = "", addingCategory }: { v: Viewer; query?: string; addingCategory?: boolean }) {
  const mayManage = hasAdminAccess(v);
  const categories = managedArticleCategories(v);
  const articleIds = managedArticles(v).map(row => s(row.id));
  const membership = articleCategoryIds(articleIds);
  const counts = new Map<string, number>();
  for (const articleId of articleIds) {
    const ids = membership.get(articleId) ?? [];
    for (const id of ids.length ? ids : [uncategorizedArticles.id]) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const entries = counts.has(uncategorizedArticles.id) ? [...categories, uncategorizedArticles] : categories;
  const term = newsSearchText(query);
  const matches = entries.filter(item => newsSearchText(item.name).includes(term));

  return <>
    {addingCategory && mayManage && <Block title="Thêm danh mục" icon={FolderTree}
      action={<Link className="festival-button outlined admin-button-refined" href={newsCategoryPath}>Đóng biểu mẫu</Link>}>
      <OperationForm module="content" operation="category-add" label="Lưu danh mục" editorial cancelHref={newsCategoryPath}>
        <Input name="categoryName" label="Tên danh mục" maxLength={80} />
      </OperationForm>
    </Block>}
    <div className="admin-directory-panel news-category-directory">
      <NewsSelectionTable key={query} itemName="danh mục" label="Danh sách danh mục tin tức" className="admin-directory-table news-category-table"
        filters={
          <Form action={adminPath} role="search" className="admin-directory-input news-category-toolbar">
            <input type="hidden" name="m" value="news-categories" />
            <Search size={17} aria-hidden="true" />
            <input type="search" name="q" aria-label="Tìm danh mục tin tức" placeholder="Tìm kiếm danh mục…" defaultValue={query} maxLength={80} />
            {query && <Link className="admin-icon-button" aria-label="Xóa tìm kiếm" href={newsCategoryPath}><X size={16} aria-hidden="true" /></Link>}
          </Form>
        }
        operation={mayManage ? "category-delete-many" : undefined} columns={["Tên danh mục", "Bài viết", "Thao tác"]}
        rows={matches.map(item => {
          const href = articleAdminPath(item.id);
          const editable = item.id !== uncategorizedArticles.id && ownsResource(v,"categories",item.id);
          const articleCount = counts.get(item.id) ?? 0;
          const categoryDeleteMessage = articleCount > 0
            ? `Hiện danh mục “${item.name}” đang có ${articleCount} bài viết. Bạn có chắc chắn muốn xóa danh mục này không? Các bài viết vẫn được giữ lại.`
            : `Xóa danh mục “${item.name}”? Các bài viết vẫn có trong danh sách bài viết.`;
          return { id: item.id, label: item.name, selectable: editable, cells: <>
            <th className="news-category-title" scope="row" role="rowheader"><Link className="news-category-name" href={href}>
              <FolderOpen size={17} aria-hidden="true" /><span>{item.name}</span></Link></th>
            <td className="news-category-count" role="cell">{articleCount.toLocaleString("vi-VN")}</td>
            <td className="admin-details-cell" role="cell">
              {mayManage && editable ? <div className="admin-row-actions news-category-actions">
                <RowDetailsDialog title={item.name} label={`Quản lý danh mục ${item.name}`}
                  icon={<FolderOpen size={16} aria-hidden="true" />}>
                  <div className="news-category-dialog-content">
                    <Link className="festival-button outlined admin-button-refined news-category-articles" href={href}>
                      <FileText size={17} aria-hidden="true" />
                      <span>Xem bài viết</span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                    <OperationForm module="content" operation="category-edit" record={item.id} label="Lưu tên">
                      <Input name="categoryName" label="Tên danh mục" maxLength={80} value={item.name} />
                    </OperationForm>
                    <div className="admin-row-actions news-category-delete">
                      <OperationForm module="content" operation="category-delete" record={item.id} label="Xóa danh mục" buttonTone="danger"
                        buttonIcon={<Trash2 size={16} aria-hidden="true" />}
                        confirmation={{ message: categoryDeleteMessage, actionLabel: "Xóa danh mục" }} />
                    </div>
                  </div>
                </RowDetailsDialog>
                <OperationForm iconOnly module="content" operation="category-delete" record={item.id} label="Xóa danh mục"
                  buttonTone="danger" buttonIcon={<Trash2 size={16} aria-hidden="true" />}
                  confirmation={{ message: categoryDeleteMessage, actionLabel: "Xóa danh mục" }} />
              </div> : <Link className="admin-icon-button admin-details-trigger" href={href}
                aria-label={`Xem bài viết trong ${item.name}`} title="Xem bài viết"><Eye size={16} aria-hidden="true" /></Link>}
            </td>
          </>, articleCount };
        })} empty={<div className="news-category-empty">
          <FolderTree size={32} aria-hidden="true" />
          <p>{query ? "Không tìm thấy danh mục phù hợp." : "Chưa có danh mục tin tức."}</p>
        </div>} />
    </div>
  </>;
}

const articleStatuses = ["draft", "review", "approved", "published", "archived"] as const;
const articleHeadings = ["Bài viết", "Danh mục", "Tác giả", "Trạng thái", "Ngày xuất bản", "Thao tác"];

function articleAuthor(row: DataRow, v: Viewer) {
  return s(row.author_label) || (row.author === v.id ? v.name : row.author === "administrator"
    ? configuredAdmin("administrator")?.label : row.author === "bootstrap" ? configuredAdmin("super")?.label : undefined) || "—";
}


type ReviewFilters = { query?: string; category?: string; author?: string };

function reviewPath(state: string, id?: string, { query, category, author }: ReviewFilters = {}) {
  const params = new URLSearchParams({ m: "news-review", loai: state });
  if (id) params.set("bai", id);
  if (query) params.set("q", query);
  if (category) params.set("muc", category);
  if (author) params.set("tac-gia", author);
  return adminPath + "?" + params;
}

const reviewTabs = [
  { key: "review", label: "Chờ duyệt", icon: Clock3 },
  { key: "approved", label: "Đã duyệt", icon: CircleCheck },
  { key: "returned", label: "Bị từ chối", icon: CircleX },
  { key: "all", label: "Tất cả", icon: ClipboardList },
] as const;

const reviewCards = [
  { key: "review", label: "Chờ kiểm duyệt", tone: "amber", icon: Clock3, description: "Bài viết đang chờ người duyệt" },
  { key: "published", label: "Đã xuất bản", tone: "mint", icon: CircleCheck, description: "Bài viết đang hiển thị trong mục Tin tức" },
  { key: "returned", label: "Bị từ chối", tone: "rose", icon: CircleX, description: "Bài viết đã trả về để chỉnh sửa" },
] as const;

function NewsReview({ v, state, article, query = "", category, author }: ReviewFilters & { v: Viewer; state?: string; article?: string }) {
  const data = articlesForReview(v);
  const tab = state === "published" ? "published" : reviewTabs.find(item => item.key === state)?.key ?? "review";
  const term = newsSearchText(query);
  const categories = managedArticleCategories(v);
  const membership = articleCategoryIds(data.map(row => s(row.id)));
  const authors = [...new Map(data.map(row => [s(row.author), articleAuthor(row, v)]))
    .entries()].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  const activeCategory = categories.find(item => item.id === category)?.id;
  const activeAuthor = authors.find(([id]) => id === author)?.[0];
  const filters = { query, category: activeCategory, author: activeAuthor };
  const filtered = Boolean(query || activeCategory || activeAuthor);
  const listed = data.filter(row => {
    const matchesTab = tab === "all" || row.review_status === tab || (tab === "approved" && row.review_status === "published");
    if (!matchesTab || (activeAuthor && row.author !== activeAuthor)) return false;
    if (activeCategory && !membership.get(s(row.id))?.includes(activeCategory)) return false;
    return !term || [s(row.title), s(row.byline), articleAuthor(row, v)].some(value => newsSearchText(value).includes(term));
  });
  const selected = data.find(row => row.id === article);
  const categoryNames = (id: string) => categories.filter(item => membership.get(id)?.includes(item.id)).map(item => item.name).join(", ") || "Chưa phân mục";
  const reviewBadge = (row: DataRow) => <span className="admin-status article-status" data-article-state={s(row.review_status)}
    data-active={row.review_status === "published"}>{row.review_status === "returned" ? "Bị từ chối" :
      row.review_status === "published" ? "Đã xuất bản" : status(row.review_status)}</span>;
  if (selected) {
    const id = s(selected.id);
    return <Block title={s(selected.title)} icon={FileText} action={<AdminBackLink href={reviewPath(tab, undefined, filters)} destination="danh sách duyệt tin" />}>
      <div className="news-review-detail">
        <div className="news-review-byline">
          {reviewBadge(selected)}
          <span>{s(selected.byline) || articleAuthor(selected, v)}</span><span>{categoryNames(id)}</span>
          {Boolean(selected.featured) && <span>Tin nổi bật</span>}
        </div>
        {Boolean(selected.excerpt) && <p className="supporting">{s(selected.excerpt)}</p>}
        {Boolean(selected.cover_alt) && <Image className="article-cover-preview" src={adminPath + "/media-bai-viet/" + id}
          alt={s(selected.cover_alt)} width={960} height={540} unoptimized />}
        <ArticleBody body={s(selected.body)} previewImages format={selected.format} mediaUrl={selected.media_url}
          mediaFile={articleFileLink(selected.media_id, selected.media_name, true)} />
        {canModerateArticle(v,id) && (selected.status === "review" || selected.status === "approved") && <div className="admin-row-actions news-review-actions">
          {selected.status === "review" && <>
            <OperationForm module="content" operation="return" record={id} label="Trả về bản nháp" buttonIcon={<ArrowLeft size={16} />}
              successHref={reviewPath("returned", undefined, filters)}
              confirmation={{ message: "Trả bài về bản nháp để tác giả chỉnh sửa?", actionLabel: "Trả về bản nháp" }} showCancel={false}>
              <label>Lý do trả bài<textarea name="reason" required maxLength={500} /></label>
            </OperationForm>
            <OperationForm module="content" operation="approve" record={id} label="Duyệt và xuất bản"
              buttonIcon={<Check size={16} />} successHref={reviewPath("published", undefined, filters)}
              confirmation={{ message: "Duyệt và đăng bài viết này lên website?", actionLabel: "Xác nhận xuất bản" }} />
          </>}
          {selected.status === "approved" && <OperationForm module="content" operation="publish" record={id} label="Xuất bản"
            buttonIcon={<Upload size={16} />} successHref={reviewPath("published", undefined, filters)}
            confirmation={{ message: "Công bố bài viết này trong mục Tin tức?", actionLabel: "Xác nhận xuất bản" }} />}
        </div>}
      </div>
    </Block>;
  }
  const tableLabel = tab === "review" ? "Hàng chờ duyệt" : tab === "published" ? "Bài đã xuất bản" :
    tab === "approved" ? "Bài đã duyệt" : tab === "returned" ? "Bài bị từ chối" : "Tất cả bài kiểm duyệt";
  const emptyMessage = tab === "review" ? "Không có bài viết nào cần kiểm duyệt." :
    tab === "published" ? "Chưa có bài viết đã xuất bản." : tab === "approved" ? "Chưa có bài viết đã duyệt." :
    tab === "returned" ? "Chưa có bài viết bị từ chối." : "Chưa có bài viết trong quy trình kiểm duyệt.";
  return <div className="news-review-page">
    <section className="admin-page-intro news-review-intro" aria-labelledby="news-review-heading">
      <div className="admin-intro-copy">
        <span className="admin-intro-icon news-review-metric-icon" data-tone="amber"><ClipboardCheck size={21} aria-hidden="true" /></span>
        <div><h1 id="news-review-heading">Kiểm duyệt tin bài</h1>
          </div>
      </div>
      <ReviewRefreshButton />
    </section>
    <nav className="news-review-metrics" aria-label="Tổng quan kiểm duyệt">
      {reviewCards.map(({ key, label, icon: Icon, tone, description }) => <Link key={key} href={reviewPath(key, undefined, filters)}
        className="news-review-metric" data-tone={tone} aria-current={key === tab ? "page" : undefined}>
        <span className="news-review-metric-label">{label}</span>
        <span className="news-review-metric-icon" data-tone={tone}><Icon size={18} aria-hidden="true" /></span>
        <strong>{data.filter(row => row.review_status === key).length.toLocaleString("vi-VN")}</strong>
        <span className="news-review-metric-description">{description}</span>
      </Link>)}
    </nav>
    <div className="admin-directory-toolbar news-review-toolbar">
      <nav aria-label="Trạng thái duyệt tin">
        {reviewTabs.map(({ key, label, icon: Icon }) =>
          <Link key={key} href={reviewPath(key, undefined, filters)} data-state={key}
            aria-current={(tab === "published" ? "approved" : tab) === key ? "page" : undefined}>
            <Icon size={15} aria-hidden="true" />{label}
          </Link>)}
      </nav>
      <Form key={JSON.stringify([tab, filters])} action={adminPath} role="search" aria-label="Tìm bài duyệt">
        <input type="hidden" name="m" value="news-review" /><input type="hidden" name="loai" value={tab} />
        <label className="admin-directory-input"><Search size={17} aria-hidden="true" />
          <input type="search" name="q" aria-label="Tìm theo tiêu đề hoặc tác giả" placeholder="Tìm theo tiêu đề hoặc tác giả…" defaultValue={query} maxLength={120} />
        </label>
        <label className="admin-directory-input admin-role-filter"><FolderTree size={17} aria-hidden="true" />
          <select name="muc" aria-label="Danh mục bài duyệt" defaultValue={activeCategory ?? ""}>
            <option value="">Tất cả danh mục</option>
            {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select><ChevronDown className="admin-select-chevron" size={15} aria-hidden="true" />
        </label>
        <label className="admin-directory-input admin-role-filter"><UserRound size={17} aria-hidden="true" />
          <select name="tac-gia" aria-label="Tác giả bài duyệt" defaultValue={activeAuthor ?? ""}>
            <option value="">Tất cả tác giả</option>
            {authors.map(([id, name]) => <option key={id} value={id}>{name === "—" ? "Không rõ tác giả" : name}</option>)}
          </select><ChevronDown className="admin-select-chevron" size={15} aria-hidden="true" />
        </label>
        <div className="news-review-filter-actions">
          <button className="festival-button outlined admin-button-refined" type="submit">Lọc</button>
          {filtered && <Link className="admin-icon-button admin-details-trigger" title="Xóa bộ lọc" aria-label="Xóa bộ lọc" href={reviewPath(tab)}>
            <X size={17} aria-hidden="true" /></Link>}
        </div>
      </Form>
    </div>
    <section className="admin-directory-panel news-review-directory" aria-label={tableLabel}>
      <NewsSelectionTable key={JSON.stringify([tab, filters])} label={tableLabel} className="admin-directory-table admin-articles-table admin-review-table"
        columns={["Bài viết và chuyên mục", "Tác giả và thời gian", "Trạng thái", "Thao tác"]} rows={listed.map(row => {
          const id = s(row.id);
          const href = reviewPath(tab, id, filters);
          const timestamp = row.workflow_at ?? row.published_at;
          return { id, label: s(row.title), cells: <>
            <th scope="row" role="rowheader" className="article-row-title">
              <Link className="article-title-link" href={href}>{row.title}</Link>
              <span className="news-review-category"><FolderOpen size={14} aria-hidden="true" />{categoryNames(id)}</span>
            </th>
            <td role="cell" className="article-row-author">{s(row.byline) || articleAuthor(row, v)}
              {timestamp != null && <time className="news-review-time" dateTime={new Date(Number(timestamp)).toISOString()}>
                {dateTime.format(Number(timestamp))}
              </time>}
            </td>
            <td role="cell" className="article-row-status">{reviewBadge(row)}</td>
            <td role="cell" className="article-actions-cell"><div className="admin-row-actions article-list-actions">
              <Link className="festival-button outlined article-icon-action" href={href}
                aria-label={"Xem bài " + s(row.title)} title="Xem bài viết"><Eye size={17} aria-hidden="true" /></Link>
            </div></td>
          </> };
        })} empty={<div className="news-category-empty news-review-empty">
          <ClipboardCheck size={36} aria-hidden="true" />
          <p>{filtered ? "Không tìm thấy bài viết phù hợp." : emptyMessage}</p>
          {filtered ? <Link href={reviewPath(tab)}>Xóa bộ lọc</Link> :
            tab === "review" && <span>Bài viết gửi duyệt sẽ xuất hiện tại đây.</span>}
        </div>} />
    </section>
  </div>;
}

function Content({ v, category, article, query = "", state }: {
  v: Viewer; category?: string; article?: string; query?: string; state?: string;
}) {
  const administrator = isAdministrator(v);
  const mayPublishOwn = hasAdminAccess(v);
  const mayWrite = can(v,"content");
  const mayApprove = hasAdminAccess(v);
  const data = managedArticles(v);
  const categories = managedArticleCategories(v);
  const membership = articleCategoryIds(data.map(row => s(row.id)));
  const activeCategory = category === uncategorizedArticles.id ? uncategorizedArticles : categories.find(item => item.id === category);
  const filter = activeCategory?.id;
  const activeState = articleStatuses.find(value => value === state);
  const term = newsSearchText(query);
  const listed = data.filter(row => {
    if (activeState && row.status !== activeState) return false;
    if (term && !newsSearchText(s(row.title)).includes(term)) return false;
    const ids = membership.get(s(row.id)) ?? [];
    return !filter || (filter === uncategorizedArticles.id ? !ids.length : ids.includes(filter));
  });
  const selected = data.find(row => row.id === article);
  const wasPublic = (row: DataRow) => row.published_at !== null && row.published_at !== undefined ||
    row.status === "published" || row.status === "archived";
  const mayEdit = (row: DataRow) => !wasPublic(row) &&
    (administrator || (mayWrite && row.status === "draft" && row.author === v.id));
  const newPost = article === "tao" && mayWrite;
  const edit = newPost || (selected && mayEdit(selected));
  const editorOpen = Boolean(edit || selected);
  const selectedCategories = selected ? membership.get(s(selected.id)) ?? [] : [];
  const selectedCover = selected?.cover_alt ? `${adminPath}/media-bai-viet/${s(selected.id)}` : "";
  const editorState = newPost ? "draft" : s(selected?.status);
  return <>
    {editorOpen && <div className="article-editor-page">
      {edit ? <OperationForm key={article} module="content" operation={newPost ? "draft" : "edit"} record={newPost ? undefined : s(selected?.id)}
        label={newPost ? "Tạo bài viết" : "Lưu thay đổi"} editorial cancelHref={articleAdminPath(filter, undefined, query, activeState)}
        cancelLabel="Hủy" extraAction={<ArticlePreviewButton />} successHref={newPost ? articleAdminPath() : undefined}
        actionHeading={<div className="article-editor-heading">
          <AdminBackLink href={articleAdminPath(filter, undefined, query, activeState)} destination="danh sách bài viết" />
          <div><div className="article-editor-breadcrumb">
            <Link href={articleAdminPath(filter, undefined, query, activeState)}>Bài viết</Link>
            <span className="article-editor-status" data-status={editorState}>{newPost ? "Bản nháp" : status(editorState)}</span>
          </div><h1>{newPost ? "Tạo bài viết mới" : "Chỉnh sửa bài viết"}</h1></div>
        </div>}>
        <ArticleEditor body={s(selected?.body)} cover={selectedCover} coverAlt={s(selected?.cover_alt)}
          title={s(selected?.title)} slug={s(selected?.slug)} excerpt={s(selected?.excerpt)} featured={Boolean(selected?.featured)}
          author={selected ? s(selected.byline) || articleAuthor(selected, v) : v.name} status={status(editorState)}
          publishedDate={articleDateValue(selected?.display_at)} initialFormat={articleFormat(selected?.format)} initialMediaUrl={s(selected?.media_url)}
          initialMediaFile={articleFileLink(selected?.media_id, selected?.media_name, true)}
          creating={newPost} mayPublish={mayPublishOwn}
          categories={<div className="article-compose-card article-category-picker" role="group" aria-labelledby="article-category-heading">
            <h2 className="article-card-heading" id="article-category-heading"><FolderTree size={17} aria-hidden="true" /> Phân loại bài viết</h2>
            {categories.length > 0 ? categories.map(item => <label className="check-option" key={item.id}>
              <input type="checkbox" name="category" value={item.id} defaultChecked={newPost ? item.id === filter : selectedCategories.includes(item.id)} />
              <span>{item.name}</span>
            </label>) : <p className="article-category-empty">Chưa có danh mục. {hasAdminAccess(v) && <Link href={`${newsCategoryPath}&them=danh-muc`}>Tạo danh mục</Link>}</p>}
            <OperationFieldError name="category" />
          </div>} />
      </OperationForm> : <Block title={s(selected?.title)} icon={FileText}
        action={<AdminBackLink href={articleAdminPath(filter, undefined, query, activeState)} destination="danh sách bài viết" />}>
        {selected?.published_at != null && administrator &&
          <OperationForm key={s(selected.id)} module="content" operation="edit-publication" record={s(selected.id)} editorial
            label="Lưu thông tin xuất bản" cancelHref={articleAdminPath(filter, undefined, query, activeState)}>
            <ArticlePublicationFields byline={s(selected.byline)} publishedDate={articleDateValue(selected.display_at ?? selected.published_at)} />
          </OperationForm>}
        {selectedCover && <Image className="article-cover-preview" src={selectedCover} alt={s(selected?.cover_alt)} width={480} height={270} unoptimized />}
        <ArticleBody body={s(selected?.body)} previewImages format={selected?.format} mediaUrl={selected?.media_url}
          mediaFile={articleFileLink(selected?.media_id, selected?.media_name, true)} />
      </Block>}
    </div>}
    {!editorOpen && <>
    <section className="ops-block">
      <NewsSelectionTable key={JSON.stringify([query, filter, activeState])} label="Danh sách bài viết"
        heading={<h2 className="ops-block-heading"><span><FileText size={19} aria-hidden /></span>
          {activeCategory ? `Bài viết trong ${activeCategory.name}` : "Danh sách bài viết"}
        </h2>}
        filters={
          <Form action={adminPath} className="article-filter-toolbar"
            role="search" aria-label="Lọc bài viết">
            <input type="hidden" name="m" value="content" />
            <label className="admin-directory-input article-filter-field">
              <Search size={17} aria-hidden="true" />
              <input name="q" type="search" aria-label="Tìm theo tiêu đề" placeholder="Tìm theo tiêu đề…" defaultValue={query} maxLength={120} />
            </label>
            <label className="admin-directory-input admin-role-filter article-filter-field">
              <FolderOpen size={17} aria-hidden="true" />
              <select name="muc" aria-label="Danh mục bài viết" defaultValue={filter ?? ""}>
                <option value="">Tất cả danh mục</option>
                {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                <option value={uncategorizedArticles.id}>{uncategorizedArticles.name}</option>
              </select>
              <ChevronDown className="admin-select-chevron" size={15} aria-hidden="true" />
            </label>
            <label className="admin-directory-input admin-role-filter article-filter-field">
              <ClipboardCheck size={17} aria-hidden="true" />
              <select name="loai" aria-label="Trạng thái bài viết" defaultValue={activeState ?? ""}>
                <option value="">Tất cả trạng thái</option>
                {articleStatuses.map(value => <option key={value} value={value}>{status(value)}</option>)}
              </select>
              <ChevronDown className="admin-select-chevron" size={15} aria-hidden="true" />
            </label>
            <div className="article-filter-actions">
              <button className="festival-button outlined admin-button-refined" type="submit">Lọc</button>
              {(query || filter || activeState) && <Link className="admin-icon-button admin-details-trigger" href={articleAdminPath()}
                aria-label="Xóa bộ lọc bài viết" title="Xóa bộ lọc bài viết"><X size={17} aria-hidden="true" /></Link>}
            </div>
          </Form>
        }
        className="admin-directory-table admin-articles-table" operation={administrator ? "delete-many" : undefined}
        columns={articleHeadings} rows={listed.map(row => {
          const id = s(row.id);
          const ids = membership.get(id) ?? [];
          const names = categories.filter(item => ids.includes(item.id)).map(item => item.name);
          const fullList = names.length > 2 ? names.join(", ") : undefined;
          const articleHref = articleAdminPath(filter, id, query, activeState);
          const publishedAt = row.published_at == null ? null : new Date(Number(row.display_at ?? row.published_at));
          return { id, label: s(row.title), cells: <>
            <th className="article-row-title" scope="row" role="rowheader"><Link className="article-title-link" href={articleHref}>{row.title}</Link></th>
            <td className="article-row-category" role="cell" title={fullList} aria-label={fullList}>
              {names.slice(0, 2).join(", ") || "—"}{fullList && ", …"}
            </td>
            <td className="article-row-author" role="cell">{s(row.byline) || articleAuthor(row, v)}</td>
            <td className="article-row-status" role="cell"><span className="admin-status article-status" data-article-state={s(row.status)} data-active={row.status === "published"}>{status(row.status)}</span></td>
            <td className="article-row-date" role="cell">{publishedAt ? <time dateTime={publishedAt.toISOString()}
              title={dateTime.format(publishedAt)}>{articleDate.format(publishedAt)}</time> : "—"}</td>
            <td className="article-actions-cell" role="cell"><div className="admin-row-actions article-list-actions">
              {mayEdit(row) && <Link className="festival-button outlined article-icon-action" href={articleHref}
                aria-label="Sửa" title="Sửa bài viết"><Pencil size={17} aria-hidden="true" /></Link>}
              {!mayEdit(row) && <Link className="festival-button outlined article-icon-action" href={articleHref}
                aria-label="Xem bài viết" title="Xem bài viết"><Eye size={17} aria-hidden="true" /></Link>}
              {!mayPublishOwn && row.status === "draft" && row.author === v.id &&
                <OperationForm module="content" operation="review" record={id} label="Gửi duyệt" showCancel={false} buttonIcon={<Send size={14} aria-hidden="true" />} />}
              {mayApprove && ["review","approved"].includes(s(row.status)) &&
                <Link className="festival-button outlined article-icon-action" href={reviewPath(s(row.status), id)}
                  aria-label="Mở trong Duyệt Tin" title="Mở trong Duyệt Tin"><ClipboardCheck size={17} aria-hidden="true" /></Link>}
              {mayPublishOwn && row.status === "draft" && row.author === v.id &&
                <OperationForm module="content" operation="publish" record={id} label="Xuất bản" iconOnly buttonIcon={<Upload size={17} aria-hidden="true" />} />}
              {mayApprove && (administrator || row.author===v.id) && row.status==="archived" && <OperationForm module="content" operation="restore" record={id}
                label="Khôi phục bài viết" iconOnly buttonIcon={<Upload size={17} aria-hidden="true"/>}
                confirmation={{message:"Hiển thị lại bài viết này trên website?",actionLabel:"Khôi phục"}}/>}
              {mayApprove && (administrator || row.author===v.id) && row.status === "published" &&
                <OperationForm module="content" operation="archive" record={id} label="Lưu trữ" iconOnly buttonIcon={<Archive size={17} aria-hidden="true" />} />}
              {administrator && <OperationForm module="content" operation="delete" record={id} label="Xóa" buttonTone="danger"
                iconOnly buttonIcon={<Trash2 size={17} aria-hidden="true" />}
                confirmation={{ message: `Xóa vĩnh viễn bài viết “${s(row.title)}”?`, actionLabel: "Xóa bài viết" }} />}
            </div></td>
          </> };
        })} empty={<div className="news-category-empty"><FileText size={32} aria-hidden="true" />
            <p>{query || filter || activeState ? "Không tìm thấy bài viết phù hợp." : "Chưa có bài viết."}</p>
          </div>} />
    </section>
    </>}
  </>;
}

function Staff({ v }: { v: Viewer }) {
  const mayManageSuper = isSuperAdmin(v);
  const units = programUnits(v).map(unit=>({value:s(unit.id),label:s(unit.label)}));
  const people=rows(`SELECT a.id,a.username,a.label,a.role,a.active,a.scope AS scope_id,group_concat(DISTINCT u.school_id) AS staff_units, (SELECT email FROM ops_contacts WHERE account=a.id) AS email,COALESCE(group_concat(DISTINCT unit.label), 'Vùng · ' || z.label,s.label,h.label) AS scope,
    a.role='super' AND p.approved_at IS NULL AS pending, p.staff_id IS NULL AS needs_key, a.password_hash NOT LIKE 'scrypt-v1:%' AS needs_password
    FROM ops_staff a LEFT JOIN ops_super_admins p ON p.staff_id=a.id
    LEFT JOIN ops_staff_units u ON u.staff=a.id LEFT JOIN ops_schools unit ON unit.id=u.school_id
    LEFT JOIN ops_sites s ON s.id=a.scope LEFT JOIN ops_schools h ON h.id=a.scope
    LEFT JOIN ops_zones z ON z.id=a.scope
    WHERE ?=1 OR a.role IN ('super','administrator','editor')
    GROUP BY a.id,a.username,a.label,a.role,a.active,a.scope,p.approved_at,p.staff_id,a.password_hash,s.label,h.label,z.label
    ORDER BY COALESCE((SELECT MAX(log.recorded) FROM ops_audit log WHERE log.target=a.id AND log.action LIKE 'staff.%'),a.rowid) DESC,a.rowid DESC`,
    Number(mayManageSuper));
  const regularRoles = fixed(Object.entries(activeRoles));
  const roleLabels:Record<string,string> = {...activeRoles};
  for (const person of people) {
    if (!Object.hasOwn(activeRoles,s(person.role))) roleLabels[s(person.role)]="Đã ngừng sử dụng";
  }
  const accounts: StaffAccount[] = people.map(r => {
    const isSuper = r.role === "super";
    const status = r.pending ? "pending" : r.active ? "active" : "locked";
    let operation: StaffAccount["operation"];
    if (isSuper && mayManageSuper && r.id!==v.id) operation = r.pending ? "approve" : r.active ? "disable" : "enable";
    if (!isSuper && Object.hasOwn(activeRoles,s(r.role)) && mayManageSuper) operation = r.active ? "disable" : mayManageSuper ? "enable" : undefined;
    const editable = mayManageSuper;
    return {
      id: s(r.id), name: s(r.label), email:mayManageSuper ? s(r.email) : "", username: s(r.username), needsKey: mayManageSuper && Boolean(r.needs_key), needsPassword: mayManageSuper && Boolean(r.needs_password), role: s(r.role),
      scope: Object.hasOwn(activeRoles,s(r.role)) ? s(r.scope) || (r.role==="editor" ? "Nội dung" : r.role==="administrator" ? "Chưa gán đơn vị" : "Toàn hệ thống") : "Đã ngừng sử dụng", status, operation,
      edit: editable ? <StaffAccountForm record={s(r.id)}>
        <div className="ops-grid staff-account-fields">
          <Input name="label" label="Tên hiển thị" value={s(r.label)} />
          <Input name="username" label="Tên đăng nhập" value={s(r.username)} maxLength={64} />
          <StaffScopeFields units={units.filter(item => s(r.staff_units).split(",").includes(item.value))} unit={s(r.staff_units)} roles={regularRoles} defaultRole={s(r.role)} defaultScope={s(r.scope_id)} roleLocked={r.id===v.id} />
          <StaffPassword required={Boolean(r.needs_password)} min={staffPasswordMin} max={staffPasswordMax}/>
          <StaffTotpField editing required={Boolean(r.needs_key)}/>
        </div>
      </StaffAccountForm> : undefined,
    };
  });
  for (const role of ["super", "administrator"] as const) {

    const account = configuredAdmin(role);
    if (account) accounts.push({
      id: account.id, name: account.label, username: account.username, role:account.role, scope: "Toàn hệ thống",
      status: account.active ? "active" : "locked",
      operation: role === "super" && mayManageSuper && account.id!==v.id ? (account.active ? "disable" : "enable") : undefined,
      edit: role === "administrator" && mayManageSuper ? <StaffAccountForm record={account.id}>
        <OwnerFields username={account.username} label={account.label} min={staffPasswordMin} max={staffPasswordMax}/>
      </StaffAccountForm> : role === "super" && mayManageSuper ? <StaffAccountForm record={account.id}>
        <Input name="label" label="Tên hiển thị" value={account.label} />
      </StaffAccountForm> : undefined,
    });
  }
  return <>
  <StaffDirectory viewerId={v.id} accounts={accounts.sort((a,b)=>Number(b.id===v.id)-Number(a.id===v.id))} roleLabels={roleLabels}>
    {mayManageSuper && <StaffAccountForm><div className="ops-grid staff-account-fields">
        <Input name="label" label="Tên hiển thị" /><Input name="username" label="Tên đăng nhập" maxLength={64} />
        <StaffScopeFields units={units} roles={regularRoles} initialRole="editor" />
        <StaffPassword required min={staffPasswordMin} max={staffPasswordMax}/>
        <StaffPassword required min={staffPasswordMin} max={staffPasswordMax} name="confirmPassword" label="Xác nhận mật khẩu" hint="Nhập lại mật khẩu" />
        <StaffTotpField />
    </div></StaffAccountForm>}
  </StaffDirectory></>;
}

function PersonalReports({viewer}:{viewer:Viewer}) {
  const counts=rows("SELECT status,COUNT(*) AS total FROM ops_content WHERE author=? GROUP BY status",viewer.id);
  const total=counts.reduce((sum,row)=>sum+Number(row.total),0);
  return <section aria-label="Thống kê bài viết" className="admin-overview-metrics">
    {[undefined,...articleStatuses].map(state=>{
      const value=state ? Number(counts.find(row=>row.status===state)?.total??0) : total;
      if(state==="approved" && !value) return null;
      return <article key={state??"all"} className="admin-overview-metric" data-color="violet">
        <div className="admin-metric-heading"><h2>{state ? status(state) : "Tổng số bài"}</h2>
          <span className="admin-metric-icon"><FileText size={20} aria-hidden/></span></div>
        <div className="admin-metric-footer"><p><strong>{value}</strong> bài</p>
          <Link href={articleAdminPath(undefined,undefined,undefined,state)}>Xem bài</Link></div>
      </article>;
    })}
  </section>;
}

function Reports({ v, chosen, from = "", to = "" }: { v: Viewer; chosen?: string; from?: string; to?: string }) {
  const types = (Object.keys(reportTitles) as ReportKind[]).filter(kind => kind !== "ho-tro" || canExportSupport(v));
  const selected = types.find(kind => kind === chosen) ?? types[0];
  const dates = parseReportDates(from, to);
  const filter = <>
    <Form key={JSON.stringify([from, to])} action={adminPath} className="admin-report-filters" aria-label="Khoảng ngày tổ chức">
      <input type="hidden" name="m" value="reports" />
      <input type="hidden" name="loai" value={selected} />
      <label className="ops-field">Từ ngày<input type="date" name="tu" defaultValue={from} /></label>
      <label className="ops-field">Đến ngày<input type="date" name="den" defaultValue={to} /></label>
      <div className="admin-report-filter-actions">
        <button type="submit" className="festival-button filled admin-button-refined">Áp dụng</button>
        {(from || to) && <Link className="festival-button outlined admin-button-refined"
          href={`${adminPath}?m=reports&loai=${selected}`}>Xóa bộ lọc</Link>}
      </div>
    </Form>
    {!dates && <p role="alert" className="form-error">Chọn ngày hợp lệ và đặt ngày kết thúc từ ngày bắt đầu trở đi.</p>}
  </>;
  if (!dates) return <Block title="Các báo cáo" icon={Activity}>{filter}</Block>;
  const aggregates=reportData(v,dates);
  const table = reportTable(v, selected, dates,aggregates)!;
  const items = types.map(kind => {
    const params = reportDateParams(dates);
    params.set("loai", kind);
    return { kind, title: reportTitles[kind], preview: `${adminPath}?m=reports&${params}#chi-tiet-bao-cao`,
      download: `${adminPath}/bao-cao/csv?${params}` };
  });
  return <>
    <Block title="Vận hành ngày hội">
      <div className="event-kpis">
        {["Đã điểm danh","Đủ hai bài","Cần hỗ trợ","Đã trả hồ sơ"].map((label,i)=>{
          const value=aggregates.reduce((n,r)=>n+[Number(r.checked),Number(r.complete),Number(r.checked)-Number(r.complete),Number(r.released)][i],0);
          return <div key={label}><small>{label}</small><strong>{value.toLocaleString("vi-VN")}</strong></div>;
        })}
      </div>
    </Block>
    <Block title="Các báo cáo" icon={Activity}>
      <ReportDownloadList filter={filter} key={JSON.stringify(dates)} items={items} active={selected} from={dates.from} to={dates.to} />
    </Block>
    {hasAdminAccess(v) && <>
    <Block title="Sự cố tại điểm tổ chức">
      <OperationForm module="reports" operation="incident" label="Ghi nhận sự cố" showCancel={false}>
        <Select name="site" label="Điểm tổ chức" items={options(publishedSites().filter(site=>!protectedResource(v,"events",String(site.id))))}/>
        <Input name="title" label="Mô tả sự cố, không ghi thông tin cá nhân" maxLength={300}/>
      </OperationForm>
      {rows(`SELECT i.*,s.label FROM ops_incidents i JOIN ops_sites s ON s.id=i.site_id WHERE ${visibleResource(v,"incidents","i.id")} AND ${visibleResource(v,"events","s.id")} ORDER BY CASE WHEN resolved IS NULL THEN 0 ELSE 1 END,created DESC`).map(r=>
        <details key={r.id}><summary>{r.resolved?"Đã xử lý":"Đang mở"} · {r.label} · {r.title}</summary>
          <p>{dateTime.format(Number(r.created))} · {r.resolution || "Chưa có kết quả xử lý"}</p>
          {!r.resolved && ownsResource(v,"incidents",s(r.id)) && <OperationForm module="reports" operation="resolve" record={s(r.id)} label="Đóng sự cố" showCancel={false}>
            <Input name="resolution" label="Kết quả xử lý" maxLength={500}/>
          </OperationForm>}
        </details>)}
    </Block>
    <Block title="Báo cáo sau ngày hội">
      <p className="supporting">Hạn lập báo cáo: 48 giờ sau ngày hội.</p>
      <a href={adminPath+"/bao-cao/csv?sau-hoi=1"}>Tải tất cả báo cáo sau ngày hội (CSV)</a>
      {rows(`SELECT * FROM ops_event_reports WHERE ${visibleResource(v,"events","site_id")} ORDER BY created DESC`).map(r=>{
        const a=JSON.parse(s(r.summary));
        return <p key={r.site_id}>{a.site} · {dateTime.format(Number(r.created))} · {Number(r.created)<=Number(r.deadline)?"Đúng hạn":"Trễ hạn"} · {a.complete}/{a.checked} đủ hai bài · {a.open} sự cố đang mở</p>;
      })}
    </Block>
    </>}
    <Block id="chi-tiet-bao-cao" title={reportTitles[selected]} icon={Activity}>
      <Table key={JSON.stringify([selected, dates])} heads={table.headings} count={table.records.length}>{table.records.map((record,index) => <tr key={index}>
        {record.map((value,column) => <td key={column}>{value === "" || value === null ? "—" : value}</td>)}
      </tr>)}</Table>
    </Block>
  </>;
}
function Audit({v}:{v:Viewer}) {
  const data=rows(`SELECT a.recorded,a.id,a.role,a.action,COALESCE(p.label,a.actor) AS label,
    CASE WHEN ?=0 AND a.action LIKE 'participants.%' THEN NULL ELSE a.target END AS target
    FROM ops_audit a LEFT JOIN ops_staff p ON p.id=a.actor
    WHERE ?=1 OR (a.action NOT LIKE 'schools.%' AND a.role<>'administrator' AND a.actor<>'administrator' AND (p.role IS NULL OR p.role<>'administrator'))
    ORDER BY a.id DESC LIMIT 150`, Number(hasAdminAccess(v)), Number(isAdministrator(v)));
  return <Block title="150 thao tác gần nhất"><Table pageSize={20} heads={["Thời điểm","Người thao tác","Vai trò","Hành động","Bản ghi"]} count={data.length}>
    {data.map(r=><tr key={r.id}><td>{dateTime.format(Number(r.recorded))}</td><td>{r.label}</td><td>{roles[s(r.role) as keyof typeof roles]}</td><td>{r.action}</td><td><code>{r.target ?? "Đã ẩn"}</code></td></tr>)}
  </Table></Block>;
}

export default function Panel({ filters={}, v, module, page, query, category, article, author, report, reportFrom, reportTo, zonesPage, zoneTab, zoneId, addingUnit, addingCategory }: {
  filters?:Record<string,string>; v: Viewer; module: AdminModule; page: number; query?: string; category?: string; article?: string; author?: string; report?: string;
  zonesPage?: boolean; zoneTab?: string; zoneId?: string; addingUnit?: boolean; addingCategory?: boolean; reportFrom?: string; reportTo?: string;
}) {
  if(!canViewAdminModule(v,module)) return null;
  switch(module) {
    case "mentor": return hasAdminAccess(v) ? <MentorPanel viewer={v} filters={filters}/> : null;
    case "events": return <Events v={v}/>;
    case "schools": return zonesPage && isSuperAdmin(v) ? <SchoolZones v={v} zoneTab={zoneTab} zoneId={zoneId} schools={schoolsFor(v)} /> : <Schools v={v} addingUnit={addingUnit} />;
    case "experiences": return <section className="ops-block"><ExperiencePanel v={v} f={filters}/></section>;
    case "tests": return <Tests v={v} filters={filters}/>;
    case "contests": return <Contests v={v}/>;
    case "news-categories": return <NewsCategories v={v} query={query} addingCategory={addingCategory} />;
    case "media": return <MediaLibrary files={libraryFiles(false,v)} manager={hasAdminAccess(v)} editor={isAdministrator(v) ? undefined : v.id} />;
    case "content": return <Content v={v} category={category} article={article} query={query} state={report} />;
    case "news-review": return <NewsReview v={v} article={article} query={query} category={category} author={author} state={report} />;
    case "reports": return !can(v,"reports") ? <PersonalReports viewer={v}/> : <Reports v={v} chosen={report} from={reportFrom} to={reportTo} />;
    case "staff": return <Staff v={v}/>;
    case "participants": {
      const mode = verificationMode();
      const total = countVerified(mode, query,directoryScope(v));
      const pages = Math.max(1, Math.ceil(total / adminListPageSize));
      const currentPage = Number.isSafeInteger(page) ? Math.min(Math.max(page, 1), pages) : 1;
      const entries = total ? listVerified(mode, adminListPageSize, (currentPage - 1) * adminListPageSize, query,directoryScope(v)) : [];
      return <ParticipantDirectory entries={entries.map(entry => ({ ...entry, editable:ownsResource(v,"participants",entry.email) }))} total={total} page={currentPage} pages={pages}
        query={query ?? ""} today={todayInVietnam()} canDelete={isAdministrator(v)} />;
    }
    case "audit": return <Audit v={v}/>;
  }
}

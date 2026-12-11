import { ArrowLeft, ChevronLeft, ChevronRight, ClipboardCheck } from "lucide-react";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { programId } from "@/lib/access-context";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminViewer, canManageProgramAttendance, isAdministrator, programAttendanceList, roles, type ProgramAttendanceView } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { isMailPreview, verificationMode } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import { adminNavigation } from "../../../../admin-navigation";
import AdminWorkspace from "../../../../admin-workspace";
import { adminModuleLinks, Block, managedProgram, moduleTitles, programManagementPath } from "../../../../panels";
import { ProgramAttendanceControl, RefreshProgramAttendance } from "../../../../program-attendance-controls";

export const metadata = { title: "Điểm danh chương trình" };

const columns = ["Người tham gia", "Check-in", "Check-out", "Thao tác"];
const attendanceViews = [
  { value: "all", label: "Tất cả", empty: "Chưa có người tham gia chương trình này." },
  { value: "check-in", label: "Đã check-in", empty: "Chưa có ai check-in." },
  { value: "check-out", label: "Đã check-out", empty: "Chưa có ai check-out." },
] as const;
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const timeLabel = (time: number | null, empty: string) =>
  time === null ? empty : <time dateTime={new Date(time).toISOString()}>{dateTime.format(time)}</time>;

export default async function ProgramAttendancePage({ params, searchParams }: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ tim?: string | string[]; trang?: string | string[]; "trang-thai"?: string | string[] }>;
}) {
  const route = await params;
  const kind = route.kind === "ngay-hoi" ? "events" : route.kind === "cuoc-thi" ? "contests" : undefined;
  const id = programId(route.id);
  if (!kind || !id || !isAdminNetworkAllowed(await headers())) notFound();
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(`${adminPath}?m=${kind}`);
  if (!canManageProgramAttendance(viewer, kind, id)) notFound();
  const program = managedProgram(viewer, kind, id);
  if (!program) notFound();

  const { tim, trang, "trang-thai": status } = await searchParams;
  const view = attendanceViews.find(option => option.value === status) ?? attendanceViews[0];
  const query = typeof tim === "string" ? tim.trim().slice(0, 254) : "";
  const { attendees, totals, page, pages } = programAttendanceList(viewer, kind, id, query,
    typeof trang === "string" ? Number(trang) : 1, verificationMode(), view.value);
  const managementPath = programManagementPath(kind, id);
  const path = managementPath + "/diem-danh";
  const listLink = (status: ProgramAttendanceView, term: string, number = 1) => {
    const params = new URLSearchParams();
    if (status !== "all") params.set("trang-thai", status);
    if (term) params.set("tim", term);
    if (number > 1) params.set("trang", String(number));
    return params.size ? `${path}?${params}` : path;
  };

  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles[kind]} current={kind}
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={adminNavigation[kind].color}>
      <div className="admin-page-intro ops-module-intro">
        <Link className="ops-program-back" href={managementPath}>
          <ArrowLeft size={17} aria-hidden="true" /> Chi tiết chương trình
        </Link>
        <h1>{program.title}</h1>
      </div>
      <Block title="Danh sách điểm danh" icon={ClipboardCheck} action={<RefreshProgramAttendance />}>
        <nav className="ops-attendance-views" aria-label="Trạng thái điểm danh">
          {attendanceViews.map(option => <Link key={option.value} prefetch={false}
            className={`festival-button admin-button-compact ${view.value === option.value ? "filled" : "outlined"}`}
            aria-current={view.value === option.value ? "page" : undefined}
            href={listLink(option.value, query)}>
            {option.label} ({totals[option.value].toLocaleString("vi-VN")})
          </Link>)}
        </nav>
        <form action={path} className="ops-attendance-search">
          {view.value !== "all" && <input type="hidden" name="trang-thai" value={view.value} />}
          <label className="ops-field">Tìm người tham gia
            <input type="search" name="tim" placeholder="Họ tên hoặc email" defaultValue={query} maxLength={254} />
          </label>
          <button type="submit" className="festival-button outlined admin-button-compact">Tìm</button>
          {query && <Link className="festival-button outlined admin-button-compact" href={listLink(view.value, "")}>Xóa tìm kiếm</Link>}
        </form>
        {!program.published && <p className="supporting">Bạn có thể ghi nhận điểm danh sau khi chương trình được công bố và bắt đầu.</p>}
        {attendees.length ? <div className="table-scroll" role="region" aria-label="Bảng điểm danh" tabIndex={0}>
          <table className="ops-response-table" role="table" aria-label="Danh sách điểm danh">
            <thead><tr role="row">{columns.map(column => <th key={column} scope="col" role="columnheader">{column}</th>)}</tr></thead>
            <tbody>{attendees.map(attendee => {
              const { name, email, checkedInAt, checkedOutAt, eligible } = attendee;
              const direction = program.published && eligible && checkedOutAt === null ? (checkedInAt === null ? "in" : "out") : undefined;
              const cells = [
                <span key="person">{name}<br /><span className="supporting">{email}</span></span>,
                timeLabel(checkedInAt, "Chưa check-in"),
                timeLabel(checkedOutAt, "Chưa check-out"),
                <ProgramAttendanceControl key="action" kind={kind} id={id} email={email} name={name} direction={direction} />,
              ];
              return <tr key={email} role="row">{cells.map((cell, i) => <td key={columns[i]} role="cell">
                <span className="ops-response-cell-label" aria-hidden="true">{columns[i]}</span>
                {cell}
              </td>)}</tr>;
            })}</tbody>
          </table>
        </div> : <p className="ops-empty">{query ? "Không tìm thấy người tham gia phù hợp." : view.empty}</p>}
        {pages > 1 && <nav className="admin-pagination" aria-label="Phân trang danh sách điểm danh">
          {page > 1 && <Link prefetch={false} className="festival-button outlined" href={listLink(view.value, query, page - 1)}>
            <ChevronLeft size={16} aria-hidden="true" /> Trang trước
          </Link>}
          <span>Trang {page} / {pages}</span>
          {page < pages && <Link prefetch={false} className="festival-button outlined" href={listLink(view.value, query, page + 1)}>
            Trang sau <ChevronRight size={16} aria-hidden="true" />
          </Link>}
        </nav>}
      </Block>
    </div>
  </AdminWorkspace>;
}

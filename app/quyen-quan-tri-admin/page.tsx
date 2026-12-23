import { workPath, type WorkKind } from "./work-path";

import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { forbidden, redirect } from "next/navigation";
import { ShieldCheck, ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, ClipboardCheck, Plus, Ticket, UsersRound } from "lucide-react";
import { isMailPreview, verificationMode } from "@/lib/mail";
import { adminViewer, workPrograms, audit, can, globalOperator, hasAdminAccess, isAdministrator, reportFor, roles } from "@/lib/admin-operations";
import AdminLoginForm from "./login-form";
import Enrollment from "./owner-enrollment";
import { hasPasswordHash } from "@/lib/password";
import { adminCredentials, ownerUsername, ownerAuthenticator, adminCookieName, countVerified } from "@/lib/store";
import AdminWorkspace from "./admin-workspace";
import SiteLogo from "../site-logo";
import Panel, { adminModuleLinks, canViewAdminModule, moduleTitles } from "./panels";
import { adminNavigation, assessmentCreation, programCreation, type AdminModule } from "./admin-navigation";

export const metadata: Metadata = { title: "Quản trị TechFest" };
const overviewDate = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "full",
});
const numberFormat = new Intl.NumberFormat("vi-VN");
const percentFormat = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });
const shortcutOrder: AdminModule[] = ["events", "contests", "participants", "reports", "news-categories", "content", "media"];
const moduleIntro: Partial<Record<AdminModule, { title?: string; text: string }>> = {
  "my-mentor": { text: "Cập nhật hồ sơ, mở giờ tư vấn và xem người đăng ký với bạn." },
  mentor: { title:"Quản lý đặt lịch Mentor", text:"Quản lý hồ sơ, công bố khung giờ và theo dõi các lịch tư vấn đã đăng ký." },
  events: { title:"Quản lý ngày hội", text:"Soạn, xem trước, duyệt và công bố thông tin ngày hội theo phiên bản." },
  schools: { text:"Quản lý người đại diện, xác nhận đoàn và cấp suất tham gia." },
  tests: { text:"Quản lý bài đánh giá và ghi nhận kết quả của người đã check-in tại điểm tổ chức." },
  contests: { title:"Quản lý cuộc thi", text:"Soạn thể lệ, công bố hạng mục, tiếp nhận hồ sơ và phân công chấm." },
  "news-categories": { text: "Tổ chức danh mục và xem các bài viết trong từng danh mục." },
  content: { text:"Soạn bài, gửi duyệt và theo dõi trạng thái xuất bản." },
  media: { text: "Tải ảnh lên và lấy đường dẫn để chèn vào bài viết." },
  reports: { text:"Xem và tải từng báo cáo theo phạm vi được cấp." },
  staff: { text:"Cấp quyền và quản lý tài khoản nhân sự." },
  audit: { text:"Tra cứu các thay đổi và người thực hiện." },
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ congViec?:string; security?:string; "chuyen-den"?: string; m?: string; trang?: string; q?: string | string[]; muc?: string; bai?: string; loai?: string; them?: string; view?: string; tu?: string; den?: string; "tac-gia"?: string }> }) {
  const session = (await cookies()).get(adminCookieName)?.value;
  const viewer = adminViewer(session);
  const params = await searchParams;
  const showMailPreview = isMailPreview();
  const openMailPreview = showMailPreview && params["chuyen-den"] === "thu-thu";
  if (!viewer) {
    return (
      <main className="admin-login">
        <section className="admin-login-card" aria-labelledby="admin-login-title">
          <div className="admin-login-brand">
            <span role="img" aria-label="NEXTGEN TECHFEST"><SiteLogo onDark /></span>
            <svg className="login-waves" viewBox="0 0 460 104" preserveAspectRatio="none" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="login-spectrum">
                  <stop stopColor="#868bff" stopOpacity="0"/>
                  <stop offset=".48" stopColor="#9f87ff"/>
                  <stop offset=".8" stopColor="#70eaff"/>
                  <stop offset="1" stopColor="#fff"/>
                </linearGradient>
              </defs>
              {Array.from({length:26},(_,i)=><path key={i} stroke="url(#login-spectrum)" opacity={0.24+i*.021}
                d={`M 70 ${120-i*2} C 250 ${170-i*7}, 310 ${-60+i*8}, 480 ${28-i*2}`}/>)}
            </svg>
            <span className="login-shield"><ShieldCheck size={24} aria-hidden/></span>
          </div>
          <div className="admin-login-body">
            {params.security==="updated" && <p>Hãy đăng nhập bằng thông tin mới và mã TOTP tiếp theo, sau đó tạo lại mã dự phòng.</p>}
            <AdminLoginForm preview={openMailPreview}/>
          </div>
        </section>
      </main>
    );
  }

  const mayOpenMailPreview = showMailPreview && isAdministrator(viewer);
  if (openMailPreview && mayOpenMailPreview) redirect(`${adminPath}/thu-thu`);
  if ((params.m === "sites" || params.m === "attendance") && canViewAdminModule(viewer,"events")) {
    redirect(`${adminPath}?m=events`);
  }
  if (!params.m && params.congViec) {
    const match = workPrograms(viewer).find(p => p.kind + "/" + p.id === params.congViec);
    if (!match) redirect(adminPath);
    redirect(workPath(match.kind as WorkKind, String(match.id)));
  }
  const assigned = isAdministrator(viewer) ? [] : workPrograms(viewer);
  const links = adminModuleLinks(viewer, assigned);
  const modules = links.map(({ key }) => key);
  const key = params.m && Object.hasOwn(moduleTitles, params.m) ? params.m as AdminModule : null;
  const fullModule = key && canViewAdminModule(viewer, key);
  const myPrograms = assigned.filter(p => p.kind === key);
  const allowed = !params.m || fullModule || myPrograms.length > 0;
  if (!allowed) {
    audit(viewer,"page.denied",key || "unknown");
    forbidden();
  }
  const verifiedCount = !params.m && hasAdminAccess(viewer) ? countVerified(verificationMode()) : null;
  const totals = !params.m && can(viewer,"reports") ? reportFor(viewer).reduce<{registered:number;checked:number;complete:number}>((sum,row) => ({
    registered: sum.registered + Number(row.registered), checked: sum.checked + Number(row.checked), complete: sum.complete + Number(row.complete),
  }), { registered:0, checked:0, complete:0 }) : null;
  const zonesPage = allowed && key === "schools" && params.view === "vung" && hasAdminAccess(viewer);
  const title = zonesPage ? "Vùng quản lý" : allowed && key ? moduleTitles[key] : "Tổng quan";
  const current = allowed ? key : null;
  const intro = zonesPage ? {title, text:"Tạo vùng, sắp xếp trường và đơn vị, phân công tài khoản phụ trách."} : current==="reports" && !can(viewer,"reports")
    ? { title:"Báo cáo bài viết của tôi", text:"Chọn một trạng thái để xem các bài viết của bạn." }
    : current ? moduleIntro[current] : undefined;
  const { icon: IntroIcon, color } = adminNavigation[current ?? "overview"];
  const creatingUnit = current === "schools" && params.them === "don-vi" && globalOperator(viewer);
  const creatingCategory = current === "news-categories" && params.them === "danh-muc" && globalOperator(viewer);
  if (current === "tests" && params.bai === "tao" && globalOperator(viewer)) redirect(assessmentCreation.href);
  const createAction = zonesPage || !fullModule ? null : current === "mentor" && hasAdminAccess(viewer) ? { label:"Thêm Mentor", href:`${adminPath}/mentor/tao` } :
    (current === "events" || current === "contests") && globalOperator(viewer) ? programCreation[current] :
    current === "schools" && globalOperator(viewer) && !creatingUnit ? { label: "Thêm đơn vị", href: `${adminPath}?m=schools&them=don-vi#them-don-vi` } :
    current === "news-categories" && hasAdminAccess(viewer) && !creatingCategory
      ? { label: "Thêm danh mục", href: `${adminPath}?m=news-categories&them=danh-muc` } :
    current === "tests" && globalOperator(viewer) ? assessmentCreation :
    current === "content" && params.bai !== "tao"
      ? { label: "Tạo bài viết", href: `${adminPath}?m=content${params.muc ? `&muc=${encodeURIComponent(params.muc)}` : ""}&bai=tao` } : null;
  const articleEditorRoute = current === "content" && Boolean(params.bai);
  const shortcuts = [...new Set([...shortcutOrder, ...modules])].filter(module => modules.includes(module)).slice(0, 6);
  const createActions = globalOperator(viewer)
    ? (["events", "contests"] as const).filter(module => modules.includes(module)).map(module => programCreation[module])
    : [];
  const checkInRate = totals && totals.registered > 0 ? totals.checked / totals.registered : null;
  const stats = totals ? [
    { label: "Đã cấp suất", value: totals.registered, unit: "suất", icon: Ticket, color: "blue", module: "schools" },
    { label: "Đã check-in", value: totals.checked, unit: "lượt", icon: ClipboardCheck, color: "mint", module: "events" },
    { label: "Đủ hai bài đánh giá", value: totals.complete, unit: "người", icon: BadgeCheck, color: "violet", module: "tests" },
  ] as const : [];
  return (
    <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={title} current={current}
      links={links} mailPreview={mayOpenMailPreview}>
      {!params.m && isAdministrator(viewer) && !ownerAuthenticator() && (hasPasswordHash(adminCredentials("administrator").passwordHash)
        ? <Enrollment username={ownerUsername}/>
        : <p className="supporting">Cấu hình mật khẩu quản trị trên máy chủ trước khi kích hoạt TOTP.</p>)}
      {!params.m && <section className="admin-page-intro admin-overview-intro" aria-labelledby="admin-overview-title">
        <div className="admin-overview-copy">
          <p className="admin-overview-date"><CalendarDays size={16} aria-hidden="true" />{overviewDate.format(Date.now())}</p>
          <h1 id="admin-overview-title">Tổng quan vận hành</h1>
          <p className="supporting">Theo dõi cấp suất, check-in và đánh giá của TechFest.</p>
        </div>
        {createActions.length > 0 && <div className="admin-overview-actions">
          {createActions.map(({ href, label }, index) => <Link key={href}
            className={index === 0 ? "admin-primary" : "admin-primary admin-overview-secondary"} href={href}>
            <Plus size={17} aria-hidden="true" />{label}
          </Link>)}
        </div>}
      </section>}
      {params.m && current !== "staff" && current !== "participants" && current !== "news-review" && current !== "media" && !articleEditorRoute && <div className="admin-page-intro ops-module-intro" data-color={color}>
        <div className="admin-intro-copy">
          <span className="admin-intro-icon"><IntroIcon size={22} aria-hidden="true" /></span>
          <div><h1>{intro?.title || title}</h1>
            {intro && <p className="supporting">{intro.text}</p>}
          </div>
        </div>
        {current === "mentor" && createAction ? <div className="admin-overview-actions mentor-header-actions">
          <Link className="admin-primary admin-overview-secondary" href={`${adminPath}/mentor/lich-hen`}>
            <CalendarDays size={17} aria-hidden="true"/>Lịch đăng ký
          </Link>
          <Link className="admin-primary" href={createAction.href}>
            <Plus size={17} aria-hidden="true"/>{createAction.label}
          </Link>
        </div> : createAction && <Link className="admin-primary ops-create-link" href={createAction.href}>
          <Plus size={16} aria-hidden="true" />{createAction.label}
        </Link>}
      </div>}
      {params.m && (current ? <div className="admin-panel-body" data-color={color}>
        {!zonesPage && myPrograms.length > 0 && <section className="ops-block work-links">
          <h2>Chương trình được phân công</h2>
          {myPrograms.map(p => <Link key={String(p.id)} href={workPath(p.kind as WorkKind,String(p.id))}>
            <strong>{p.title}</strong>
            <span>{Number(p.mine)} việc cần làm · {Number(p.pending)} chờ duyệt　→</span>
          </Link>)}
        </section>}
        {fullModule && <Panel filters={Object.fromEntries(Object.entries(params).filter(([,value])=>typeof value==="string")) as Record<string,string>} v={viewer} module={current} page={Number(params.trang)} query={typeof params.q === "string" ? params.q.trim().slice(0, 254) : ""}
          category={params.muc} article={params.bai} author={params["tac-gia"]} report={params.loai} reportFrom={params.tu} reportTo={params.den}
          zonesPage={zonesPage} addingUnit={creatingUnit} addingCategory={creatingCategory} />}
      </div> :
        <p className="form-error" role="alert">Bạn không có quyền truy cập phần này.</p>)}
      {stats.length > 0 && <section className="admin-overview-metrics" aria-label="Số liệu vận hành">
        {stats.map(({ label, value, unit, icon: Icon, color, module }) => <article className="admin-overview-metric" key={label} data-color={color}>
          <div className="admin-metric-heading">
            <h2>{label}</h2><span className="admin-metric-icon"><Icon size={21} aria-hidden="true" /></span>
          </div>
          <div className="admin-metric-footer">
            <p><strong>{numberFormat.format(value)}</strong> {unit}</p>
            {canViewAdminModule(viewer, module) && <Link href={`${adminPath}?m=${module}`} aria-label={moduleTitles[module]}>
              Xem chi tiết <ArrowUpRight size={15} aria-hidden="true" />
            </Link>}
          </div>
        </article>)}
      </section>}
      {!params.m && (totals || shortcuts.length > 0) && <div className="admin-overview-panels">
        {totals && <section className="ops-block admin-checkin-panel" aria-labelledby="admin-checkin-title">
          <div className="admin-overview-panel-heading">
            <h2 id="admin-checkin-title" className="ops-block-heading" data-color="mint">
              <span><ClipboardCheck size={19} aria-hidden="true" /></span>Tiến độ check-in
            </h2>
            {can(viewer, "reports") && <Link className="admin-panel-link" href={`${adminPath}?m=reports`}>
              Xem báo cáo <ArrowUpRight size={15} aria-hidden="true" />
            </Link>}
          </div>
          <div className="admin-checkin-result">
            <strong>{checkInRate === null ? "—" : percentFormat.format(checkInRate)}</strong>
            <p>{checkInRate === null ? "Chưa có suất được cấp" : "tỷ lệ check-in theo số suất đã cấp"}</p>
          </div>
          {checkInRate !== null && <meter className="admin-checkin-meter" min={0} max={1}
            value={checkInRate} aria-label="Tỷ lệ check-in theo số suất đã cấp" />}
          <dl className="admin-checkin-counts">
            <div><dt>Đã check-in</dt><dd>{numberFormat.format(totals.checked)}</dd></div>
            <div><dt>Đã cấp suất</dt><dd>{numberFormat.format(totals.registered)}</dd></div>
          </dl>
        </section>}
        {shortcuts.length > 0 && <section className="ops-block admin-shortcuts" aria-labelledby="admin-shortcuts">
          <h2 id="admin-shortcuts" className="ops-block-heading">Lối tắt thường dùng</h2>
          <div className="admin-shortcut-grid">{shortcuts.map(module => {
            const { icon: Icon, color } = adminNavigation[module];
            return <Link key={module} href={`${adminPath}?m=${module}`} data-color={color} className="admin-shortcut">
              <span className="admin-shortcut-icon"><Icon size={18} aria-hidden="true" /></span>
              <strong>{moduleTitles[module]}</strong><ArrowRight size={15} aria-hidden="true" />
            </Link>;
          })}</div>
        </section>}
      </div>}
      {verifiedCount !== null && <section className="ops-block" aria-label="Tài khoản đã xác nhận email">
        <div className="admin-list-heading">
          <div><h2 className="ops-block-heading"><span><UsersRound size={19} aria-hidden="true" /></span>Tài khoản người tham gia</h2>
            <p className="supporting">{numberFormat.format(verifiedCount)} tài khoản đã xác nhận email</p></div>
          <Link className="festival-button outlined" href={`${adminPath}?m=participants`} prefetch={false}>Quản lý tài khoản<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>}
    </AdminWorkspace>
  );
}

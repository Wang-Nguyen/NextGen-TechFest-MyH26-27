import { workPath, type WorkKind } from "./work-path";

import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import AdminBackLink from "./admin-back-link";
import { forbidden, redirect } from "next/navigation";
import { ShieldCheck, ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, ClipboardList, ClipboardCheck, Plus, Ticket, UsersRound } from "lucide-react";
import { isMailPreview, verificationMode } from "@/lib/mail";
import { articleSlug } from "@/lib/article-editorial";
import { rows, directoryScope, adminViewer, workPrograms, audit, can, globalOperator, hasAdminAccess, isSuperAdmin, isAdministrator, reportFor, roles } from "@/lib/admin-operations";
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
const moduleHeadings: Partial<Record<AdminModule, string>> = {
  mentor: "Quản lý đặt lịch Mentor",
  events: "Quản lý ngày hội",
  contests: "Quản lý cuộc thi",
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ congViec?:string; security?:string; "chuyen-den"?: string; m?: string; trang?: string; q?: string | string[]; muc?: string; bai?: string; loai?: string; them?: string; view?: string; zone?: string; tu?: string; den?: string; "tac-gia"?: string }> }) {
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

  const mayOpenMailPreview = showMailPreview && isSuperAdmin(viewer);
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
  if (params.m === "tests" && ("missing" in params || "xp" in params || "xpPage" in params)) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (typeof value === "string") query.set(key, value);
    query.set("m", "experiences");
    redirect(adminPath + "?" + query);
  }
  const scope = viewer.scope ?? (hasAdminAccess(viewer) ? rows("SELECT scope FROM ops_staff WHERE id=?",viewer.id)[0]?.scope : null);
  const assignedLabel = scope ? rows(`SELECT label FROM ops_zones WHERE id=?
    UNION ALL SELECT label FROM ops_schools WHERE id=?
    UNION ALL SELECT label FROM ops_sites WHERE id=? LIMIT 1`,scope,scope,scope)[0]?.label : null;
  const label = String(assignedLabel ?? "");
  const code = articleSlug(label);
  const scopeBadge = label && <span className="admin-scope-badge">{label}{code && " ("+code+")"}</span>;
  const key = params.m && Object.hasOwn(moduleTitles, params.m) ? params.m as AdminModule : null;
  const fullModule = key && canViewAdminModule(viewer, key);
  const myPrograms = assigned.filter(p => p.kind === key);
  const allowed = !params.m || fullModule || myPrograms.length > 0;
  if (!allowed) {
    audit(viewer,"page.denied",key || "unknown");
    forbidden();
  }
  const verifiedCount = !params.m && hasAdminAccess(viewer) ? countVerified(verificationMode(),"",directoryScope(viewer)) : null;
  const totals = !params.m && can(viewer,"reports") ? reportFor(viewer).reduce<{registered:number;checked:number;complete:number}>((sum,row) => ({
    registered: sum.registered + Number(row.registered), checked: sum.checked + Number(row.checked), complete: sum.complete + Number(row.complete),
  }), { registered:0, checked:0, complete:0 }) : null;
  const zonesPage = allowed && key === "schools" && params.view === "vung" && isSuperAdmin(viewer);
  const zoneTab = zonesPage && (params.them === "vung" || params.them === "phan-cong") ? params.them : undefined;
  const title = zoneTab ? "Tạo vùng quản lý" : zonesPage ? "Vùng quản lý" : allowed && key ? moduleTitles[key] : "Tổng quan";
  const current = allowed ? key : null;
  const heading = current === "reports" && !can(viewer,"reports")
    ? "Báo cáo bài viết của tôi" : current && moduleHeadings[current] || title;
  const { icon: IntroIcon, color } = adminNavigation[current ?? "overview"];
  const creatingUnit = current === "schools" && params.them === "don-vi" && can(viewer,"schools");
  const creatingCategory = current === "news-categories" && params.them === "danh-muc" && globalOperator(viewer);
  if (current === "tests" && params.bai === "tao" && globalOperator(viewer)) redirect(assessmentCreation.href);
  const createAction = zonesPage || !fullModule ? null : current === "mentor" && hasAdminAccess(viewer) ? { label:"Thêm Mentor", href:`${adminPath}/mentor/tao` } :
    (current === "events" || current === "contests") && globalOperator(viewer) ? programCreation[current] :
    current === "schools" && can(viewer,"schools") && !creatingUnit ? { label: "Thêm đơn vị", href: `${adminPath}?m=schools&them=don-vi#them-don-vi` } :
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
    <AdminWorkspace name={viewer.name} role={roles[viewer.directoryRole ?? viewer.role]} title={title} current={current}
      links={links} mailPreview={mayOpenMailPreview}>
      {!params.m && viewer.id==="administrator" && !ownerAuthenticator() && (hasPasswordHash(adminCredentials("administrator").passwordHash)
        ? <Enrollment username={ownerUsername}/>
        : <p className="supporting">Cấu hình mật khẩu quản trị trên máy chủ trước khi kích hoạt TOTP.</p>)}
      {!params.m && <section className="admin-page-intro admin-overview-intro" aria-labelledby="admin-overview-title">
        <div className="admin-overview-copy">
          <p className="admin-overview-date"><CalendarDays size={16} aria-hidden="true" />{overviewDate.format(Date.now())}</p>
          <div className="admin-scoped-heading"><h1 id="admin-overview-title">Tổng quan vận hành</h1>{scopeBadge}</div>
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
          <div className="admin-scoped-heading"><h1>{heading}</h1>{scopeBadge}</div>
        </div>
        {zonesPage && !zoneTab && <AdminBackLink href={adminPath+"?m=schools"} destination="danh sách trường và đơn vị" />}
        {current === "tests" ? <div className="admin-overview-actions assessment-header-actions">
          <Link className="admin-primary admin-overview-secondary" href={adminPath+"?m=experiences"}>
            <ClipboardList size={17} aria-hidden/>Hoạt động trải nghiệm
          </Link>
          {createAction && <Link className="admin-primary" href={createAction.href}>
            <Plus size={17} aria-hidden/>{createAction.label}
          </Link>}
        </div> : current === "mentor" && createAction ? <div className="admin-overview-actions mentor-header-actions">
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
          zonesPage={zonesPage} zoneTab={zoneTab} zoneId={params.zone} addingUnit={creatingUnit} addingCategory={creatingCategory} />}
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

import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BadgeCheck, ClipboardCheck, Inbox, Plus, ShieldCheck, Ticket, UsersRound } from "lucide-react";
import { appUrl, isMailPreview, verificationMode } from "@/lib/mail";
import { adminViewer, can, globalOperator, hasAdminAccess, isAdministrator, permissions, reportFor, roles, type Module } from "@/lib/admin-operations";
import { fields } from "@/lib/registration";
import { adminCookieName, listVerified } from "@/lib/store";
import AdminWorkspace from "./admin-workspace";
import SignIn from "./sign-in";
import Panel, { moduleTitles } from "./panels";
import { adminNavigation, programCreation } from "./admin-navigation";

export const metadata: Metadata = { title: "Quản trị TechFest" };
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
});
const overviewDate = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "full",
});
const shortcutOrder: Module[] = ["events", "contests", "participants", "reports"];
const moduleIntro = {
  events: { title:"Quản lý ngày hội", text:"Soạn, xem trước, duyệt và công bố thông tin ngày hội theo phiên bản." },
  sites: { text:"Phân bổ khung giờ và sức chứa theo cụm tại từng điểm tổ chức." },
  schools: { text:"Quản lý đầu mối, xác nhận đoàn và cấp suất tham gia." },
  attendance: { text:"Quét hoặc nhập mã tham gia và theo dõi các suất đã check-in." },
  tests: { text:"Ghi nhận tiến độ, duyệt bộ đề và phát hành hồ sơ năng lực." },
  contests: { title:"Quản lý cuộc thi", text:"Soạn thể lệ, công bố hạng mục, tiếp nhận hồ sơ và phân công chấm." },
  content: { text:"Soạn, gửi duyệt và xuất bản nội dung TechFest." },
  reports: { text:"Đối soát check-in, kết quả đánh giá và tải báo cáo theo phạm vi." },
  staff: { text:"Cấp quyền và quản lý tài khoản nhân sự." },
  audit: { text:"Tra cứu các thay đổi và người thực hiện." },
  participants: { title:"Quản lý tài khoản người tham gia", text:"Thêm tài khoản, cập nhật thông tin và quản lý quyền đăng nhập." },
} satisfies Record<Module, { title?: string; text: string }>;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ "chuyen-den"?: string; m?: string }> }) {
  const session = (await cookies()).get(adminCookieName)?.value;
  const viewer = adminViewer(session);
  const params = await searchParams;
  const showMailPreview = isMailPreview();
  const openMailPreview = showMailPreview && params["chuyen-den"] === "thu-thu";
  if (!viewer) {
    return (
      <main className="admin-login">
        <section className="surface auth-form" data-page-intro>
          <span className="icon-box"><ShieldCheck aria-hidden="true" /></span>
          <h1>Đăng nhập quản trị</h1>
          <p className="supporting">{openMailPreview ? "Đăng nhập để xem hộp thư thử." : "Cổng điều phối và vận hành NEXTGEN TECHFEST."}</p>
          <SignIn openMailPreview={openMailPreview} showOtp={Boolean(process.env.OWNER_USERNAME || process.env.ADMIN_TOTP_SECRET) || appUrl().protocol === "https:"} />
          <p className="auth-footnote"><Link href="/"><ArrowLeft size={16} aria-hidden="true" /> Về trang chủ TechFest</Link></p>
        </section>
      </main>
    );
  }

  const mayOpenMailPreview = showMailPreview && isAdministrator(viewer);
  if (openMailPreview && mayOpenMailPreview) redirect(`${adminPath}/thu-thu`);
  const modules = (Object.keys(moduleTitles) as Module[]).filter(key => can(viewer, key));
  const key = params.m && Object.hasOwn(permissions, params.m) ? params.m as Module : null;
  const allowed = !params.m || (key && can(viewer, key));
  const entries = !params.m && hasAdminAccess(viewer) ? listVerified(verificationMode()) : [];
  const totals = !params.m && can(viewer,"reports") ? reportFor(viewer).reduce<{registered:number;checked:number;complete:number}>((sum,row) => ({
    registered: sum.registered + Number(row.registered), checked: sum.checked + Number(row.checked), complete: sum.complete + Number(row.complete),
  }), { registered:0, checked:0, complete:0 }) : null;
  const title = allowed && key ? moduleTitles[key] : "Tổng quan";
  const current = allowed ? key : null;
  const intro: { title?: string; text: string } | null = current ? moduleIntro[current] : null;
  const { icon: IntroIcon, color } = adminNavigation[current ?? "overview"];
  const createProgram = (current === "events" || current === "contests") && globalOperator(viewer)
    ? programCreation[current]
    : null;
  const shortcuts = [...new Set([...shortcutOrder, ...modules])].filter(module => modules.includes(module)).slice(0, 4);
  const stats = totals ? [
    { label: "Đã cấp suất", value: totals.registered, unit: "suất", icon: Ticket, color: "blue", module: "sites" },
    { label: "Đã check-in", value: totals.checked, unit: "lượt", icon: ClipboardCheck, color: "mint", module: "attendance" },
    { label: "Đủ hai bài đánh giá", value: totals.complete, unit: "người", icon: BadgeCheck, color: "violet", module: "tests" },
  ] as const : [];
  return (
    <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={title} current={current}
      links={modules.map(item => ({ key: item, label: moduleTitles[item] }))} mailPreview={mayOpenMailPreview}>
      {!params.m && <section className="admin-page-intro admin-overview-intro" aria-labelledby="admin-overview-title">
        <div className="admin-overview-copy">
          <p className="admin-overview-date">{overviewDate.format(Date.now())}</p>
          <h1 id="admin-overview-title">Xin chào, <span>{viewer.name}</span>!</h1>
          <p className="supporting">Theo dõi số liệu và truy cập các chức năng vận hành TechFest trong phạm vi được phân công.</p>
        </div>
        {shortcuts.length > 0 && <div className="admin-overview-actions">
          {shortcuts.slice(0, 2).map((module, index) => {
            const { icon: Icon } = adminNavigation[module];
            return <Link key={module} className={index === 0 ? "admin-primary" : "admin-primary admin-overview-secondary"}
              href={`${adminPath}?m=${module}`}><Icon size={18} aria-hidden="true" />{moduleTitles[module]}</Link>;
          })}
        </div>}
      </section>}
      {params.m && current !== "staff" && <div className="admin-page-intro ops-module-intro" data-color={color}>
        <div className="admin-intro-copy">
          <span className="admin-intro-icon"><IntroIcon size={22} aria-hidden="true" /></span>
          <div><h1>{intro?.title || title}</h1>
            {intro && <p className="supporting">{intro.text}</p>}
          </div>
        </div>
        {createProgram && <Link className="admin-primary ops-create-link" href={createProgram.href}>
          <Plus size={16} aria-hidden="true" />{createProgram.label}
        </Link>}
      </div>}
      {params.m && (current ? <div className="admin-panel-body" data-color={color}><Panel v={viewer} module={current} /></div> :
        <p className="form-error" role="alert">Bạn không có quyền truy cập phần này.</p>)}
      {stats.length > 0 && <section className="admin-overview-metrics" aria-label="Số liệu vận hành">
        {stats.map(({ label, value, unit, icon: Icon, color, module }) => <article className="admin-overview-metric" key={label} data-color={color}>
          <div className="admin-metric-heading">
            <h2>{label}</h2><span className="admin-metric-icon"><Icon size={21} aria-hidden="true" /></span>
          </div>
          <div className="admin-metric-footer">
            <p><strong>{value.toLocaleString("vi-VN")}</strong> {unit}</p>
            {can(viewer, module) && <Link href={`${adminPath}?m=${module}`} aria-label={moduleTitles[module]}>
              Quản lý <ArrowUpRight size={15} aria-hidden="true" />
            </Link>}
          </div>
        </article>)}
      </section>}
      {!params.m && shortcuts.length > 0 && <section className="ops-block admin-shortcuts" aria-labelledby="admin-shortcuts">
        <h2 id="admin-shortcuts">Lối tắt thường dùng</h2>
        <div className="admin-shortcut-grid">{shortcuts.map(module => {
          const { icon: Icon, color } = adminNavigation[module];
          return <Link key={module} href={`${adminPath}?m=${module}`} data-color={color} className="admin-shortcut">
            <Icon size={21} aria-hidden="true" />
            <strong>{moduleTitles[module]}</strong>
          </Link>;
        })}</div>
      </section>}
      {!params.m && hasAdminAccess(viewer) && <section className="ops-block" aria-label="Tài khoản đã xác nhận email">
        <div className="admin-list-heading">
          <div><h2 className="ops-block-heading"><span><UsersRound size={19} aria-hidden="true" /></span>Danh sách đăng ký</h2>
            <p className="supporting">{entries.length.toLocaleString("vi-VN")} tài khoản đã xác nhận email</p></div>
          <Link className="festival-button outlined" href={`${adminPath}?m=participants`}>Quản lý tài khoản<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
        {entries.length === 0 ? <div className="ops-empty"><Inbox size={22} aria-hidden="true" /><p>Chưa có tài khoản nào xác nhận email.</p></div> : (
          <div className="table-scroll" role="region" aria-label="Danh sách đăng ký" tabIndex={0}>
            <table>
              <thead><tr>
                {fields.map(({ name, label }) => <th scope="col" key={name}>{name === "birthDate" ? "Ngày sinh" : label}</th>)}
                <th scope="col">Xác nhận lúc</th>
              </tr></thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.email}>
                    {fields.map(({ name }) => (
                      <td key={name}>{name === "birthDate" ? entry.birthDate.split("-").reverse().join("/") : entry[name] || "—"}</td>
                    ))}
                    <td>{dateTime.format(entry.verifiedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>}
    </AdminWorkspace>
  );
}

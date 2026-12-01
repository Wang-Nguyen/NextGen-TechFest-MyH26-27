import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BadgeCheck, ClipboardCheck, Inbox, ShieldCheck, Ticket, UsersRound } from "lucide-react";
import { appUrl, isMailPreview, verificationMode } from "@/lib/mail";
import { adminViewer, can, hasAdminAccess, isAdministrator, permissions, reportFor, roles, type Module } from "@/lib/admin-operations";
import { fields } from "@/lib/registration";
import { adminCookieName, listVerified } from "@/lib/store";
import AdminWorkspace from "./admin-workspace";
import SignIn from "./sign-in";
import Panel, { moduleTitles } from "./panels";
import { adminNavigation } from "./admin-navigation";

export const metadata: Metadata = { title: "Quản trị TechFest" };
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
});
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
  if (openMailPreview && mayOpenMailPreview) redirect("/admin/thu-thu");
  const modules = (Object.keys(moduleTitles) as Module[]).filter(key => can(viewer, key));
  const key = params.m && Object.hasOwn(permissions, params.m) ? params.m as Module : null;
  const allowed = !params.m || (key && can(viewer, key));
  const entries = !params.m && hasAdminAccess(viewer) ? listVerified(verificationMode()) : [];
  const totals = !params.m && can(viewer,"reports") ? reportFor(viewer).reduce<{registered:number;checked:number;complete:number}>((sum,row) => ({
    registered: sum.registered + Number(row.registered), checked: sum.checked + Number(row.checked), complete: sum.complete + Number(row.complete),
  }), { registered:0, checked:0, complete:0 }) : null;
  const title = allowed && key ? moduleTitles[key] : "Tổng quan";
  const current = allowed ? key : null;
  const intro: { title?: string; text: string } = current ? moduleIntro[current] :
    { text:"Theo dõi số liệu vận hành trong phạm vi được phân công." };
  const { icon: IntroIcon, color } = adminNavigation[current ?? "overview"];
  return (
    <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={title} current={current}
      links={modules.map(item => ({ key: item, label: moduleTitles[item] }))} mailPreview={mayOpenMailPreview}>
      {current !== "staff" && <div className={current ? "admin-page-intro ops-module-intro" : "admin-page-intro ops-module-intro admin-overview-intro"} data-color={color}>
        <div className="admin-intro-copy">
          <span className="admin-intro-icon"><IntroIcon size={22} aria-hidden="true" /></span>
          <div><h1>{allowed && key ? intro.title || title : "Quản trị TechFest"}</h1>
            {allowed && <p className="supporting">{intro.text}</p>}
          </div>
        </div>
      </div>}
      {params.m && (current ? <div className="admin-panel-body" data-color={color}><Panel v={viewer} module={current} /></div> :
        <p className="form-error" role="alert">Bạn không có quyền truy cập phần này.</p>)}
      {totals && <dl className="ops-metrics admin-overview-metrics">
        {[
          { label:"Đã cấp suất", value:totals.registered, icon:Ticket, color:"blue" },
          { label:"Đã check-in", value:totals.checked, icon:ClipboardCheck, color:"mint" },
          { label:"Đủ hai bài đánh giá", value:totals.complete, icon:BadgeCheck, color:"violet" },
        ].map(({ label, value, icon: Icon, color }) => <div key={label} data-color={color}>
          <Icon size={22} aria-hidden="true" /><div><dt>{label}</dt><dd>{value.toLocaleString("vi-VN")}</dd></div>
        </div>)}
      </dl>}
      {!params.m && <section className="ops-block admin-shortcuts" aria-labelledby="admin-shortcuts">
        <h2 id="admin-shortcuts">Truy cập nhanh</h2>
        <div className="admin-shortcut-grid">{modules.map(module => {
          const { icon: Icon, color } = adminNavigation[module];
          return <Link key={module} href={`/admin?m=${module}`} data-color={color} className="admin-shortcut">
            <span className="admin-topbar-icon"><Icon aria-hidden="true" /></span>
            <strong>{moduleTitles[module]}</strong>
            <ArrowUpRight className="admin-shortcut-arrow" size={16} aria-hidden="true" />
          </Link>;
        })}</div>
      </section>}
      {!params.m && hasAdminAccess(viewer) && <section className="ops-block" aria-label="Tài khoản đã xác nhận email">
        <div className="admin-list-heading">
          <div><h2 className="ops-block-heading"><span><UsersRound size={19} aria-hidden="true" /></span>Danh sách đăng ký</h2>
            <p className="supporting">{entries.length.toLocaleString("vi-VN")} tài khoản đã xác nhận email</p></div>
          <Link className="festival-button outlined" href="/admin?m=participants">Quản lý tài khoản<ArrowUpRight size={16} aria-hidden="true" /></Link>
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

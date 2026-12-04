import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Inbox, RefreshCw } from "lucide-react";
import { adminViewer, can, isAdministrator, roles, type Module } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { listMailPreviews } from "@/lib/mail-preview";
import { adminCookieName } from "@/lib/store";
import AdminWorkspace from "../admin-workspace";
import { moduleTitles } from "../panels";

export const metadata: Metadata = { title: "Hộp thư thử" };
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
});

export default async function MailPreviewPage() {
  if (!isMailPreview()) notFound();
  const session = (await cookies()).get(adminCookieName)?.value;
  const viewer = adminViewer(session);
  if (!viewer) redirect(`${adminPath}?chuyen-den=thu-thu`);
  if (!isAdministrator(viewer)) redirect(adminPath);
  const links = (Object.keys(moduleTitles) as Module[]).filter(key => can(viewer, key)).map(key => ({ key, label: moduleTitles[key] }));

  const messages = await listMailPreviews();
  const now = Date.now();
  return (
    <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title="Hộp thư thử" current="mail" links={links} mailPreview>
      <div className="admin-page-intro ops-module-intro" data-color="mint">
        <div className="admin-intro-copy">
          <span className="admin-intro-icon"><Inbox size={22} aria-hidden="true" /></span>
          <div><h1>Hộp thư thử</h1>
            <p className="supporting">30 thư xác nhận gần nhất được tạo khi chạy thử trên máy này.</p>
          </div>
        </div>
        <a className="admin-primary" href={`${adminPath}/thu-thu`}><RefreshCw size={16} aria-hidden="true" />Tải lại hộp thư</a>
      </div>
      <section className="admin-directory-panel" aria-label="Thư xác nhận gửi thử">
        {messages.length === 0 ? <p className="admin-directory-empty">Chưa có thư thử. Hãy gửi form đăng ký để tạo thư xác nhận.</p> : (
          <div className="table-scroll" role="region" aria-label="Danh sách thư thử" tabIndex={0}>
            <table className="admin-directory-table">
              <thead><tr>
                <th scope="col">Người nhận</th>
                <th scope="col">Tiêu đề</th>
                <th scope="col">Thời điểm</th>
                <th scope="col">Liên kết</th>
              </tr></thead>
              <tbody>
                {messages.map(message => (
                  <tr key={message.id}>
                    <td>{message.email}</td>
                    <td>{message.subject}</td>
                    <td>{dateTime.format(message.sentAt)}</td>
                    <td>{message.expiresAt <= now ? "Đã hết hạn" : (
                      <a className="button secondary" href={message.href}>Mở liên kết xác nhận</a>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminWorkspace>
  );
}

import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ArrowUpRight, Inbox, RefreshCw } from "lucide-react";
import { adminViewer, isSuperAdmin, viewerRoleLabel } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { listMailPreviews } from "@/lib/mail-preview";
import { adminCookieName } from "@/lib/store";
import AdminWorkspace from "../admin-workspace";
import { adminModuleLinks } from "../panels";
import { PaginatedTable } from "../paginated-list";

export const metadata: Metadata = { title: "Hộp thư thử" };
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
});

export default async function MailPreviewPage() {
  if (!isMailPreview()) notFound();
  const session = (await cookies()).get(adminCookieName)?.value;
  const viewer = adminViewer(session);
  if (!viewer) redirect(`${adminPath}?chuyen-den=thu-thu`);
  if (!isSuperAdmin(viewer)) redirect(adminPath);

  const messages = await listMailPreviews();
  const now = Date.now();
  return (
    <AdminWorkspace name={viewer.name} role={viewerRoleLabel(viewer)} title="Hộp thư thử" current="mail" links={adminModuleLinks(viewer)} mailPreview>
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
          <PaginatedTable label="Danh sách thư thử" tableClassName="admin-directory-table" headers={<tr>
                <th scope="col">Người nhận</th>
                <th scope="col">Tiêu đề</th>
                <th scope="col">Thời điểm</th>
                <th scope="col">Liên kết</th>
              </tr>}>
                {messages.map(message => (
                  <tr key={message.id}>
                    <td>{message.email}</td>
                    <td>{message.subject}</td>
                    <td>{dateTime.format(message.sentAt)}</td>
                    <td>{message.expiresAt <= now ? "Đã hết hạn" : (
                      <a className="festival-button outlined admin-button-refined" href={message.href}>
                        <ArrowUpRight size={16} aria-hidden="true" /> Mở liên kết xác nhận
                      </a>
                    )}</td>
                  </tr>
                ))}
          </PaginatedTable>
        )}
      </section>
    </AdminWorkspace>
  );
}

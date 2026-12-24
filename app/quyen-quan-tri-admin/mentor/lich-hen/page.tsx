import AdminBackLink from "../../admin-back-link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarCheck, Download, Inbox } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { mentorSlots, slotTime } from "@/lib/booking";
import { adminModuleLinks, moduleTitles } from "../../panels";
import { isAdministrator, roles } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import AdminWorkspace from "../../admin-workspace";
import { operator } from "../access";
import "../mentor.css";

export const metadata: Metadata = { title: "Lịch hẹn Mentor" };

export default async function MentorBookingsPage() {
  const viewer = await operator();
  if (!viewer) redirect(`${adminPath}?m=mentor`);
  const bookings = mentorSlots(undefined,viewer).filter(slot => slot.participant);
  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles.mentor} current="mentor"
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="mentor-route" data-color="violet">
      <header className="mentor-route-heading">
        <AdminBackLink href={`${adminPath}?m=mentor`} destination="quản lý Mentor" />
        <div className="mentor-route-title">
          <span className="mentor-route-icon"><CalendarCheck size={22} aria-hidden="true"/></span>
          <div><h1>Lịch đăng ký Mentor</h1><p>Theo dõi thông tin liên hệ và địa điểm của các buổi tư vấn.</p></div>
          <a className="admin-primary" href={`${adminPath}/mentor/xlsx`}><Download size={17} aria-hidden="true"/>Xuất Excel</a>
        </div>
      </header>
      <section className="mentor-section">
        <div className="mentor-section-heading">
          <div><h2>{bookings.length} lịch hẹn</h2><p>{bookings.filter(slot=>slot.consultation!=="done").length} lịch chưa ghi nhận tư vấn.</p></div>
        </div>
        {!bookings.length ? <div className="mentor-empty">
          <span className="mentor-empty-icon"><Inbox size={23} aria-hidden="true"/></span>
          <div><strong>Chưa có lịch hẹn nào</strong><p>Lịch đặt mới sẽ xuất hiện tại đây.</p></div>
        </div> : <div className="mentor-booking-table-scroll" role="region" aria-label="Danh sách lịch hẹn Mentor" tabIndex={0}>
          <table className="mentor-booking-table">
            <thead><tr>{["Thời gian","Mentor","Người đặt","Email","Điện thoại","Địa điểm","Trạng thái"].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{bookings.map(slot=><tr key={slot.id}>
              <td><strong>{slotTime(slot)}</strong></td>
              <td>{slot.name}</td>
              <td>{slot.last_name} {slot.first_name}</td>
              <td><a href={`mailto:${encodeURIComponent(String(slot.participant))}`}>{slot.participant}</a></td>
              <td>{slot.phone || "—"}</td>
              <td>{slot.venue}</td><td>{slot.consultation==="done"?"Đã tư vấn":slot.consultation?"Đã xác nhận":"Chờ xác nhận"}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      </section>
    </div>
  </AdminWorkspace>;
}

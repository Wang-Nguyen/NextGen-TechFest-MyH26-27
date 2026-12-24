import Image from "next/image";
import Link from "next/link";
import { Eye, Pencil, CalendarCheck, CalendarPlus, UserRound, UsersRound } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { mentorList, mentorSlots } from "@/lib/booking";
import { DeleteMentor } from "./delete-mentor";
import "./mentor.css";

export default function MentorPanel({ filters, viewer }: { viewer: import("@/lib/admin-operations").Viewer; filters: Record<string, string> }) {
  const mentors = mentorList(viewer);
  const slots = mentorSlots(undefined,viewer);
  const booked = slots.filter(slot => slot.participant);
  const visible = mentors.filter(mentor => mentor.visible);
  return <div className="mentor-admin">
    {filters.result && <p className={`mentor-notice${filters.result === "delete-failed" ? " is-error" : ""}`} role="status">
       {filters.result === "deleted" ? "Đã xóa hồ sơ Mentor và các khung giờ trống." :
        filters.result === "delete-failed" ? "Không thể xóa hồ sơ. Kiểm tra lại lịch đăng ký hoặc ẩn hồ sơ trong mục sửa." :
        filters.result === "ok" ? "Đã lưu thay đổi." :
        filters.result === "photo" ? "Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB." :
          "Chưa lưu được. Kiểm tra thông tin, giờ bắt đầu, giờ kết thúc và các lịch đã có."}
    </p>}
    <section className="mentor-overview" aria-label="Tổng quan lịch Mentor">
      <article><span className="mentor-stat-icon"><UserRound size={19} aria-hidden="true" /></span><div><strong>{mentors.length}</strong><span>Mentor</span></div></article>
      <article><span className="mentor-stat-icon"><CalendarPlus size={19} aria-hidden="true" /></span><div><strong>{visible.length}</strong><span>Đang hiển thị</span></div></article>
      <article><span className="mentor-stat-icon"><CalendarCheck size={19} aria-hidden="true" /></span><div><strong>{booked.length}</strong><span>Lịch đã đặt</span></div></article>
    </section>

    <section className="mentor-section">
      <header className="mentor-section-heading">
        <div><h2>Danh sách Mentor</h2><p>Quản lý hồ sơ và khung giờ tư vấn đã công bố.</p></div>
      </header>
      {!mentors.length ? <div className="mentor-empty">
        <span className="mentor-empty-icon"><UsersRound size={23} aria-hidden="true" /></span>
        <div><strong>Chưa có Mentor nào</strong><p>Dùng nút “Thêm Mentor” phía trên để tạo hồ sơ đầu tiên.</p></div>
      </div> : <div className="mentor-booking-table-scroll" role="region" aria-label="Danh sách Mentor" tabIndex={0}>
        <table className="mentor-booking-table mentor-list">
          <thead><tr>
            {["Mentor", "Chuyên môn", "Trạng thái", "Giờ trống", "Đã đặt", "Thao tác"].map(label =>
              <th key={label} scope="col">{label}</th>)}
          </tr></thead>
          <tbody>{mentors.map(mentor => {
            const id = String(mentor.id);
            const path = `${adminPath}/mentor/${encodeURIComponent(id)}`;
            const own = slots.filter(slot => slot.mentor === mentor.id);
            const reserved = own.filter(slot => slot.participant).length;
            return <tr key={id}>
              <td><div className="mentor-identity">
                <Image src={`${path}/anh`} alt="" width={38} height={38} unoptimized/>
                <strong>{mentor.name}</strong>
              </div></td>
              <td>{mentor.specialty}</td>
              <td><span className="admin-status" data-active={!!mentor.visible}>{mentor.visible ? "Đang hiển thị" : "Đã ẩn"}</span></td>
              <td>{own.filter(slot => slot.is_open).length}</td>
              <td>{reserved}</td>
              <td><div className="mentor-row-actions">
                <Link href={`${path}?view=1`} title="Xem hồ sơ" aria-label={`Xem ${mentor.name}`}><Eye size={17}/></Link>
                {!!mentor.editable && <><Link href={path} title="Sửa hồ sơ và lịch" aria-label={`Sửa ${mentor.name}`}><Pencil size={16}/></Link>
                <DeleteMentor id={id} name={String(mentor.name)} booked={reserved > 0}/></>}
              </div></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
    </section>
  </div>;
}

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarCheck, CalendarPlus, UserRound, UsersRound } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { mentorList, mentorSlots } from "@/lib/booking";
import { save } from "./actions";
import "./mentor.css";

export default function MentorPanel({ filters }: { filters: Record<string, string> }) {
  const mentors = mentorList();
  const slots = mentorSlots();
  const booked = slots.filter(slot => slot.participant);
  const visible = mentors.filter(mentor => mentor.visible);
  return <div className="mentor-admin">
    {filters.result && <p className="mentor-notice" role="status">
      {filters.result === "ok" ? "Đã lưu thay đổi." :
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
      </div> : <div className="mentor-card-grid">
        {mentors.map(mentor => {
          const ownSlots = slots.filter(slot => slot.mentor === mentor.id);
          const openSlots = ownSlots.filter(slot => !slot.participant);
          const detailPath = `${adminPath}/mentor/${encodeURIComponent(String(mentor.id))}`;
          return <article className="mentor-card" key={mentor.id}>
            <div className="mentor-card-main">
              <Image className="mentor-admin-photo" src={`/dat-lich/anh/${encodeURIComponent(String(mentor.id))}`}
                alt={`Ảnh Mentor ${mentor.name}`} width={72} height={72} unoptimized/>
              <div className="mentor-card-copy">
                <span className={`mentor-status${mentor.visible ? " is-visible" : ""}`}>
                  <i aria-hidden="true"/>{mentor.visible ? "Đang hiển thị" : "Đã ẩn"}
                </span>
                <h3>{mentor.name}</h3>
                <p>{mentor.specialty}</p>
              </div>
            </div>
            <p className="mentor-card-bio">{mentor.bio}</p>
            <div className="mentor-card-meta">
              <span>{openSlots.length} giờ trống</span><span>{ownSlots.length - openSlots.length} đã đặt</span>
            </div>
            <footer>
              <Link className="mentor-card-link" href={detailPath}>Quản lý hồ sơ & lịch <ArrowRight size={16} aria-hidden="true"/></Link>
              <form action={save}>
                <input type="hidden" name="id" value={String(mentor.id)}/>
                <input type="hidden" name="returnTo" value={detailPath}/>
                <button className="mentor-visibility-button" name="action" value={mentor.visible ? "hide" : "show"}>
                  {mentor.visible ? "Ẩn hồ sơ" : "Hiện hồ sơ"}
                </button>
              </form>
            </footer>
          </article>;
        })}
      </div>}
    </section>

    <section className="mentor-bookings-teaser">
      <span className="mentor-bookings-icon"><CalendarCheck size={22} aria-hidden="true"/></span>
      <div><h2>Lịch hẹn đã đăng ký</h2><p>{booked.length ? `${booked.length} lịch hẹn cần theo dõi.` : "Chưa có người tham gia đặt lịch."}</p></div>
      <Link className="festival-button outlined" href={`${adminPath}/mentor/lich-hen`}>
        Xem danh sách<ArrowRight size={16} aria-hidden="true"/>
      </Link>
    </section>
  </div>;
}

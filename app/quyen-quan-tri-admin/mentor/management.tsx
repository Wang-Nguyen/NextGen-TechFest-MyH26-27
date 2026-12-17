import { CalendarPlus, MapPin, Trash2 } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { mentorList, mentorSlots, slotTime } from "@/lib/booking";
import { todayInVietnam } from "@/lib/registration";
import { save } from "./actions";
import "./mentor.css";

export function MentorProfileForm({ mentor }: { mentor?: ReturnType<typeof mentorList>[number] }) {
  const returnTo = mentor ? `${adminPath}/mentor/${encodeURIComponent(String(mentor.id))}` : `${adminPath}/mentor/tao`;
  return <form action={save} className="mentor-form">
    {mentor && <input type="hidden" name="id" value={String(mentor.id)}/>}
    <input type="hidden" name="returnTo" value={returnTo}/>
    <label>Họ tên Mentor<input required name="name" maxLength={100} defaultValue={String(mentor?.name ?? "")} autoComplete="name"/></label>
    <label>Chuyên môn<input required name="specialty" maxLength={150} defaultValue={String(mentor?.specialty ?? "")} placeholder="Ví dụ: Khởi nghiệp, AI, thiết kế"/></label>
    <label className="mentor-field-wide">Giới thiệu<textarea required name="bio" maxLength={1500} rows={5}
      defaultValue={String(mentor?.bio ?? "")} placeholder="Chia sẻ kinh nghiệm và nội dung Mentor có thể tư vấn."/></label>
    <label className="mentor-field-wide">Ảnh chân dung {mentor && <span className="mentor-label-note">(không chọn ảnh mới nếu muốn giữ ảnh hiện tại)</span>}
      <input type="file" name="photo" required={!mentor} accept="image/jpeg,image/webp,image/png"/>
    </label>
    <button className="admin-primary" name="action" value={mentor ? "edit" : "create"}>{mentor ? "Lưu hồ sơ" : "Tạo hồ sơ Mentor"}</button>
  </form>;
}

export function MentorScheduleManager({ mentorId }: { mentorId: string }) {
  const slots = mentorSlots().filter(slot => slot.mentor === mentorId);
  const returnTo = `${adminPath}/mentor/${encodeURIComponent(mentorId)}`;
  return <>
    <section className="mentor-section">
      <div className="mentor-section-heading"><div><h2>Thêm khung giờ</h2><p>Giờ nhập và hiển thị theo múi giờ Việt Nam.</p></div></div>
      <form action={save} className="mentor-form mentor-slot-form">
        <input type="hidden" name="id" value={mentorId}/>
        <input type="hidden" name="returnTo" value={returnTo}/>
        <label>Ngày tư vấn<input type="date" name="day" required min={todayInVietnam()}/></label>
        <label>Bắt đầu<input type="time" name="start" required/></label>
        <label>Kết thúc<input type="time" name="end" required/></label>
        <label>Địa điểm<input name="venue" required maxLength={300} placeholder="Phòng, khu vực hoặc hình thức tư vấn"/></label>
        <button className="admin-primary" name="action" value="slot"><CalendarPlus size={17} aria-hidden="true"/>Thêm giờ trống</button>
      </form>
    </section>
    <section className="mentor-section">
      <div className="mentor-section-heading"><div><h2>Khung giờ đã tạo</h2><p>{slots.length} khung giờ · Không thể xóa khung giờ đã được đặt.</p></div></div>
      {!slots.length ? <p className="mentor-section-empty">Chưa có khung giờ nào. Thêm giờ tư vấn để người tham gia có thể đặt lịch.</p> :
        <div className="mentor-slot-list">{slots.map(slot => <article className="mentor-slot-row" key={slot.id}>
          <div className="mentor-slot-time"><strong>{slotTime(slot)}</strong><span><MapPin size={14} aria-hidden="true"/>{slot.venue}</span></div>
          {slot.participant ? <span className="mentor-booked-tag">Đã đặt · {slot.first_name} {slot.last_name}</span> :
            <form action={save}>
              <input type="hidden" name="id" value={String(slot.id)}/>
              <input type="hidden" name="returnTo" value={returnTo}/>
              <button className="mentor-delete-button" name="action" value="remove"><Trash2 size={15} aria-hidden="true"/>Xóa giờ</button>
            </form>}
        </article>)}</div>}
    </section>
  </>;
}

export function MentorStatusForm({ mentor }: { mentor: ReturnType<typeof mentorList>[number] }) {
  return <form action={save}>
    <input type="hidden" name="id" value={String(mentor.id)}/>
    <input type="hidden" name="returnTo" value={`${adminPath}/mentor/${encodeURIComponent(String(mentor.id))}`}/>
    <button className="festival-button outlined" name="action" value={mentor.visible ? "hide" : "show"}>
      {mentor.visible ? "Ẩn hồ sơ công khai" : "Hiện hồ sơ công khai"}
    </button>
  </form>;
}

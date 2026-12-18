import { ArrowLeft, CalendarPlus, CalendarDays, Eye, EyeOff, MapPin, Save, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import Portrait from "./portrait";
import { adminPath } from "@/lib/admin-path";
import { mentorList, mentorSlots, slotTime } from "@/lib/booking";
import { todayInVietnam } from "@/lib/registration";
import { save } from "./actions";
import "./mentor.css";

export function MentorProfileForm({ mentor }: { mentor?: ReturnType<typeof mentorList>[number] }) {
  const returnTo = mentor ? `${adminPath}/mentor/${encodeURIComponent(String(mentor.id))}` : `${adminPath}/mentor/tao`;
  return <form action={save} className="mentor-form mentor-profile-form" data-confirm-save={mentor ? "Lưu hồ sơ Mentor" : "Tạo hồ sơ Mentor"}>
    {mentor && <input type="hidden" name="id" value={String(mentor.id)}/>}
    <input type="hidden" name="returnTo" value={returnTo}/>
    <Portrait current={mentor ? returnTo + "/anh" : undefined}/>
    <div className="mentor-profile-fields">
    <label>Họ tên Mentor<input required name="name" maxLength={100} defaultValue={String(mentor?.name ?? "")} autoComplete="name"/></label>
    <label>Chuyên môn<input required name="specialty" maxLength={150} defaultValue={String(mentor?.specialty ?? "")} placeholder="Ví dụ: Khởi nghiệp, AI, thiết kế"/></label>
    <label className="mentor-field-wide">Giới thiệu<textarea required name="bio" maxLength={1500} rows={5}
      defaultValue={String(mentor?.bio ?? "")} placeholder="Chia sẻ kinh nghiệm và nội dung Mentor có thể tư vấn."/></label>
    </div>
    <div className="mentor-form-actions">
      <Link className="festival-button outlined admin-button-refined ops-back-action" href={mentor ? returnTo + "?view=1" : adminPath + "?m=mentor"}>
        <ArrowLeft size={16} aria-hidden/>Trở lại
      </Link>
      <button className="admin-primary" name="action" value={mentor ? "edit" : "create"}>
        {mentor ? <Save size={17} aria-hidden/> : <UserPlus size={17} aria-hidden/>}
        {mentor ? "Lưu hồ sơ" : "Tạo hồ sơ Mentor"}
      </button>
    </div>
  </form>;
}

export function MentorScheduleManager({ mentorId }: { mentorId: string }) {
  const slots = mentorSlots().filter(slot => slot.mentor === mentorId);
  const returnTo = `${adminPath}/mentor/${encodeURIComponent(mentorId)}`;
  return <>
    <section className="mentor-section" id="them-gio">
      <div className="mentor-section-heading"><div><h2><CalendarPlus size={19}/>Thêm khung giờ</h2><p>Giờ Việt Nam (GMT+7)</p></div></div>
      <form action={save} className="mentor-form mentor-slot-form" data-confirm-save="Thêm khung giờ tư vấn">
        <input type="hidden" name="id" value={mentorId}/>
        <input type="hidden" name="returnTo" value={returnTo}/>
        <label>Ngày tư vấn<input type="date" name="day" required min={todayInVietnam()}/></label>
        <label>Bắt đầu<input type="time" name="start" required/></label>
        <label>Kết thúc<input type="time" name="end" required/></label>
        <label>Địa điểm<input name="venue" required maxLength={300} placeholder="Phòng, khu vực hoặc hình thức tư vấn"/></label>
        <div className="mentor-form-actions">
          <button type="reset" className="festival-button outlined admin-button-refined ops-back-action"><ArrowLeft size={16} aria-hidden/>Hủy</button>
          <button className="admin-primary" name="action" value="slot"><CalendarPlus size={17} aria-hidden="true"/>Thêm giờ trống</button>
        </div>
      </form>
    </section>
    <section className="mentor-section">
      <div className="mentor-section-heading"><div><h2><CalendarDays size={19}/>Khung giờ đã tạo ({slots.length})</h2>{!!slots.length && <p>Chỉ có thể xóa khung giờ chưa được đặt.</p>}</div></div>
      {!slots.length ? <p className="mentor-section-empty"><CalendarDays size={20}/>Chưa có lịch. Dùng biểu mẫu phía trên để thêm giờ tư vấn.</p> :
        <div className="mentor-slot-list">{slots.map(slot => <article className="mentor-slot-row" key={slot.id}>
          <div className="mentor-slot-time"><strong>{slotTime(slot)}</strong><span><MapPin size={14} aria-hidden="true"/>{slot.venue}</span></div>
          {slot.participant ? <span className="mentor-booked-tag">Đã đặt · {slot.first_name} {slot.last_name}</span> :
            <form action={save}>
              <input type="hidden" name="id" value={String(slot.id)}/>
              <input type="hidden" name="returnTo" value={returnTo}/>
              <button className="mentor-delete-button" name="action" value="remove" data-confirm-save="Xóa khung giờ" data-confirm-delete=""
                data-confirm-message={`Xóa khung giờ ${slotTime(slot)} tại ${slot.venue}?`}><Trash2 size={15} aria-hidden="true"/>Xóa giờ</button>
            </form>}
        </article>)}</div>}
    </section>
  </>;
}

export function MentorStatusForm({ mentor }: { mentor: ReturnType<typeof mentorList>[number] }) {
  return <form action={save}>
    <input type="hidden" name="id" value={String(mentor.id)}/>
    <input type="hidden" name="returnTo" value={`${adminPath}/mentor/${encodeURIComponent(String(mentor.id))}`}/>
    <button className="festival-button outlined admin-button-refined" name="action" value={mentor.visible ? "hide" : "show"}
      data-confirm-save={mentor.visible ? "Ẩn hồ sơ" : "Hiện hồ sơ"} data-confirm-label="Xác nhận"
      data-confirm-message={mentor.visible ? "Mentor sẽ không còn hiển thị trên trang đặt lịch." : "Hồ sơ sẽ hiển thị trên trang đặt lịch."}>
      {mentor.visible ? <EyeOff size={16} aria-hidden/> : <Eye size={16} aria-hidden/>}
      {mentor.visible ? "Ẩn hồ sơ công khai" : "Hiện hồ sơ công khai"}
    </button>
  </form>;
}

import { ArrowLeft, CalendarDays, Eye, EyeOff, MapPin, Save, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import Portrait from "./portrait";
import SlotFields from "./slot-fields";
import { adminPath } from "@/lib/admin-path";
import type { Viewer } from "@/lib/admin-operations";
import { recurringSlots, consultationDays, ownMentor, mentorList, mentorSlots, slotTime } from "@/lib/booking";
import { todayInVietnam } from "@/lib/registration";
import { save } from "./actions";
import "./mentor.css";

export function MentorProfileForm({ mentor, personal }: { personal?: Viewer; mentor?: ReturnType<typeof mentorList>[number] }) {
  const returnTo = mentor ? `${adminPath}/mentor/${encodeURIComponent(String(mentor.id))}` : `${adminPath}/mentor/tao`;
  return <form action={save} className="mentor-form mentor-profile-form" data-confirm-save={mentor ? "Lưu hồ sơ Mentor" : "Tạo hồ sơ Mentor"}>
    {personal && <input type="hidden" name="personal" value="1"/>}
    {mentor && <input type="hidden" name="id" value={String(mentor.id)}/>}
    <input type="hidden" name="returnTo" value={returnTo}/>
    <Portrait current={mentor ? returnTo + "/anh" : undefined}/>
    <div className="mentor-profile-fields">
    <label>Họ tên Mentor<input required name="name" maxLength={100} defaultValue={String(mentor?.name ?? personal?.name ?? "")} autoComplete="name"/></label>
    <label>Chuyên môn<input required name="specialty" maxLength={150} defaultValue={String(mentor?.specialty ?? "")} placeholder="Ví dụ: Khởi nghiệp, AI, thiết kế"/></label>
    <label className="mentor-field-wide">Giới thiệu<textarea required name="bio" maxLength={1500} rows={5}
      defaultValue={String(mentor?.bio ?? "")} placeholder="Chia sẻ kinh nghiệm và nội dung Mentor có thể tư vấn."/></label>
    </div>
    <SlotFields today={todayInVietnam()} days={consultationDays()}/>
    <div className="mentor-form-actions">
      <Link className="festival-button outlined admin-button-refined ops-back-action" href={personal ? adminPath : mentor ? returnTo + "?view=1" : adminPath + "?m=mentor"}>
        <ArrowLeft size={16} aria-hidden/>Trở lại
      </Link>
      <button className="admin-primary" name="action" value={mentor ? "edit" : "create"}>
        {mentor ? <Save size={17} aria-hidden/> : <UserPlus size={17} aria-hidden/>}
        {mentor ? "Lưu" : "Tạo hồ sơ Mentor"}
      </button>
    </div>
  </form>;
}

export function MentorScheduleManager({ mentorId, personal=false }: { mentorId: string; personal?: boolean }) {
  const slots = mentorSlots(mentorId);
  const returnTo = `${adminPath}/mentor/${encodeURIComponent(mentorId)}`;
  return <section className="mentor-section">
      <div className="mentor-section-heading"><div><h2><CalendarDays size={19}/>Khung giờ đã tạo ({slots.length})</h2>{!!slots.length && <p>Chỉ có thể xóa khung giờ chưa được đặt.</p>}</div></div>
      {recurringSlots(mentorId).map(pattern=><form action={save} key={pattern.id} className="mentor-slot-row">
        {personal && <input type="hidden" name="personal" value="1"/>}
        <input type="hidden" name="returnTo" value={returnTo}/>
        <input type="hidden" name="id" value={String(pattern.id)}/>
        <span>Tự thêm lịch ngày hội mới · {pattern.begins} – {pattern.finishes} · {pattern.venue}</span>
        <button className="mentor-delete-button" name="action" value="stop-repeat">Dừng tự động thêm lịch</button>
      </form>)}
      {!slots.length ? <p className="mentor-section-empty"><CalendarDays size={20}/>Chưa có lịch. Dùng biểu mẫu phía trên để thêm giờ tư vấn.</p> :
        <div className="mentor-slot-list">{slots.map(slot => <article className="mentor-slot-row" key={slot.id}>
          <div className="mentor-slot-time"><strong>{slotTime(slot)}</strong><span><MapPin size={14} aria-hidden="true"/>{slot.venue}</span></div>
          {slot.participant ? <div><span className="mentor-booked-tag">{slot.consultation==="done"?"Đã tư vấn":slot.consultation?"Đã xác nhận":"Chờ xác nhận"} · {slot.first_name} {slot.last_name}{personal && <><br/>{slot.participant} · {slot.phone}</>}</span>
            {slot.consultation!=="done" && (!slot.consultation || Boolean(slot.started)) && <form action={save}>
              {personal && <input type="hidden" name="personal" value="1"/>}
              <input type="hidden" name="id" value={String(slot.id)}/>
              <input type="hidden" name="returnTo" value={returnTo}/>
              <button className="admin-primary" name="action" value={Boolean(slot.started)?"done":"confirm"}>{Boolean(slot.started)?"Đã tư vấn":"Xác nhận lịch"}</button>
            </form>}</div> :
            <form action={save}>
              {personal && <input type="hidden" name="personal" value="1"/>}
              <input type="hidden" name="id" value={String(slot.id)}/>
              <input type="hidden" name="returnTo" value={returnTo}/>
              <button className="mentor-delete-button" name="action" value="remove" data-confirm-save="Xóa khung giờ" data-confirm-delete=""
                data-confirm-message={`Xóa khung giờ ${slotTime(slot)} tại ${slot.venue}?`}><Trash2 size={15} aria-hidden="true"/>Xóa giờ</button>
            </form>}
        </article>)}</div>}
    </section>;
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

export function PersonalMentor({viewer,result}:{viewer:Viewer;result?:string}) {
  const mentor=ownMentor(viewer);
  return <div className="mentor-admin">
    {result && <p role="status" className={result==="ok"?"mentor-notice":"mentor-notice is-error"}>
      {result==="ok"?"Đã lưu thay đổi.":result==="photo"?"Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.":"Chưa lưu được. Kiểm tra hồ sơ và khung giờ trùng hoặc đã qua."}
    </p>}
    <section className="mentor-section">
      <div className="mentor-section-heading"><div>
        <h2>{mentor?"Hồ sơ Mentor của tôi":"Đăng ký làm Mentor"}</h2>
        <p>{mentor ? mentor.visible ? "Hồ sơ đang hiển thị công khai." : "Quản trị viên đã ẩn hồ sơ." : "Hồ sơ sẽ được công bố ngay khi bạn lưu."}</p>
      </div></div>
      <MentorProfileForm mentor={mentor} personal={viewer}/>
    </section>
    {mentor && <MentorScheduleManager mentorId={String(mentor.id)} personal/>}
  </div>;
}

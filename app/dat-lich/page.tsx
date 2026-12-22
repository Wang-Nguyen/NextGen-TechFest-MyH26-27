import { publicSeo } from "@/lib/public-seo";
import { redirect } from "next/navigation";
import { CalendarCheck, CalendarClock, CalendarDays, Check, CircleAlert, Clock3, MapPin, MessageCircleMore, UserRoundSearch, UsersRound } from "lucide-react";
import { mentorList, publicSlots, reserve, slotTime } from "@/lib/booking";
import { currentParticipant } from "@/lib/participant-access";
import { CancelBooking, Directory } from "./directory";
import "./booking.css";

export function generateMetadata() { return { title: "Đặt lịch Mentor", ...publicSeo("/dat-lich","Đặt lịch Mentor") }; }
const login = "/dang-nhap?chuyen-den=dat-lich";

async function book(form: FormData) {
  "use server";
  const user = await currentParticipant();
  if (!user) redirect(login);
  const cancel = form.get("action") === "cancel";
  const ok = reserve(String(form.get("slot")), user.email, cancel, String(form.get("previous")??""));
  const result = ok && form.has("previous") ? "moved" : cancel ? (ok ? "cancel" : "cancel-failed") : (ok ? "ok" : "busy");
  redirect(`/dat-lich?result=${result}#booking-content`);
}

export default async function BookingPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const user = await currentParticipant();
  const { result } = await searchParams;
  const slots = publicSlots(user?.email ?? "");
  const mentors = mentorList();
  const mine = slots.filter(slot => slot.mine);
  const visible = mentors.filter(mentor => mentor.visible).map(m => ({
    id: String(m.id), name: String(m.name), specialty: String(m.specialty), bio: String(m.bio),
  }));
  const available = slots.filter(s => !s.mine && !mine.some(m =>
    Number(m.starts) < Number(s.ends) && Number(m.ends) > Number(s.starts)
  )).map(s => ({
    id: String(s.id), mentor: String(s.mentor), venue: String(s.venue), time: slotTime(s),
    day: new Date(Number(s.starts)).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
  }));
  const warning = result === "busy" || result === "cancel-failed";
  const resultText = result==="moved" ? "Bạn đã đổi lịch tư vấn thành công." : result === "ok" && mine.length ? "Đặt lịch thành công. Bạn có thể xem thông tin bên dưới." :
    result === "cancel" ? "Bạn đã hủy lịch hẹn." :
    result === "cancel-failed" ? "Không thể hủy lịch. Buổi tư vấn có thể đã bắt đầu hoặc lịch đã thay đổi." :
    result === "busy" ? "Khung giờ này không còn phù hợp. Vui lòng chọn giờ khác." : "";

  return <main className="festival-page booking-page">
    <section className="booking-hero">
      <div className="container booking-hero-inner">
        <div>
          <span className="booking-eyebrow"><UsersRound size={18}/>Tư vấn 1:1</span>
          <h1>Đặt lịch <span>Mentor</span></h1>
          <p>Gặp gỡ chuyên gia, trao đổi về ý tưởng và tìm hướng đi cho dự án của bạn.</p>
          <span className="booking-zone"><Clock3 size={16}/>Giờ Việt Nam (GMT+7)</span>
        </div>
        <div className="booking-art" aria-hidden="true">
          <div className="booking-calendar">{Array.from({ length: 15 }, (_, i) => <i key={i}>{i === 8 && <Check/>}</i>)}</div>
          <MessageCircleMore/><Check/>
        </div>
      </div>
    </section>
    <div className="container booking-content" id="booking-content">
      {resultText && <p className={`booking-notice${warning ? " is-warning" : ""}`} role="status">
        {warning ? <CircleAlert/> : <CalendarCheck/>}{resultText}
      </p>}
      {!!mine.length && <section aria-labelledby="booking-my-title">
        <div className="booking-section-heading">
          <h2 id="booking-my-title">Lịch hẹn của bạn</h2><span>{mine.length} buổi</span>
        </div>
        <div className="booking-my-grid">{mine.map(slot => {
          const name = mentors.find(mentor => mentor.id === slot.mentor)?.name ?? "Mentor";
          return <article className="booking-my-card" key={slot.id}>
            <div>
              <span className="booking-upcoming">{slot.consultation==="done" ? "Đã tư vấn" : !slot.can_cancel ? "Đang diễn ra" : slot.consultation ? "Đã xác nhận" : "Chờ xác nhận"}</span>
              <h3>{name}</h3>
              <p><CalendarDays size={16}/>{slotTime(slot)}</p>
              <p><MapPin size={16}/>{slot.venue}</p>
            </div>
            {!!slot.can_cancel && <details className="booking-change"><summary>Đổi lịch</summary>
              <form action={book}>
                <input type="hidden" name="previous" value={String(slot.id)}/>
                <label>Khung giờ mới<select name="slot" required defaultValue="">
                  <option value="" disabled>Chọn lịch mới</option>
                  {slots.filter(other=>!other.mine && other.mentor===slot.mentor && !mine.some(m=>m.id!==slot.id &&
                    Number(m.starts)<Number(other.ends) && Number(m.ends)>Number(other.starts))).map(other=>
                    <option key={other.id} value={String(other.id)}>{slotTime(other)} · {other.venue}</option>)}
                </select></label>
                <button className="festival-button filled">Xác nhận đổi lịch</button>
              </form>
            </details>}
            {!!slot.can_cancel && <CancelBooking book={book} id={String(slot.id)} description={`${name} vào ${slotTime(slot)}`}/>}
          </article>;
        })}</div>
      </section>}
      {visible.length ? <Directory mentors={visible} slots={available} login={user ? null : login} book={book}/> :
        <section className="booking-empty">
          <CalendarClock size={36}/>
          <h2>Danh sách Mentor đang được cập nhật</h2>
          <p>Hồ sơ chuyên gia và khung giờ tư vấn sẽ xuất hiện tại đây khi ban tổ chức mở lịch.</p>
        </section>}
      <section className="booking-how">
        <h2>Cách đặt lịch</h2>
        <ol>
          {[
            { Icon: UserRoundSearch, title: "Chọn Mentor", text: "Tìm theo tên hoặc chuyên môn." },
            { Icon: CalendarDays, title: "Xem lịch tư vấn", text: "Xem giờ trống và địa điểm tư vấn." },
            { Icon: CalendarCheck, title: "Xác nhận đặt lịch", text: "Đăng nhập, chọn giờ và xác nhận." },
          ].map(({ Icon, title, text }, index) => (
            <li key={title}>
              <span className="booking-step-icon"><Icon size={23} aria-hidden /></span>
              <div><small>Bước {index + 1}</small><h3>{title}</h3><p>{text}</p></div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  </main>;
}

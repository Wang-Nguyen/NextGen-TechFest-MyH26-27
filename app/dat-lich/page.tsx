import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, CalendarPlus, MapPin } from "lucide-react";
import { mentorList, publicSlots, reserve, slotTime } from "@/lib/booking";
import { currentParticipant } from "@/lib/participant-access";
import "./booking.css";

export const metadata={title:"Đặt lịch Mentor"};
const login="/dang-nhap?chuyen-den=dat-lich";
async function book(form:FormData){
  "use server";
  const user=await currentParticipant();
  if(!user) redirect(login);
  const cancel=form.get("action")==="cancel";
  const ok=reserve(String(form.get("slot")),user.email,cancel);
  redirect("/dat-lich?result="+(ok?(cancel?"cancel":"ok"):"busy"));
}
export default async function BookingPage({searchParams}:{searchParams:Promise<{result?:string}>}){
  const user=await currentParticipant();
  const {result}=await searchParams;
  const slots=publicSlots(user?.email??"");
  const mentors=mentorList();
  const mine=slots.filter(s=>s.mine);
  return <main className="festival-page"><section className="container section booking">
    <h1>Đặt lịch Mentor</h1>
    <p>Chọn Mentor và khung giờ phù hợp để được tư vấn riêng. Tất cả lịch hẹn hiển thị theo giờ Việt Nam.</p>
    {result&&<p className="booking-note" role="status">{result==="ok"&&mine.length?"Bạn đã đặt lịch thành công.":result==="cancel"?"Đã hủy lịch hẹn.":"Khung giờ đã hết chỗ, đã qua hoặc trùng với lịch của bạn. Vui lòng chọn giờ khác."}</p>}
    {!!mine.length&&<section className="booking-mine"><h2>Lịch hẹn của bạn</h2>
      {mine.map(s=><form key={s.id} action={book}><div><strong>{mentors.find(m=>m.id===s.mentor)?.name}</strong><p>{slotTime(s)} · {s.venue}</p></div>
        <input type="hidden" name="slot" value={String(s.id)}/>
         {Number(s.can_cancel)===1&&<button className="festival-button" name="action" value="cancel">Hủy lịch</button>}</form>)}</section>}
    {!mentors.some(m=>m.visible)&&<p className="booking-note">Ban tổ chức chưa công bố danh sách Mentor.</p>}
    <div className="booking-grid">{mentors.filter(m=>m.visible).map(m=>{
      const available=slots.filter(s=>s.mentor===m.id&&!s.mine);
      return <article key={m.id}><header>
        <Image unoptimized width={88} height={88} src={"/dat-lich/anh/"+m.id} alt={String(m.name)}/>
        <div><h2>{m.name}</h2><strong>{m.specialty}</strong></div></header>
        <p>{m.bio}</p>
        {!available.length?<p>Chưa có khung giờ trống.</p>:!user?<><ul>{available.map(s=><li key={s.id}>{slotTime(s)} · {s.venue}</li>)}</ul><Link className="festival-button filled" href={login}><CalendarPlus size={18}/> Đăng nhập để đặt lịch</Link></>:<form action={book}>
          <fieldset><legend>Chọn khung giờ</legend>{available.map(s=><label key={s.id}><input type="radio" name="slot" required value={String(s.id)}/><span>{slotTime(s)}<small><MapPin size={14}/> {s.venue}</small></span></label>)}</fieldset>
          <button className="festival-button filled"><CalendarCheck size={18}/> Đặt lịch</button>
        </form>}
      </article>})}</div>
  </section></main>;
}

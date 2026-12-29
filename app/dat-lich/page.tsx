import Link from "next/link";
import { JourneyHeader } from "../journey";
import { publicSeo } from "@/lib/public-seo";
import { redirect } from "next/navigation";
import { CalendarCheck, CalendarDays, CircleAlert } from "lucide-react";
import { publicSlots, reserve, slotTime } from "@/lib/booking";
import { consultationList, consultationOptions, requestConsultation } from "@/lib/consultations";
import { currentParticipant } from "@/lib/participant-access";
import { CancelBooking, Directory } from "./directory";
import "./booking.css";

export function generateMetadata() { return { title: "Đặt lịch Mentor", ...publicSeo("/dat-lich","Đặt lịch Mentor") }; }
const login = "/dang-nhap?chuyen-den=dat-lich";

async function book(form: FormData) {
  "use server";
  const user = await currentParticipant();
  if (!user) redirect(login);
  const id=String(form.get("slot")??"");
  const cancel=form.get("action")==="cancel";
  const previous=String(form.get("previous")??"");
  const ok=cancel && id.startsWith("legacy:")
    ? reserve(id.slice(7),user.email,true)
    : requestConsultation(user.email,id,cancel?id:previous,cancel);
  const result=!ok?"busy":cancel?"cancel":previous?"moved":"ok";
  redirect("/dat-lich?result="+result+"#booking-content");
}

const messages:Record<string,string>={
  moved:"Đã đổi lịch tư vấn.",ok:"Đặt lịch thành công.",cancel:"Đã hủy lịch hẹn.",
  busy:"Lịch không còn trống hoặc trùng giờ đã đặt. Hãy kiểm tra lại lịch hẹn."
};

export default async function BookingPage({ searchParams }: { searchParams: Promise<{ result?: string;doi?:string }> }) {
  const user=await currentParticipant();
  const {result,doi}=await searchParams;
  const mine=user?consultationList(user.email):[];
  const legacy=user?publicSlots(user.email).filter(s=>s.mine):[];
  const previous=mine.find(s=>s.id===doi&&!s.done);
  const slots=consultationOptions().filter(s=>!mine.some(m=>m.id!==previous?.id && m.starts===s.starts) &&
    !legacy.some(m=>Number(m.starts)<=s.starts && Number(m.ends)>s.starts));
  const notice=result&&Object.hasOwn(messages,result)?messages[result]:null;
  return <main className="festival-page booking-page">
    <div className="journey-sky">
      <JourneyHeader label="Đặt lịch Mentor" title="Chọn thời gian trải nghiệm của bạn" calendar
        description="Gặp gỡ Mentor và trao đổi trực tiếp tại ngày hội.">
        <Link href="#booking-content" className="festival-button filled"><CalendarDays size={18} aria-hidden />Xem lịch</Link>
        {!user && <Link href={login} className="festival-button outlined">Đăng nhập</Link>}
      </JourneyHeader>
    </div>
    <div className="container booking-content" id="booking-content">
      {notice && <p className={"booking-notice"+(result==="busy"?" is-warning":"")} role="status">
        {result==="busy"?<CircleAlert/>:<CalendarCheck/>}{notice}
      </p>}
      {(mine.length+legacy.length)>0 && <section>
        <h2>Lịch hẹn của bạn</h2>
        <div className="booking-my-grid">
          {mine.map(s=><article className="booking-my-card" key={String(s.id)}>
            <div><strong>{s.activity}</strong><p>{s.event_name} · {s.venue}</p><p>{slotTime(s)}</p>
              <p>{s.done?"Đã tư vấn":s.assigned?"Mentor: "+s.assigned:"Chờ BTC phân công"}</p></div>
            {!s.done && <><Link href={"/dat-lich?doi="+s.id+"#booking-form"}>Đổi lịch</Link>
              <CancelBooking book={book} id={String(s.id)} description={slotTime(s)}/></>}
          </article>)}
          {legacy.map(s=><article className="booking-my-card" key={String(s.id)}>
            <div><strong>Lịch tư vấn đã đặt</strong><p>{s.venue} · {slotTime(s)}</p></div>
            {!!s.can_cancel && <CancelBooking book={book} id={"legacy:"+s.id} description={slotTime(s)}/>}
          </article>)}
        </div>
      </section>}
      {previous && <p className="booking-notice">Đổi lịch {slotTime(previous)} <Link href="/dat-lich#booking-content">Bỏ đổi</Link></p>}
      <Directory defaultMonth={new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Ho_Chi_Minh"}).slice(0,7)} key={String(previous?.id??"new")} slots={slots} login={login} book={book} previous={String(previous?.id??"")}
        user={user?{name:user.lastName+" "+user.firstName,email:user.email,phone:user.phone}:null}/>
    </div>
  </main>;
}

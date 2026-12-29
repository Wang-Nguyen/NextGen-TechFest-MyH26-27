"use client";

import type { ConsultationOption } from "@/lib/consultations";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CheckCircle2, Pencil, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

type Action = (form: FormData) => Promise<void>;

function Submit({ disabled = false }) {
  const { pending } = useFormStatus();
  return <button className="booking-submit" disabled={disabled || pending}>
    {pending ? "Đang xử lý…" : "Xác nhận"}
  </button>;
}

export function CancelBooking({ book, id, description }: { book: Action; id: string; description: string }) {
  return <form action={book} onSubmit={event => {
    if (!window.confirm(`Hủy lịch hẹn ${description}?`)) event.preventDefault();
  }}>
    <input type="hidden" name="slot" value={id}/>
    <button className="booking-cancel-button" name="action" value="cancel">Hủy lịch</button>
  </form>;
}

function SlotCalendar({ slots, day, select, defaultMonth }: { defaultMonth:string; slots: ConsultationOption[]; day: string; select: (day:string) => void }) {
  const dates = new Set(slots.map(slot => slot.day));
  const [month,setMonth] = useState(day.slice(0,7) || slots[0]?.day.slice(0,7) || defaultMonth);
  const [year, number] = month.split("-").map(Number);
  const offset = (new Date(Date.UTC(year, number-1, 1)).getUTCDay()+6)%7;
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  function move(delta:number) {
    setMonth(new Date(Date.UTC(year,number-1+delta,1)).toISOString().slice(0,7));
    select("");
  }
  return <div className="slot-calendar">
    <section aria-label="Ngày hội">
      <header>
        <h3 aria-live="polite">Tháng {number}, {year}</h3>
        <button type="button" aria-label="Tháng trước" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
        <button type="button" aria-label="Tháng tiếp theo" onClick={()=>move(1)}><ChevronRight size={18}/></button>
      </header>
      <div className="slot-days">
        {["T2","T3","T4","T5","T6","T7","CN"].map(d=><span aria-hidden key={d}>{d}</span>)}
        {Array.from({length},(_,i)=>{
          const date = month+"-"+String(i+1).padStart(2,"0");
          return <button key={date} type="button" style={i===0?{gridColumnStart:offset+1}:undefined}
            aria-label={`Ngày ${i+1} tháng ${number} năm ${year}`} data-open={dates.has(date)} title={dates.has(date)?"Có lịch trống":"Không có lịch trống"}
            aria-pressed={day===date} onClick={()=>select(day===date?"":date)}>{i+1}</button>;
        })}
      </div>
      {slots.length>0 && !slots.some(s=>s.day.startsWith(month)) &&
        <button type="button" className="jump-slot" onClick={()=>{
          setMonth(slots[0].day.slice(0,7));
          select(slots[0].day);
        }}>Đến ngày có lịch</button>}
    </section>
  </div>;
}
const steps = ["Ngày hội và địa điểm","Hoạt động và khung giờ","Xác nhận thông tin"];

export function Directory({slots,user,book,previous,login,defaultMonth}:{
  defaultMonth:string;
  slots:ConsultationOption[];user:{name:string;email:string;phone:string}|null;book:Action;previous:string;login:string;
}) {
  const [step,setStep]=useState(0);
  const [day,setDay]=useState("");
  const [location,setLocation]=useState("");
  const [activity,setActivity]=useState("");
  const [key,setKey]=useState("");
  const heading=useRef<HTMLHeadingElement>(null);
  const locations=new Map(slots.filter(s=>s.day===day).map(s=>[JSON.stringify([s.site,s.venue]),s]));
  const site=locations.get(location);
  const available=slots.filter(s=>s.day===day&&s.site===site?.site&&s.venue===site?.venue);
  const activities=[...new Set(available.map(s=>s.activity))];
  const choice=available.find(s=>s.key===key);
  const [notice,setNotice]=useState("");
  const [refreshing,setRefreshing]=useState(false);
  const go=(to:number)=>{
    const limit = !site ? 0 : !choice ? 1 : 2;
    setNotice(to<=limit ? "" : !slots.length ? "Chưa mở lịch tư vấn. Hãy xem ngày hội hoặc tải lại lịch."
      : !locations.size ? "Chọn ngày được đánh dấu có lịch trống."
      : !site ? "Hãy chọn địa điểm." : !activity ? "Hãy chọn hoạt động." : "Hãy chọn khung giờ.");
    setStep(Math.min(to,limit));
    requestAnimationFrame(()=>heading.current?.focus());
  };
  useEffect(()=>{
    if(!user || previous) return;
    try {
      const saved=sessionStorage.getItem("techfest-consultation");
      if(!saved) return;

      const slot=slots.find(s=>s.key===saved);
      if(!slot) return;
      const frame=requestAnimationFrame(()=>{
        sessionStorage.removeItem("techfest-consultation");
        setDay(slot.day);
        setLocation(JSON.stringify([slot.site,slot.venue]));
        setActivity(slot.activity);
        setKey(slot.key);
        go(2);
      });
      return ()=>cancelAnimationFrame(frame);
    } catch { /* Storage may be disabled. */ }
  },[user,previous,slots]);
  const selectLocation=(value:string)=>{setNotice("");setLocation(value);setActivity("");setKey("")};
  return <div className="consultation" id="booking-form">
    <ol className="consultation-steps" aria-label="Các bước đặt lịch">
      {steps.map((title,i)=><li key={title}><button type="button" onClick={()=>go(i)} aria-current={i===step?"step":undefined}>
        {i<step?<CheckCircle2 size={22} aria-hidden/>:<b>0{i+1}</b>}{title}</button></li>)}
    </ol>
    <div className="consultation-layout">
      <section className="consultation-main" data-page-intro>
        <h2 ref={heading} tabIndex={-1}>{step===0?"Chọn ngày hội và địa điểm":steps[step]}</h2>
        {notice && <p role="alert">{notice}</p>}
        {step===0 && <>
          <p role="status">{day && !locations.size
            ? `Ngày ${day.split("-").reverse().join("/")} không có lịch trống. `
            : slots.length ? "Ngày màu tím có lịch trống. " : "Chưa có khung giờ trống. "}
            <Link href="/ngay-hoi">Xem ngày hội</Link></p>
          <SlotCalendar defaultMonth={defaultMonth} slots={slots} day={day} select={d=>{setDay(d);selectLocation("")}}/>
          {locations.size>0 && <label>Địa điểm
            <select value={location} onChange={e=>selectLocation(e.target.value)}>
              <option value="">Chọn địa điểm</option>
              {[...locations].map(([value,s])=><option value={value} key={value}>{s.venue} · {s.event}</option>)}
            </select>
          </label>}
        </>}
        {step===1 && <>
          <label>Hoạt động
            <select value={activity} onChange={e=>{setNotice("");setActivity(e.target.value);setKey("")}}>
              <option value="">Chọn hoạt động</option>
              {activities.map(name=><option key={name}>{name}</option>)}
            </select>
          </label>
          {activity && <fieldset><legend>Khung giờ (GMT+7)</legend>
            {available.filter(s=>s.activity===activity).map(s=><label key={s.key}>
              <input type="radio" name="time" checked={key===s.key} onChange={()=>{setNotice("");setKey(s.key)}}/>{s.time}
            </label>)}
          </fieldset>}
        </>}
        {step===2 && user && <dl>{[["Họ tên",user.name],["Email",user.email],["Điện thoại",user.phone]].map(([label,value])=>
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
        {step===2 && !user && <p>Đăng nhập để xác nhận lịch hẹn.</p>}
        <div className="consultation-actions">
          {step>0 && <button type="button" onClick={()=>go(step-1)}>Quay lại</button>}
          {step===0 && !slots.length ? <button type="button" className="booking-submit" disabled={refreshing}
            onClick={()=>{setRefreshing(true);window.location.reload()}}><RefreshCw size={16} aria-hidden/>{refreshing?"Đang tải…":"Tải lại lịch"}</button>
            : step<2 ? <button type="button" className="booking-submit" onClick={()=>go(step+1)}>Tiếp tục <ChevronRight size={16} aria-hidden/></button>
            : user ? <form action={book}>
              <input type="hidden" name="slot" value={key}/>
              {previous && <input type="hidden" name="previous" value={previous}/>}
              <Submit disabled={!choice}/>
            </form> : <Link className="booking-submit" href={login} onClick={()=>{try { sessionStorage.setItem("techfest-consultation",key); } catch { /* Storage may be disabled. */ }}}>Đăng nhập</Link>}
        </div>
      </section>
      <aside className="consultation-summary" aria-live="polite">
        <h2>Tóm tắt đặt lịch</h2>
        <strong>{site?.event || "NEXTGEN TECHFEST 2027"}</strong>
        {[day?day.split("-").reverse().join("/"):"Chưa chọn ngày",site?.venue||"Chưa chọn địa điểm",
          activity||"Chưa chọn hoạt động",choice?choice.time+" (GMT+7)":"Chưa chọn khung giờ"].map((value,i)=>
          <button key={i} type="button" onClick={()=>go(i<2?0:1)}>
            {value}<Pencil size={15} aria-hidden/>
          </button>)}
        <small>Ban tổ chức sẽ sắp xếp Mentor tư vấn tại ngày hội.</small>
      </aside>
    </div>
  </div>;
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Clock3, MapPin, Search, SearchX, X } from "lucide-react";
import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

type Mentor = {
  id: string;
  name: string;
  specialty: string;
  bio: string;
};
type Slot = { id: string; mentor: string; day: string; time: string; venue: string };
type Action = (form: FormData) => Promise<void>;

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();
}

function Submit({ disabled = false }) {
  const { pending } = useFormStatus();
  return <button className="booking-submit" disabled={disabled || pending}>
    {pending ? "Đang xử lý…" : "Xác nhận đặt lịch"}
  </button>;
}

export function CancelBooking({ book, id, description }: { book: Action; id: string; description: string }) {
  return <form action={book} onSubmit={event => {
    if (!window.confirm(`Hủy lịch hẹn với ${description}?`)) event.preventDefault();
  }}>
    <input type="hidden" name="slot" value={id}/>
    <button className="booking-cancel-button" name="action" value="cancel">Hủy lịch</button>
  </form>;
}

function MentorCard({ mentor, slots, login, book }: {
  mentor: Mentor; slots: Slot[]; login: string | null; book: Action;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState("");
  const titleId = `schedule-${mentor.id}`;
  return <article className="booking-mentor-card">
    <header className="booking-mentor-header">
      <Image className="booking-mentor-photo" unoptimized width={120} height={120}
        src={`/dat-lich/anh/${encodeURIComponent(mentor.id)}`} alt=""/>
      <h3>{mentor.name}</h3>
      <p>{mentor.specialty}</p>
    </header>
    <p className="booking-mentor-bio">{mentor.bio}</p>
    <div className="booking-preview">
      {slots.length > 0 && <><span><CalendarDays size={16}/>{slots[0].time}</span>
        {slots.length > 1 && <span>+{slots.length - 1} khung giờ</span>}</>}
      {!slots.length && <span><Clock3 size={16}/>Chưa có lịch trống</span>}
    </div>
    <div className="booking-actions">
      <button className="booking-submit" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        {slots.length ? "Xem lịch tư vấn" : "Xem hồ sơ"}
      </button>
    </div>
    <dialog ref={dialog} className="booking-dialog" aria-labelledby={titleId} onClose={() => setSelected("")}>
      <div className="booking-dialog-heading">
        <h3 id={titleId}>{mentor.name}</h3>
        <button type="button" aria-label="Đóng" onClick={() => dialog.current?.close()}><X size={21}/></button>
      </div>
      <p className="booking-specialty">{mentor.specialty}</p>
      <p className="booking-full-bio">{mentor.bio}</p>
      {!slots.length ? <p className="booking-no-slots"><Clock3 size={18}/>Chưa có khung giờ trống</p> :
        <form action={book} className="booking-slot-form" onSubmit={() => dialog.current?.close()}>
          <fieldset>
            <legend>{login ? "Lịch tư vấn" : "Chọn khung giờ"} · Giờ Việt Nam</legend>
            <div className="booking-slot-options">{slots.map(slot => {
              const details = <span className="booking-slot-details"><strong>{slot.time}</strong>
                <small><MapPin size={15}/>{slot.venue}</small></span>;
              return login ? <div key={slot.id} className="booking-slot-option">{details}</div> :
                <label className="booking-slot-option" key={slot.id}>
                  <input type="radio" name="slot" required value={slot.id}
                    checked={selected === slot.id} onChange={() => setSelected(slot.id)}/>
                  {details}
                </label>;
            })}</div>
          </fieldset>
          {login ? <Link className="booking-submit" href={login}>Đăng nhập để đặt lịch</Link> :
            <Submit disabled={!slots.some(slot => slot.id === selected)}/>}
        </form>}
    </dialog>
  </article>;
}

export function Directory({ mentors, slots, login, book }: {
  mentors: Mentor[]; slots: Slot[]; login: string | null; book: Action;
}) {
  const [query, setQuery] = useState("");
  const [day, setDay] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const days = [...new Set(slots.map(slot => slot.day))];
  const matches = mentors.filter(m => normalize(m.name + " " + m.specialty).includes(normalize(query)))
    .map(mentor => ({ mentor, times: slots.filter(s => s.mentor === mentor.id && (!day || s.day === day)) }))
    .filter(({ times }) => times.length || (!day && !openOnly));

  return <section aria-labelledby="booking-title">
    <div className="booking-section-heading">
      <h2 id="booking-title">Danh sách Mentor</h2>
      <span aria-live="polite">{matches.length} Mentor</span>
    </div>
    <div className="booking-filters">
      <label><Search size={19}/><input type="search" placeholder="Tên hoặc chuyên môn" aria-label="Tìm theo tên hoặc chuyên môn"
        value={query} onChange={e => setQuery(e.target.value)}/></label>
      {!!days.length && <>
        <label><CalendarDays size={18}/><select aria-label="Ngày tư vấn" value={day} onChange={e => setDay(e.target.value)}>
          <option value="">Tất cả các ngày</option>
          {days.map(d => <option key={d}>{d}</option>)}
        </select></label>
        <label><input type="checkbox" checked={openOnly || !!day} disabled={!!day}
          onChange={e => setOpenOnly(e.target.checked)}/>Chỉ hiện Mentor còn lịch</label>
      </>}
    </div>
    {matches.length ? <div className="booking-grid">{matches.map(({ mentor, times }) =>
      <MentorCard key={mentor.id} mentor={mentor} slots={times} login={login} book={book}/>
    )}</div> : <div className="booking-empty">
      <SearchX size={32}/><h3>Không tìm thấy Mentor phù hợp</h3>
      <button onClick={() => { setQuery(""); setDay(""); setOpenOnly(false); }}>Xóa bộ lọc</button>
    </div>}
  </section>;
}

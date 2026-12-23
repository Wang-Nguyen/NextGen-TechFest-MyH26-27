"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight, CalendarDays, MapPin, UsersRound } from "lucide-react";
import { paginate } from "@/lib/admin-pagination";
import { foldSearch, useDirectoryPageSize } from "../program-directory";

type EventSite = {
  id: string; title: string; venue: string; dates: string; day: string; summary?: string;
  state: string; ended: boolean; count: number; capacity: number; href: string; entry: string;
};

function Filter({ label, value, options, change }: {
  label: string; value: string; options: string[]; change: (value: string) => void;
}) {
  return <select aria-label={label} value={value} onChange={e => change(e.target.value)}>
    <option value="">{label}</option>
    {Array.from(new Set(options.filter(Boolean))).map(option => <option key={option}>{option}</option>)}
  </select>;
}

export function EventDirectory({ events }: { events: EventSite[] }) {
  useEffect(() => {
    function openLegacyActivity() {
      if (/^#(cum-[ABC]|experience-[\w-]+)$/.test(location.hash)) {
        location.replace("/trai-nghiem" + location.hash);
      }
    }
    openLegacyActivity();
    window.addEventListener("hashchange", openLegacyActivity);
    return () => window.removeEventListener("hashchange", openLegacyActivity);
  }, []);
  const [query, setQuery] = useState("");
  const [venue, setVenue] = useState("");
  const [date, setDate] = useState("");
  const [state, setState] = useState("");
  const [requested, setRequested] = useState(1);
  const [all, setAll] = useState(false);
  const pageSize = useDirectoryPageSize();
  const term = foldSearch(query);
  const matches = events.filter(e => (!venue || e.venue === venue) && (!date || e.dates === date)
    && (!state || e.state === state) && foldSearch([e.title,e.venue,e.summary].join(" ")).includes(term));
  const upcoming = matches.filter(e => !e.ended).sort((a,b) => a.day.localeCompare(b.day))[0];
  const { items, page, pages, total } = paginate(matches, requested, all ? Math.max(matches.length,1) : pageSize);
  function resetPage() { setRequested(1); setAll(false); }
  function go(number: number) {
    setRequested(number);
    document.getElementById("lich")?.scrollIntoView();
  }
  const venueOptions = events.map(e => e.venue);
  const stateOptions = events.map(e => e.state);
  const noMatch = events.length ? "Không tìm thấy ngày hội phù hợp." : "Chưa có ngày hội nào được công bố.";
  return <div className="events-directory program-directory">
    <form role="search" aria-label="Tìm kiếm ngày hội" className="events-filters" onSubmit={e => {
      e.preventDefault();
      go(1);
    }}>
      <div>
        <button type="submit" aria-label="Tìm kiếm"><Search size={21} aria-hidden/></button>
        <input type="search" aria-label="Tìm ngày hội" placeholder="Tìm kiếm địa điểm" value={query}
          onChange={e => { setQuery(e.target.value); resetPage(); }} />
      </div>
      <Filter label="Địa điểm tổ chức" value={venue} options={venueOptions} change={v => {setVenue(v); resetPage();}} />
      <Filter label="Thời gian" value={date} options={events.map(e => e.dates)} change={v => {setDate(v); resetPage();}} />
      <Filter label="Trạng thái đăng ký" value={state} options={stateOptions} change={v => {setState(v); resetPage();}} />
    </form>
    <section className="events-next">
      <h2>Ngày hội sắp diễn ra</h2>
      <div className="events-feature">
        <Image src="/techfest/events/robot.webp" alt="" width={628} height={294} unoptimized />
        <div>
          <h3>{upcoming?.title || "Ngày hội NEXTGEN TECHFEST"}</h3>
          <p>{upcoming ? [upcoming.dates,upcoming.venue].join(" · ") : matches.length ? "Chưa có lịch ngày hội tiếp theo." : noMatch}</p>
          <p>Sức chứa: {upcoming ? `${upcoming.capacity} người · ${upcoming.count} đã đăng ký` : "sẽ cập nhật"}</p>
          <div className="events-actions">
            <Link href={upcoming?.href || "#lich"}>{upcoming ? "Xem chi tiết" : "Xem lịch"}</Link>
            {upcoming && (upcoming.state === "Đang mở" ? <Link href={upcoming.entry}>Đăng ký</Link> : <strong>{upcoming.state}</strong>)}
          </div>
        </div>
      </div>
    </section>
    <section id="lich" aria-label="Lịch ngày hội" tabIndex={-1}>
      <h2 aria-label="Lịch ngày hội">Tìm ngày hội gần bạn</h2>
      <p>Chọn điểm tổ chức để xem lịch trình và thông tin đăng ký.</p>
      <div className="events-options">
        <Filter label="Tất cả địa điểm" value={venue} options={venueOptions} change={v => {setVenue(v); resetPage();}} />
        <Filter label="Mọi trạng thái" value={state} options={stateOptions} change={v => {setState(v); resetPage();}} />
      </div>
      <div className="events-rows">
        <div className="events-row" aria-hidden="true"><span>Ngày dự kiến</span><span>Điểm tổ chức</span><span>Cụm</span><span>Đăng ký</span><span>Chi tiết</span></div>
        {items.map(e => <article className="events-row" key={e.id}>
          <time dateTime={e.day}>{e.dates}</time>
          <div><Link href={e.href}>{e.title}</Link> · {e.venue}</div>
          <div className="events-chips">{["A","B","C"].map(letter => <Link href={`/trai-nghiem#cum-${letter}`} key={letter}>Cụm {letter}</Link>)}</div>
          <div>{e.state === "Đang mở" ? <Link className="events-open" href={e.entry}>Đang mở</Link> : e.state}</div>
          <Link href={e.href} aria-label={`Chi tiết ${e.title}`}>Chi tiết ›</Link>
        </article>)}
      </div>
      {total > pageSize && <nav aria-label="Phân trang ngày hội">
        {!all && <button type="button" aria-label="Trang trước" disabled={page === 1} onClick={() => go(page-1)}><ChevronLeft/></button>}
        <button type="button" onClick={() => {setAll(!all); go(1);}}>{all ? "Thu gọn" : `Xem cả ${total} điểm`}</button>
        {!all && <button type="button" aria-label="Trang sau" disabled={page === pages} onClick={() => go(page+1)}><ChevronRight/></button>}
      </nav>}
      <p aria-live="polite">{total ? (pages > 1 ? `Trang ${page} / ${pages} · ` : "") + total + " ngày hội" : noMatch}</p>
    </section>
  </div>;
}

export function EventSignup({ events, forms }: { events: EventSite[]; forms: Record<string, React.ReactNode> }) {
  const [id, setId] = useState("");
  const selected = events.find(e => e.id === id);
  return <section id="dang-ky" className="events-signup">
    <div>
      <div>
        <h2>Đăng ký tham gia</h2>
        <p>Chọn điểm tổ chức bạn muốn trải nghiệm. Giáo viên có thể đăng ký cho đoàn trường.</p>
        <h3>Sau khi đăng ký</h3>
        <strong>01　Chờ xác nhận</strong>
        <p>Ban tổ chức kiểm tra thông tin và số chỗ tại điểm bạn chọn.</p>
        <strong>02　Đã xác nhận</strong>
        <p>Khi đăng ký được duyệt, bạn sẽ nhận hướng dẫn tham gia và mã QR nếu điểm tổ chức yêu cầu.</p>
      </div>
      <div>
        <label htmlFor="events-site">Điểm đang nhận đăng ký</label>
        <select id="events-site" disabled={!events.length} value={selected?.id || ""} onChange={e => setId(e.target.value)}>
          <option value="">{events.length ? "Chọn ngày hội" : "Chưa có điểm đang mở đăng ký"}</option>
          {events.map(e => <option value={e.id} key={e.id}>{e.title}{events.some(other => other.id !== e.id && other.title === e.title) ? " · " + e.dates : ""}</option>)}
        </select>
        {selected && <dl className="events-selection" aria-live="polite">
          <div><dt><CalendarDays aria-hidden size={19}/>Thời gian</dt><dd>{selected.dates}</dd></div>
          <div><dt><UsersRound aria-hidden size={19}/>Người đăng ký</dt>
            <dd>{selected.count.toLocaleString("vi-VN")} / {selected.capacity.toLocaleString("vi-VN")}</dd></div>
          <div><dt><MapPin aria-hidden size={19}/>Địa chỉ</dt><dd>{selected.venue}</dd></div>
        </dl>}
        {selected && forms[selected.id] ? forms[selected.id] : <>
        {!selected && <p className="events-hint">Biểu mẫu và yêu cầu tham gia được hiển thị theo từng điểm tổ chức.</p>}
        <div className="events-actions">
          {events.length ? selected ? <Link href={selected.entry}>Tiếp tục đăng ký</Link> : <button disabled>Tiếp tục đăng ký</button> : <Link href="#lich">Xem lịch ngày hội</Link>}
        </div>
        </>}
      </div>
    </div>
  </section>;
}

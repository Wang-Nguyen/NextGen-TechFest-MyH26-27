"use client";

import { ArrowUpRight, CalendarDays, Filter, Search, Trophy, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

export type ContestDirectoryItem = {
  id: string;
  title: string;
  deadline: string;
  quota: number;
  state: string;
  status: string;
  details: ReactNode;
};

function fold(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

export default function ContestDirectory({ items }: { items: ContestDirectoryItem[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const active = items.find(item => item.id === selectedId);
  const term = fold(query.trim());
  const statuses = [...new Set(items.map(item => item.status))];
  const visible = items.filter(item => (!status || status === item.status) && fold(item.title).includes(term));

  return <div className="ops-contest-directory">
    <div className="ops-contest-filters">
      <label className="admin-directory-input">
        <Search size={17} aria-hidden="true" />
        <input type="search" aria-label="Tìm hạng mục thi" placeholder="Tìm theo tên hạng mục…"
          ref={search} value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <label className="admin-directory-input">
        <Filter size={17} aria-hidden="true" />
        <select aria-label="Lọc trạng thái" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {statuses.map(label => <option key={label} value={label}>{label}</option>)}
        </select>
      </label>
    </div>
    {visible.length > 0 ? <div className="ops-contest-grid">{visible.map(item => <article key={item.id}>
      <button className="ops-contest-tile" type="button" aria-haspopup="dialog" onClick={event => {
        opener.current = event.currentTarget;
        setSelectedId(item.id);
        dialog.current?.showModal();
      }}>
        <span className="ops-contest-tile-top">
          <span className="ops-contest-tile-icon"><Trophy size={18} aria-hidden="true" /></span>
          <span className="admin-status" data-program-state={item.state}>{item.status}</span>
        </span>
        <strong>{item.title}</strong>
        <span className="ops-program-meta"><CalendarDays size={15} aria-hidden="true" /> {item.deadline}</span>
        <span className="ops-program-meta"><Trophy size={15} aria-hidden="true" /> {item.quota} suất chung kết</span>
        <span className="ops-contest-tile-action">Xem và quản lý <ArrowUpRight size={16} aria-hidden="true" /></span>
      </button>
    </article>)}</div> : <p className="ops-empty" role="status">Không tìm thấy hạng mục phù hợp.</p>}

    <dialog className="ops-contest-dialog" ref={dialog} aria-labelledby="contest-dialog-title" onClose={() => {
      const target = opener.current?.isConnected ? opener.current : search.current;
      target?.focus({ preventScroll: true });
    }}>
      <header className="admin-dialog-heading">
        <h2 id="contest-dialog-title">{active?.title || "Hạng mục thi"}</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng chi tiết hạng mục" onClick={() => dialog.current?.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      {active && <div className="ops-contest-track-body" key={active.id}>
        <div className="ops-contest-dialog-meta">
          <span className="admin-status" data-program-state={active.state}>{active.status}</span>
          <span className="ops-program-meta">{active.deadline} · {active.quota} suất chung kết</span>
        </div>
        {active.details}
      </div>}
    </dialog>
  </div>;
}

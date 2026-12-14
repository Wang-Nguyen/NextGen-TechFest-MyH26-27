"use client";

import { ArrowUpRight, CalendarDays, ChevronDown, Filter, Search, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { paginate } from "@/lib/admin-pagination";
import { PaginationControls } from "./paginated-list";

export type ContestDirectoryItem = {
  id: string;
  title: string;
  deadline: string;
  quota: number;
  state: string;
  status: string;
  href: string;
};

function fold(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

export default function ContestDirectory({ items }: { items: ContestDirectoryItem[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [requestedPage, setRequestedPage] = useState(1);
  const term = fold(query.trim());
  const statuses = [...new Set(items.map(item => item.status))];
  const visible = items.filter(item => (!status || status === item.status) && fold(item.title).includes(term));
  const page = paginate(visible, requestedPage);

  return <div className="ops-contest-directory">
    <div className="ops-contest-filters">
      <label className="admin-directory-input">
        <Search size={17} aria-hidden="true" />
        <input type="search" aria-label="Tìm hạng mục thi" placeholder="Tìm theo tên hạng mục…"
          value={query} onChange={event => {
            setQuery(event.target.value);
            setRequestedPage(1);
          }} />
      </label>
      <label className="admin-directory-input admin-role-filter">
        <Filter size={17} aria-hidden="true" />
        <select aria-label="Lọc trạng thái" value={status} onChange={event => {
          setStatus(event.target.value);
          setRequestedPage(1);
        }}>
          <option value="">Tất cả trạng thái</option>
          {statuses.map(label => <option key={label} value={label}>{label}</option>)}
        </select>
        <ChevronDown className="admin-select-chevron" size={16} aria-hidden="true" />
      </label>
    </div>
    {visible.length > 0 ? <div className="ops-contest-grid">{page.items.map(item => <article key={item.id}>
      <Link className="ops-contest-tile" href={item.href} prefetch={false}>
        <span className="ops-contest-tile-top">
          <span className="ops-contest-tile-icon"><Trophy size={18} aria-hidden="true" /></span>
          <span className="admin-status" data-program-state={item.state}>{item.status}</span>
        </span>
        <strong>{item.title}</strong>
        <span className="ops-program-meta"><CalendarDays size={15} aria-hidden="true" /> {item.deadline}</span>
        <span className="ops-program-meta"><Trophy size={15} aria-hidden="true" /> {item.quota} suất chung kết</span>
        <span className="ops-contest-tile-action">Xem chi tiết <ArrowUpRight size={16} aria-hidden="true" /></span>
      </Link>
    </article>)}</div> : <p className="ops-empty" role="status">Không tìm thấy hạng mục phù hợp.</p>}
    <PaginationControls page={page.page} pages={page.pages} total={page.total}
      label="hạng mục thi" onPageChange={setRequestedPage} />
  </div>;
}

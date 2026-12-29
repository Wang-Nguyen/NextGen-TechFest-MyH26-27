"use client";

import { ChevronDown, ClipboardCheck, Eye, Filter, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { adminListPageSize, paginate } from "@/lib/admin-pagination";
import { PaginationControls } from "./paginated-list";

export type ContestDirectoryItem = {
  id: string;
  title: string;
  deadline: string;
  quota: number;
  state: string;
  status: string;
  href: string;
  workHref?: string;
};
const headings = ["STT", "Hạng mục thi", "Hạn nộp", "Suất chung kết", "Trạng thái", "Thao tác"];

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
      <label className="admin-directory-input admin-role-filter" data-filtered={!!status || undefined}>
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
    {visible.length > 0 ? <div className="table-scroll">
      <table className="ops-program-table" role="table" aria-label="Danh sách hạng mục thi">
        <thead><tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
        <tbody>{page.items.map((item, index) => <tr key={item.id} role="row">
          <td className="ops-program-list-number" role="cell">{(page.page - 1) * adminListPageSize + index + 1}</td>
          <th className="ops-program-list-name" scope="row" role="rowheader">{item.title}</th>
          <td className="ops-program-list-value" role="cell"><span className="ops-program-list-label" aria-hidden="true">Hạn nộp</span>{item.deadline}</td>
          <td className="ops-program-list-value" role="cell"><span className="ops-program-list-label" aria-hidden="true">Suất chung kết</span>{item.quota.toLocaleString("vi-VN")}</td>
          <td className="ops-program-list-value" role="cell">
            <span className="ops-program-list-label" aria-hidden="true">Trạng thái</span>
            <span className="admin-status" data-program-state={item.state}>{item.status}</span>
          </td>
          <td className="ops-program-list-action" role="cell">
            <div className="contest-actions">
              {item.workHref && <Link className="admin-icon-button" href={item.workHref} prefetch={false}
                aria-label={`Công việc · ${item.title}`} title="Công việc"><ClipboardCheck size={19} aria-hidden /></Link>}
              <Link className="admin-icon-button admin-details-trigger" href={item.href} prefetch={false}
                aria-label={`Xem chi tiết hạng mục ${item.title}`} title="Xem chi tiết"><Eye size={19} aria-hidden="true" /></Link>
            </div>
          </td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="ops-empty" role="status">Không tìm thấy hạng mục phù hợp.</p>}
    <PaginationControls page={page.page} pages={page.pages} total={page.total}
      label="hạng mục thi" onPageChange={setRequestedPage} />
  </div>;
}

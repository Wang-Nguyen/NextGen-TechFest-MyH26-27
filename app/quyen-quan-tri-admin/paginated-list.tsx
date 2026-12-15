"use client";

import { Children, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { adminListPageSize, paginate } from "@/lib/admin-pagination";

export function PaginationControls({ page, pages, total, label, onPageChange }: {
  page: number; pages: number; total: number; label: string; onPageChange: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return <nav className="admin-pagination" aria-label={`Phân trang ${label}`}>
    <button className="festival-button outlined" type="button" disabled={page === 1} onClick={() => onPageChange(page - 1)}>
      <ChevronLeft size={16} aria-hidden="true" /> Trang trước
    </button>
    <span aria-live="polite">Trang {page} / {pages} · {total.toLocaleString("vi-VN")} mục</span>
    <button className="festival-button outlined" type="button" disabled={page === pages} onClick={() => onPageChange(page + 1)}>
      Trang sau <ChevronRight size={16} aria-hidden="true" />
    </button>
  </nav>;
}

export function PaginatedItems({ children, className, label, initialPage = 1 }: {
  children: ReactNode; className: string; label: string; initialPage?: number;
}) {
  const [requestedPage, setRequestedPage] = useState(initialPage);
  const result = paginate(Children.toArray(children), requestedPage, adminListPageSize);
  return <>
    <div className={className}>{result.items}</div>
    <PaginationControls page={result.page} pages={result.pages} total={result.total} label={label} onPageChange={setRequestedPage} />
  </>;
}

export function PaginatedTable({ headers, children, label, tableClassName, tableRole, tableLabel, pageSize = adminListPageSize }: {
  headers: ReactNode; children: ReactNode; label: string; tableClassName?: string; tableRole?: "table"; tableLabel?: string; pageSize?: number;
}) {
  const [requestedPage, setRequestedPage] = useState(1);
  const result = paginate(Children.toArray(children), requestedPage, pageSize);
  return <>
    <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>
      <table className={tableClassName} role={tableRole} aria-label={tableLabel}>
        <thead>{headers}</thead>
        <tbody>{result.items}</tbody>
      </table>
    </div>
    <PaginationControls page={result.page} pages={result.pages} total={result.total} label={label} onPageChange={setRequestedPage} />
  </>;
}

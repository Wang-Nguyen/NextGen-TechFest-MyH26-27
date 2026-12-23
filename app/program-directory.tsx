"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { pageWindow } from "@/lib/admin-pagination";
import "./program-directory.css";

type DirectoryItem = { id: string; searchText: string; content: ReactNode };

const mobileQuery = "(max-width: 767px)";
const desktopPageSize = 6;
const mobilePageSize = 5;
const getPageSize = () => window.matchMedia(mobileQuery).matches ? mobilePageSize : desktopPageSize;
const getServerPageSize = () => desktopPageSize;
const countFormat = new Intl.NumberFormat("vi-VN");

function subscribeToPageSize(callback: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export function useDirectoryPageSize() {
  return useSyncExternalStore(subscribeToPageSize, getPageSize, getServerPageSize);
}

export function foldSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").replace(/\s+/g, " ").trim();
}

export default function ProgramDirectory({ heading, items, label, placeholder, empty }: {
  heading: ReactNode; items: DirectoryItem[]; label: string; placeholder?: string; empty: string;
}) {
  const [query, setQuery] = useState("");
  const [requestedPage, setRequestedPage] = useState(1);
  const pageSize = useDirectoryPageSize();
  const section = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  const term = placeholder ? foldSearch(query) : "";
  const matches = term ? items.filter(({ searchText }) => foldSearch(searchText).includes(term)) : items;
  const total = matches.length;
  const { page, pages, start } = pageWindow(total, requestedPage, pageSize);
  const end = Math.min(start + pageSize, total);
  const range = end === start + 1 ? countFormat.format(end) : `${countFormat.format(start + 1)}–${countFormat.format(end)}`;

  function applySearch() {
    setQuery(input.current?.value.trim() ?? "");
    setRequestedPage(1);
  }

  function goToPage(number: number) {
    setRequestedPage(number);
    section.current?.scrollIntoView({ block: "start" });
  }

  return <div ref={section} className="program-directory">
    <div className="program-directory-header">
      <div className="program-directory-heading">{heading}</div>
      {placeholder && <form className="program-search" role="search" aria-label={`Tìm kiếm ${label}`} onSubmit={event => {
        event.preventDefault();
        applySearch();
      }}>
        <input ref={input} type="search" aria-label={`Tìm ${label}`} placeholder={placeholder} maxLength={160}
          aria-controls={resultsId} onChange={event => {
            if (event.currentTarget.value === "") applySearch();
          }} />
        <button className="festival-button outlined" type="submit"><Search size={17} aria-hidden="true" /> Tìm kiếm</button>
      </form>}
    </div>
    <div id={resultsId} className="program-directory-grid">
      {matches.slice(start, start + pageSize).map(item => <div className="program-directory-item" key={item.id}>{item.content}</div>)}
    </div>
    <div className="program-directory-footer" data-empty={total === 0 || undefined}>
      <p aria-live="polite">
        {total ? `${range} / ${countFormat.format(total)} ${label}`
          : term ? `Không tìm thấy ${label} phù hợp.` : empty}
      </p>
      {pages > 1 && <nav aria-label={`Phân trang ${label}`}>
        <button className="festival-button outlined" type="button" aria-label="Trang trước" disabled={page === 1} onClick={() => goToPage(page - 1)}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <span aria-current="page">Trang {page} / {pages}</span>
        <button className="festival-button outlined" type="button" aria-label="Trang sau" disabled={page === pages} onClick={() => goToPage(page + 1)}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </nav>}
    </div>
  </div>;
}

"use client";

import { Download, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { adminPath } from "@/lib/admin-path";

export default function ReportDownloadList({ items, active, from, to, filter }: {
  filter: ReactNode;
  items: { kind: string; title: string; preview: string; download: string }[];
  active: string;
  from: string;
  to: string;
}) {
  const downloadId = useId();
  const [selected, setSelected] = useState<string[]>([]);
  const selectAll = useRef<HTMLInputElement>(null);
  const allSelected = items.length > 0 && selected.length === items.length;

  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selected.length > 0 && !allSelected;
  }, [selected.length, allSelected]);

  return <>
    <div className="admin-report-selection">
      <label className="admin-report-all"><input ref={selectAll} type="checkbox" checked={allSelected}
        onChange={event => setSelected(event.currentTarget.checked ? items.map(item => item.kind) : [])} />
        Chọn tất cả
      </label>
      <span role="status">Đã chọn {selected.length} báo cáo</span>
      <div className="admin-report-tools">
        {filter}
        <button form={downloadId} type="submit" className="admin-icon-button admin-details-trigger" disabled={!selected.length}
          aria-label="Tải các báo cáo đã chọn" title="Tải các báo cáo đã chọn (.zip)">
          <Download size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
    <form id={downloadId} action={`${adminPath}/bao-cao/csv`} method="get">
      <input type="hidden" name="nhom" value="1" />
      {from && <input type="hidden" name="tu" value={from} />}
      {to && <input type="hidden" name="den" value={to} />}
      <ul className="admin-report-list" role="list" aria-label="Các báo cáo">
        {items.map(({ kind, title, preview, download }) => <li key={kind} className="admin-report-row" data-active={kind === active}>
          <label className="admin-report-checkbox">
            <input type="checkbox" name="loai" value={kind} aria-label={`Chọn ${title}`} checked={selected.includes(kind)}
              onChange={event => {
                const checked = event.currentTarget.checked;
                setSelected(previous => checked ? [...previous, kind] : previous.filter(item => item !== kind));
              }} />
          </label>
          <Link className="admin-report-name" href={preview} aria-current={kind === active ? "page" : undefined}>
            <span className="admin-report-icon"><FileText size={18} aria-hidden="true" /></span>
            <span>{title}</span>
          </Link>
          <a className="admin-icon-button admin-details-trigger" href={download}
            aria-label={`Tải CSV ${title}`} title={`Tải CSV ${title}`}>
            <Download size={18} aria-hidden="true" />
          </a>
        </li>)}
      </ul>
    </form>
  </>;
}

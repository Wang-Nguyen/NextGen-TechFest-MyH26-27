"use client";

import AssessmentSelect from "../assessment-select";
import { Eye, FileText, Search } from "lucide-react";
import AdminAssessmentForm from "./admin-form";
import Link from "next/link";
import { useState } from "react";

const states: Record<string, string> = { draft: "Bản nháp", published: "Đang mở", closed: "Đã đóng", archived: "Lưu trữ" };
type Version = { id: string; title: string; version: number; track: string; state: string; deletable: boolean };

export default function VersionList({ versions, base, canDelete }: { versions: Version[]; base: string; canDelete: boolean }) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const term = query.trim().toLowerCase();
  const matches = versions.filter(item => (!state || state === item.state) && item.title.toLowerCase().includes(term));
  return <>
    <div className="version-tools">
      <label className="ops-field">
        <Search size={17} aria-hidden />
        <input type="search" placeholder="Tìm theo tên bộ đề" aria-label="Tìm theo tên bộ đề" value={query}
          onChange={event => setQuery(event.target.value)} />
      </label>
      <label className="ops-field">
        <AssessmentSelect aria-label="Trạng thái bộ đề" value={state} onChange={event => setState(event.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </AssessmentSelect>
      </label>
      <span role="status">{matches.length} phiên bản</span>
    </div>
    {matches.length ? <ul className="version-list">
      {matches.map(item => <li key={item.id}>
        <Link href={`${base}/${item.id}`} title={item.state === "draft" ? "Xem và chỉnh sửa bộ đề" : "Xem bộ đề"} aria-label={item.title} aria-describedby={`version-${item.id}`}>
          <span className="version-icon"><FileText size={20} aria-hidden /></span>
          <span className="version-name">{item.title}</span>
          <span className="version-info" id={`version-${item.id}`}>
            <span>{item.track} · Phiên bản {item.version}</span>
            <span className="version-state" data-state={item.state}>{states[item.state]}</span>
          </span>
          <Eye size={18} aria-hidden />
        </Link>
        {canDelete && item.deletable && <AdminAssessmentForm operation="delete-version" id={item.id} label="Xóa bộ đề"
          confirmation={`Xóa vĩnh viễn “${item.title}” (phiên bản ${item.version})? Thao tác này không thể hoàn tác.`} />}
      </li>)}
    </ul> : <div className="definition-empty">Không tìm thấy bộ đề phù hợp.
      <button className="definition-clear" type="button" onClick={() => { setQuery(""); setState(""); }}>Xóa bộ lọc</button>
    </div>}
  </>;
}

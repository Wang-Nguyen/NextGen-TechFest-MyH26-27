"use client";

import RegistrationQrDialog from "../../registration-qr-dialog";
import { showProgramQr } from "../program-attendance-action";
import AssessmentSelect from "../assessment-select";
import { ClipboardList, Eye, Search, Users } from "lucide-react";
import AdminAssessmentForm from "./admin-form";
import Link from "next/link";
import { useState } from "react";

const states: Record<string, string> = { review: "Chờ duyệt", approved: "Đã duyệt", public: "Đang công bố", draft: "Bản nháp", published: "Đang mở", closed: "Đã đóng", archived: "Lưu trữ" };
type Version = { reviewOnly?: boolean; document?: boolean; id: string; title: string; version: number; track: string; state: string; published: boolean; hidden: boolean };

export default function VersionList({ versions, base, canDelete }: { versions: Version[]; base: string; canDelete: boolean }) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const term = query.trim().toLowerCase();
  const matches = versions.filter(item => (item.hidden ? state === "hidden" : !state || state === item.state) && item.title.toLowerCase().includes(term));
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
          <option value="hidden">Đã xóa khỏi danh sách</option>
          {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </AssessmentSelect>
      </label>
      <span role="status">{matches.length} phiên bản</span>
    </div>
    {matches.length ? <div className="table-scroll"><table className="review-table version-list">
      <thead><tr><th>STT</th><th>Tên bộ đề</th><th>Loại bài</th><th>Phiên bản</th><th>Trạng thái</th><th aria-label="Thao tác" /></tr></thead>
      <tbody>{matches.map((item, index) => <tr key={item.id}>
        <td>{index + 1}</td>
        <td><Link href={item.document ? `${base}/ngan-hang/${item.id}` : `${base}/${item.id}`} className="review-name">{item.title}</Link>
          {item.document && <small className="bank-document-label">Tài liệu</small>}</td>
        <td>{item.track}</td><td>{item.version}</td>
        <td><span className="version-state" data-state={item.state}>{item.hidden ? "Đã xóa" : states[item.state]}</span></td>
        <td><div className="review-icons">
          {!item.hidden && (item.state === "published" || item.state === "public") &&
            <RegistrationQrDialog title={item.title} label="Hiện QR bài đánh giá"
              loadProgramImages={showProgramQr.bind(null, item.document ? "assessments" : "online", item.id)} />}
          {item.document ? <Link href={`${base}/ngan-hang/${item.id}`} title="Xem đề tài liệu"
            aria-label={`Xem đề tài liệu ${item.title}`}><Eye size={18} aria-hidden /></Link> : <>
            <Link href={`${base}/${item.id}`} title="Xem bộ đề" aria-label={`Xem bộ đề ${item.title}`}><Eye size={18} aria-hidden /></Link>
            {!item.hidden && <Link href={`${base}/${item.id}/cau-hoi`} title="Xem câu hỏi và đáp án" aria-label={`Xem câu hỏi và đáp án của ${item.title}`}><ClipboardList size={18} aria-hidden /></Link>}
            {!item.hidden && !item.reviewOnly && <Link href={`${base}/${item.id}/luot-lam-bai`} title="Danh sách người làm bài" aria-label={`Danh sách người làm bài của ${item.title}`}><Users size={18} aria-hidden /></Link>}
            {canDelete && !item.reviewOnly && !item.hidden && <AdminAssessmentForm operation="delete-version" id={item.id} label="Xóa bộ đề"
              confirmation={item.published ? `Gỡ “${item.title}” khỏi website và danh sách bộ đề? Người mới sẽ không thể bắt đầu. Các lượt làm và kết quả vẫn được giữ trong mục Đã xóa.` :
                `Xóa vĩnh viễn “${item.title}” (phiên bản ${item.version})? Thao tác này không thể hoàn tác.`} />}
          </>}
        </div></td>
      </tr>)}</tbody>
    </table></div> : <div className="definition-empty">Không tìm thấy bộ đề phù hợp.
      <button className="definition-clear" type="button" onClick={() => { setQuery(""); setState(""); }}>Xóa bộ lọc</button>
    </div>}
  </>;
}

"use client";

import { BookOpen, ListChecks, Search } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { useState, useTransition } from "react";
import { groupName, questionTypes, type AssessmentTrack } from "@/lib/assessment-model";
import { selectAssessmentQuestions } from "../actions";

type Page = NonNullable<Awaited<ReturnType<typeof selectAssessmentQuestions>>>;

export default function QuestionPicker({ track, original, initial }: { track: AssessmentTrack; original: string[]; initial: Page }) {
  const [selected, setSelected] = useState(original);
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [data, setData] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, transition] = useTransition();
  function load(search: string, page: number) {
    transition(async () => {
      try {
        const next = await selectAssessmentQuestions(track, search, page);
        if (!next) { setError(true); return; }
        setData(next);
        setApplied(search);
        setError(false);
      } catch { setError(true); }
    });
  }
  return <section className="ops-block definition-picker">
    <div className="assessment-admin-links">
      <h2><ListChecks size={20} aria-hidden />Chọn câu hỏi từ ngân hàng</h2>
      <span className="definition-count" aria-live="polite">{selected.length}/150 câu đã chọn</span>
      {!!selected.length && <button type="button" className="definition-clear" onClick={() => setSelected([])}>Bỏ chọn tất cả</button>}
    </div>
    {selected.map(id => <input key={id} type="hidden" name="questionId" value={id} />)}
    <div className="definition-search">
      <label className="ops-field"><input type="search" aria-label="Tìm câu hỏi trong ngân hàng" placeholder="Tìm câu hỏi" maxLength={160} value={query}
        onChange={event => setQuery(event.target.value)} onKeyDown={event => {
          if (event.key === "Enter") { event.preventDefault(); if (!pending) load(query, 1); }
        }} /></label>
      <button type="button" className="festival-button outlined admin-button-refined" disabled={pending} onClick={() => load(query, 1)}>
        <Search size={16} aria-hidden />Tìm
      </button>
    </div>
    {error && <p className="form-error" role="alert">Chưa tải được câu hỏi.</p>}
    {pending && <p role="status">Đang tải câu hỏi…</p>}
    {!error && !pending && !data.items.length && <div className="definition-empty" role="status">
      <BookOpen size={22} aria-hidden />
      {applied ? <>Không tìm thấy câu hỏi phù hợp.
        <button className="definition-clear" type="button" onClick={() => { setQuery(""); load("", 1); }}>Xóa bộ lọc</button></> :
        <>Chưa có câu hỏi cho loại bài này.
          <a href={`${adminPath}/danh-gia-truc-tuyen/ngan-hang?loai=${track}`} target="_blank" rel="noopener">Mở ngân hàng câu hỏi ở thẻ mới</a></>}
    </div>}
    {data.items.map(item => <label className="definition-question" key={item.id}>
      <input type="checkbox" checked={selected.includes(item.id)} disabled={selected.length === 150 && !selected.includes(item.id)}
        onChange={event => setSelected(event.target.checked ? [...selected, item.id] : selected.filter(id => id !== item.id))} />
      <span>{item.prompt}<small>{groupName(item.group, track)} · {questionTypes[item.type]}</small></span>
    </label>)}
    {data.total > 20 && <div className="assessment-admin-links">
      <button type="button" className="festival-button outlined admin-button-compact" disabled={data.page <= 1 || pending} onClick={() => load(applied, data.page - 1)}>Trang trước</button>
      <span>Trang {data.page}/{Math.ceil(data.total / 20)}</span>
      <button type="button" className="festival-button outlined admin-button-compact" disabled={data.page * 20 >= data.total || pending} onClick={() => load(applied, data.page + 1)}>Trang sau</button>
    </div>}
  </section>;
}

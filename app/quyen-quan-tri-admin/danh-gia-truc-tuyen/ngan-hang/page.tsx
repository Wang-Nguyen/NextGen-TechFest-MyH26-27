import Link from "next/link";
import { notFound } from "next/navigation";
import { bankQuestion, bankQuestions } from "@/lib/assessment-store";
import { digitalGroups, groupName, interestGroups, questionTypes, skillGroups, type Question } from "@/lib/assessment-model";
import { assessmentAdmin, onlineAdminPath, validAdminId } from "../access";
import AdminAssessmentForm from "../admin-form";
import QuestionFields from "./question-fields";

export default async function AssessmentBank({ searchParams }: {
  searchParams: Promise<{ loai?: string; q?: string; trang?: string; kho?: string; sua?: string; nhom?: string; muc?: string }>;
}) {
  if (!await assessmentAdmin()) notFound();
  const params = await searchParams;
  const track = params.loai === "career" ? "career" : "digital";
  const search = typeof params.q === "string" ? params.q.slice(0, 160) : "";
  const archived = params.kho === "1";
  const groups = track === "digital" ? digitalGroups : { ...interestGroups, ...skillGroups, interest: "Sở thích nhiều nhóm" };
  const levels = { basic: "Cơ bản", intermediate: "Trung bình", advanced: "Nâng cao" };
  const group = typeof params.nhom === "string" && Object.hasOwn(groups, params.nhom) ? params.nhom : "";
  const difficulty = typeof params.muc === "string" && Object.hasOwn(levels, params.muc) ? params.muc : "";
  const data = bankQuestions(track, search, Number(params.trang) || 1, archived, 25, group, difficulty);
  const selected = validAdminId(params.sua) ? bankQuestion(params.sua) : undefined;
  const base = `${onlineAdminPath}/ngan-hang`;
  const filters = { loai: track, q: search, kho: archived ? "1" : "", nhom: group, muc: difficulty };
  const pageHref = (page: number) => `${base}?${new URLSearchParams({ ...filters, trang: String(page) })}`;
  return <>
    <div className="admin-page-intro ops-module-intro"><h1>Ngân hàng câu hỏi</h1></div>
    <section className="ops-block">
      <h2>Danh sách câu hỏi</h2>
      <form className="assessment-admin-links">
        <label>Loại bài <select name="loai" defaultValue={track}><option value="digital">Năng lực số</option><option value="career">Nghề nghiệp</option></select></label>
        <label>Tìm câu hỏi <input name="q" defaultValue={search} maxLength={160} /></label>
        <label>Nhóm <select name="nhom" defaultValue={group}><option value="">Tất cả</option>{Object.entries(groups).map(([key, label]) =>
          <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Độ khó <select name="muc" defaultValue={difficulty}><option value="">Tất cả</option>{Object.entries(levels).map(([key, label]) =>
          <option key={key} value={key}>{label}</option>)}</select></label>
        <label><input type="checkbox" name="kho" value="1" defaultChecked={archived} /> Đã lưu trữ</label>
        <button className="festival-button outlined admin-button-compact" type="submit">Lọc</button>
      </form>
      <div className="assessment-admin-links">
        <a href={`${onlineAdminPath}/excel?mau=1&loai=${track}`}>Tải Excel mẫu</a>
        <a href={`${onlineAdminPath}/excel?${new URLSearchParams(filters)}`}>Xuất Excel ngân hàng</a>
      </div>
      {data.items.length ? <ul className="assessment-admin-list">{data.items.map(({ id, question }) => <li key={id}>
        <details><summary>{question.prompt}</summary>
          <p>{questionTypes[question.type]} · {groupName(question.group, track)} · {question.difficulty ?? "Chưa phân độ khó"}</p>
          {question.options.length > 0 && <ul>{question.options.map(option => <li key={option.id}>
            {option.label}{question.answer.includes(option.id) ? " · Đáp án" : ""}
          </li>)}</ul>}
          {question.image && <a href={question.image.src}>{question.image.alt}</a>}
          {question.explanation && <p>{question.explanation}</p>}
        </details>
        <div className="assessment-admin-links">
          {!archived && <Link href={`${pageHref(data.page)}&sua=${id}#soan-cau-hoi`}>Sửa</Link>}
          {!archived && <AdminAssessmentForm operation="archive-question" id={id} label="Lưu trữ" confirmation="Lưu trữ câu hỏi này?" />}
          <AdminAssessmentForm operation="delete-question" id={id} label="Xóa" confirmation="Xóa câu hỏi chưa từng dùng trong bộ đề?" />
        </div>
      </li>)}</ul> : <p className="ops-empty">Chưa có câu hỏi phù hợp.</p>}
      {data.total > 25 && <nav className="assessment-admin-links" aria-label="Phân trang câu hỏi">
        {data.page > 1 && <Link href={pageHref(data.page - 1)}>Trang trước</Link>}
        <span>Trang {data.page}/{Math.ceil(data.total / 25)}</span>
        {data.page * 25 < data.total && <Link href={pageHref(data.page + 1)}>Trang sau</Link>}
      </nav>}
    </section>
    <section className="ops-block" id="soan-cau-hoi">
      <h2>{selected ? "Sửa câu hỏi" : "Thêm câu hỏi"}</h2>
      <AdminAssessmentForm key={selected?.id ?? track} operation="bank" id={selected?.id} label="Lưu câu hỏi">
        <input type="hidden" name="track" value={selected?.track ?? track} />
        <QuestionFields track={selected?.track ?? track} question={selected ? JSON.parse(selected.body) as Question : undefined} />
        <label className="ops-field">Ảnh JPEG, PNG hoặc WebP<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
        <label className="ops-field">Mô tả ảnh khi tải ảnh mới<input name="alt" maxLength={240} /></label>
      </AdminAssessmentForm>
    </section>
    <section className="ops-block">
      <h2>Nhập câu hỏi từ Excel</h2>
      <AdminAssessmentForm operation="import" label="Kiểm tra và nhập">
        <input type="hidden" name="track" value={track} />
        <label className="ops-field">Tệp XLSX tối đa 1 MB<input name="workbook" type="file" accept=".xlsx" required /></label>
      </AdminAssessmentForm>
    </section>
  </>;
}

import AssessmentSelect from "../../assessment-select";
import { ArrowLeft, ChevronDown, Download, FileSpreadsheet, ListChecks, Pencil, Plus, Search, SlidersHorizontal, Upload } from "lucide-react";
import BankUpload from "./bank-upload";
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
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  const params = await searchParams;
  const track = params.loai === "career" ? "career" : "digital";
  const search = typeof params.q === "string" ? params.q.slice(0, 160) : "";
  const archived = params.kho === "1";
  const groups = track === "digital" ? digitalGroups : { ...interestGroups, ...skillGroups, interest: "Sở thích nhiều nhóm" };
  const levels = { basic: "Cơ bản", intermediate: "Trung bình", advanced: "Nâng cao" };
  const group = typeof params.nhom === "string" && Object.hasOwn(groups, params.nhom) ? params.nhom : "";
  const difficulty = typeof params.muc === "string" && Object.hasOwn(levels, params.muc) ? params.muc : "";
  const data = bankQuestions(track, search, Number(params.trang) || 1, archived, 25, group, difficulty,viewer);
  const editing = validAdminId(params.sua) ? bankQuestion(params.sua,viewer) : undefined;
  const selected = editing?.track === track && !editing.archived ? editing : undefined;
  const question = selected ? JSON.parse(selected.body) as Question : undefined;
  const base = `${onlineAdminPath}/cau-hoi-le`;
  const filters = { loai: track, q: search, kho: archived ? "1" : "", nhom: group, muc: difficulty };
  const pageHref = (page: number) => `${base}?${new URLSearchParams({ ...filters, trang: String(page) })}`;
  const trackLabel = track === "digital" ? "Năng lực số" : "Nghề nghiệp";
  const filtered = Boolean(group || search || difficulty || archived);
  const secondary = "festival-button outlined admin-button-refined";
  return <>
    <header className="version-heading">
      <h1 className="definition-title">Quản lý câu hỏi lẻ</h1>
      <div className="assessment-admin-links">
        <a className={secondary} href="#nhap-excel"><Upload size={16} aria-hidden />Nhập Excel</a>
        <Link className="admin-primary" href={selected ? pageHref(data.page) + "#soan-cau-hoi" : "#soan-cau-hoi"}>
          <Plus size={17} aria-hidden />Thêm câu hỏi
        </Link>
      </div>
    </header>
    <section className="ops-block bank-panel" id="danh-sach-cau-hoi">
      <div className="bank-heading">
        <h2><ListChecks size={19} aria-hidden />Danh sách câu hỏi <span>{data.total}</span></h2>
        <a className={secondary} href={`${onlineAdminPath}/excel?${new URLSearchParams(filters)}`}>
          <Download size={16} aria-hidden />Xuất Excel ngân hàng
        </a>
      </div>
      <nav className="bank-tracks" aria-label="Loại bài">
        {(["digital", "career"] as const).map(kind => <Link key={kind} aria-current={kind === track ? "page" : undefined}
          href={`${base}?loai=${kind}`}>{kind === "digital" ? "Năng lực số" : "Nghề nghiệp"}</Link>)}
      </nav>
      <form className="bank-filter" role="search" aria-label="Lọc câu hỏi" key={pageHref(1)}>
        <input type="hidden" name="loai" value={track} />
        <label className="ops-field">Tìm câu hỏi
          <span><Search size={17} aria-hidden /><input type="search" name="q" placeholder="Nhập từ khóa" defaultValue={search} maxLength={160} /></span>
        </label>
        <label className="ops-field">Nhóm đánh giá<AssessmentSelect name="nhom" defaultValue={group}><option value="">Tất cả nhóm</option>{Object.entries(groups).map(([key, label]) =>
          <option key={key} value={key}>{label}</option>)}</AssessmentSelect></label>
        <label className="ops-field">Độ khó<AssessmentSelect name="muc" defaultValue={difficulty}><option value="">Tất cả</option>{Object.entries(levels).map(([key, label]) =>
          <option key={key} value={key}>{label}</option>)}</AssessmentSelect></label>
        <label className="ops-field">Trạng thái<AssessmentSelect name="kho" defaultValue={archived ? "1" : ""}>
          <option value="">Đang dùng</option><option value="1">Đã lưu trữ</option>
        </AssessmentSelect></label>
        <button className="festival-button filled admin-button-refined" type="submit"><SlidersHorizontal size={16} aria-hidden />Lọc</button>
      </form>
      {filtered && <Link className="definition-clear" href={`${base}?loai=${track}`}>Xóa bộ lọc</Link>}
      {data.items.length ? <ul className="assessment-admin-list bank-list">{data.items.map(({ id, question, editable }) => <li key={id}>
        <details><summary><ChevronDown size={17} aria-hidden /><span>{question.prompt}
          <small>{questionTypes[question.type]} · {groupName(question.group, track)} · {question.difficulty ? levels[question.difficulty] : "Chưa phân độ khó"}</small>
        </span></summary>
          {question.context && <p>{question.context}</p>}
          {question.options.length > 0 && <ul>{question.options.map(option => <li key={option.id}>
            {option.label}{question.answer.includes(option.id) && <strong> · Đáp án đúng</strong>}
          </li>)}</ul>}
          {question.image && <a href={question.image.src}>{question.image.alt}</a>}
          {question.explanation && <p>{question.explanation}</p>}
        </details>
        <div className="assessment-admin-links">
          {editable && !archived && <Link className="festival-button outlined admin-button-compact" href={`${pageHref(data.page)}&sua=${id}#soan-cau-hoi`}>Sửa</Link>}
          {!archived && <AdminAssessmentForm operation="archive-question" id={id} label="Lưu trữ" confirmation="Lưu trữ câu hỏi này?" />}
          {editable && <AdminAssessmentForm operation="delete-question" id={id} label="Xóa" confirmation="Xóa câu hỏi chưa từng dùng trong bộ đề?" />}
        </div>
      </li>)}</ul> : <div className="definition-empty"><ListChecks size={22} aria-hidden />
        {filtered ? "Không có câu hỏi phù hợp với bộ lọc." : `Chưa có câu hỏi cho bài ${trackLabel}. Thêm câu hỏi hoặc nhập từ Excel để bắt đầu.`}
      </div>}
      {data.total > 25 && <nav className="assessment-admin-links" aria-label="Phân trang câu hỏi">
        {data.page > 1 && <Link className={secondary} href={pageHref(data.page - 1)}>Trang trước</Link>}
        <span>Trang {data.page}/{Math.ceil(data.total / 25)}</span>
        {data.page * 25 < data.total && <Link className={secondary} href={pageHref(data.page + 1)}>Trang sau</Link>}
      </nav>}
    </section>
    <section className="ops-block bank-panel" id="nhap-excel">
      <div className="bank-heading"><h2><FileSpreadsheet size={19} aria-hidden />Nhập câu hỏi từ Excel</h2><span>{trackLabel}</span></div>
      <AdminAssessmentForm key={track} operation="import" label="Kiểm tra và nhập">
        <input type="hidden" name="track" value={track} />
        <div className="bank-import">
          <BankUpload kind="workbook" />
          <div>
            <h3>Tệp mẫu {trackLabel}</h3>
            <p>Giữ tiêu đề cột. Mỗi dòng một câu, tối đa 150 câu.</p>
            <a className={secondary} href={`${onlineAdminPath}/excel?mau=1&loai=${track}`}><Download size={16} aria-hidden />Tải Excel mẫu</a>
          </div>
        </div>
      </AdminAssessmentForm>
    </section>
    <section className="ops-block bank-panel" id="soan-cau-hoi">
      <div className="bank-heading">
        <h2><Pencil size={18} aria-hidden />{selected ? "Sửa câu hỏi" : "Thêm câu hỏi"}</h2>
        {selected ? <Link className={`${secondary} ops-back-action`} href={pageHref(data.page) + "#soan-cau-hoi"}><ArrowLeft size={16} aria-hidden/>Hủy chỉnh sửa</Link> : <span>{trackLabel}</span>}
      </div>
      <AdminAssessmentForm key={selected?.id ?? track} operation="bank" id={selected?.id} label="Lưu">
        <input type="hidden" name="track" value={track} />
        <QuestionFields track={track} question={question} />
        <BankUpload kind="image" image={question?.image} />
      </AdminAssessmentForm>
    </section>
  </>;
}

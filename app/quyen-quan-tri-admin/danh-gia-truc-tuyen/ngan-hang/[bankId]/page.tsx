import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { assessmentLetters } from "@/lib/admin-import-columns";
import { assessmentBankStatus, rows } from "@/lib/admin-operations";
import { readAssessmentMcq } from "@/lib/assessment-mcq";
import { assessmentPdfText, parseAssessmentText } from "@/lib/assessment-docx";
import { assessmentAdmin, onlineAdminPath, validAdminId } from "../../access";
import AdminAssessmentForm from "../../admin-form";
import AssessmentSelect from "../../../assessment-select";

export default async function PrepareDocument({ params }: { params: Promise<{ bankId: string }> }) {
  const { bankId } = await params;
  if (!await assessmentAdmin() || !validAdminId(bankId)) notFound();
  const [doc] = rows(`SELECT b.title,b.settings,b.questions,b.document,k.answers,${assessmentBankStatus} AS status
    FROM ops_banks b LEFT JOIN ops_bank_answer_keys k ON k.bank_id=b.id WHERE b.id=?`, bankId);
  if (!doc) notFound();
  const file: unknown = doc.document;
  const raw = file instanceof Uint8Array ? await assessmentPdfText(file) : String(doc.questions);
  const items = readAssessmentMcq(raw) ?? parseAssessmentText(raw, 150).questions;
  const keys: string[] = doc.answers ? JSON.parse(String(doc.answers)) : [];
  const content = items?.map((question, i) => [`Câu ${i + 1}: ${question.prompt}`,
    ...question.options.map((label, j) => `${assessmentLetters[j]}. ${label}`)].join("\n")).join("\n\n");
  return <>
    <header className="assessment-page-heading">
      <Link className="ops-program-back" href={`${onlineAdminPath}/ngan-hang`}><ArrowLeft size={16} aria-hidden />Ngân hàng câu hỏi</Link>
      <h1 className="definition-title">{doc.title}</h1>
    </header>
    <section className="ops-block bank-panel review-panel">
      <div className="bank-heading"><h2><ClipboardCheck size={19} aria-hidden />Thiết lập tự chấm</h2></div>
      <p className="supporting">Mỗi câu có một đáp án đúng và số điểm bằng nhau. Điểm bằng số câu đúng chia cho tổng số câu, quy đổi về thang 100. Kiểm tra bản nháp trước khi công bố.</p>
      {doc.status !== "approved" ? <p className="definition-empty">Đề đang chờ duyệt. Hãy duyệt đề tài liệu trước khi tạo bản trực tuyến.</p> :
        <AdminAssessmentForm operation="document" id={bankId} label="Tạo bản nháp tự chấm" primary>
          <div className="ops-grid ops-grid-two">
            <label className="ops-field">Tên đề trực tuyến<input name="title" defaultValue={String(doc.title)} maxLength={160} required /></label>
            <label className="ops-field">Thời lượng (phút)<input name="minutes" type="number" min={1} max={180} defaultValue={JSON.parse(String(doc.settings ?? "{}")).minutes ?? 25} required /></label>
          </div>
          {items ? <>
            <input type="hidden" name="content" value={content} />
            <ol className="review-questions">{items.map((question, i) => <li key={i}>
              <strong>{question.prompt}</strong>
              <label className="ops-field">Đáp án đúng câu {i + 1}
                <AssessmentSelect required name="key" defaultValue={keys[i] ?? ""}>
                  <option value="">Chọn đáp án</option>
                  {question.options.map((label, j) => <option key={j} value={assessmentLetters[j]}>{assessmentLetters[j]}. {label}</option>)}
                </AssessmentSelect>
              </label>
            </li>)}</ol>
          </> : <label className="ops-field">Nội dung đề và đáp án
            <small>Chưa tách được câu hỏi. Nhập mỗi câu theo mẫu bên dưới, kể cả khi PDF là ảnh quét.</small>
            <pre>{"Câu 1: Nội dung câu hỏi\nA. ...\nB. ...\nC. ...\nD. ...\nĐáp án: B"}</pre>
            <textarea name="content" rows={14} required maxLength={400000} defaultValue={raw} />
          </label>}
        </AdminAssessmentForm>}
    </section>
  </>;
}

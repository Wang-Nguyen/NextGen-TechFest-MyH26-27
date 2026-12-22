"use client";

import { useRef, useState, type ReactNode } from "react";
import { Save } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { enrolmentImportColumns } from "@/lib/admin-import-columns";
import AdminImportFile from "./admin-import-file";
import OperationForm from "./operation-form";
import { previewEnrolment } from "./operations-actions";

type Preview = "loading" | Awaited<ReturnType<typeof previewEnrolment>> | null;

export default function EnrolmentImportForm({ children }: { children: ReactNode }) {
  const [preview, setPreview] = useState<Preview>(null);
  const [fileVersion, setFileVersion] = useState(0);
  const request = useRef(0);
  const ready = preview !== null && preview !== "loading" && "rows" in preview;

  function reset() {
    request.current++;
    setPreview(null);
    setFileVersion(value => value + 1);
  }

  async function readFile(file: File | null) {
    if (!file) {
      reset();
      return;
    }
    const current = ++request.current;
    setPreview("loading");
    const form = new FormData();
    form.set("studentsFile", file);
    const result = await previewEnrolment(form).catch(() => ({
      message: "Chưa đọc được tệp. Hãy chọn lại tệp để thử lại.",
    }));
    if (request.current === current) setPreview(result);
  }

  return <OperationForm module="schools" operation="enrol" label="Lưu" editorial
    buttonIcon={<Save size={16} aria-hidden="true" />} submitDisabled={!ready} onSuccess={reset} onCancel={reset}>
    {children}
    <AdminImportFile key={fileVersion} name="studentsFile" label="Nhập danh sách từ Excel" template={`${adminPath}/mau-excel/cap-suat`}
      hint="Nhập từ dòng 6. Dùng email đăng ký tài khoản để cấp suất. Hệ thống bỏ qua email chưa đủ điều kiện hoặc đã có suất." onFileChange={readFile} />
    {preview === "loading" && <p className="supporting" role="status">Đang đọc danh sách…</p>}
    {ready && <>
      <p className="ops-success" role="status"><strong>{preview.count} học sinh/sinh viên</strong> đã đọc từ tệp.</p>
      <div className="table-scroll enrolment-import-preview-scroll" role="region" aria-label="Danh sách suất tham gia đã tải lên" tabIndex={0}>
        <table className="enrolment-import-preview-table" aria-label="Danh sách suất tham gia đã tải lên">
          <thead><tr>{enrolmentImportColumns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>{preview.rows.map(row => <tr key={row.line}>
            <td>{row.number}</td><td>{row.name}</td><td>{row.birthDate}</td><td>{row.studentId}</td>
            <td>{row.phone}</td><td>{row.email}</td><td>{row.issue ? "Dòng "+row.line+": "+row.issue : row.note}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
    {preview !== null && preview !== "loading" && "message" in preview &&
      <p className="form-error" role="alert">{preview.message}</p>}
  </OperationForm>;
}

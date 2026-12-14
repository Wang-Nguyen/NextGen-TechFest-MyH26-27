"use client";

import { Upload } from "lucide-react";
import { useState } from "react";
import { OperationField, OperationFieldError } from "./operation-field-error";

export default function AssessmentFileInput() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  return <OperationField required={false}>
    <span>Tệp đề bài</span>
    <span className="ops-assessment-file">
      <input aria-label="Tệp đề bài" type="file" name="assessmentFile" accept=".xlsx,.pdf,.txt"
        aria-describedby="assessment-file-hint" onChange={event => {
          const file = event.currentTarget.files?.[0];
          const excel = file?.name.toLowerCase().endsWith(".xlsx");
          if (file && file.size > (excel ? 1 : 4) * 1024 * 1024) {
            event.currentTarget.value = "";
            setName("");
            setError(`Tệp vượt quá ${excel ? 1 : 4} MB. Hãy chọn tệp nhỏ hơn.`);
            return;
          }
          setName(file?.name ?? "");
          setError("");
        }} />
      <span className="festival-button outlined admin-button-compact"><Upload size={15} aria-hidden="true" /> Chọn tệp</span>
      <span>{name || "Chưa chọn tệp"}</span>
    </span>
    <small id="assessment-file-hint">Tải mẫu XLSX, thay dòng ví dụ và điền đủ 20 câu cho bài số hoặc 12 câu cho bài nghề. Tệp Excel tối đa 1 MB. Có thể dùng PDF hoặc TXT UTF-8.</small>
    {error && <small className="ops-field-error" role="alert">{error}</small>}
    <OperationFieldError name="assessmentFile" />
  </OperationField>;
}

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
      <input aria-label="Tệp đề bài" type="file" name="assessmentFile" accept=".pdf,.txt,application/pdf,text/plain"
        aria-describedby="assessment-file-hint" onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file && file.size > 4 * 1024 * 1024) {
            event.currentTarget.value = "";
            setName("");
            setError("Tệp vượt quá 4 MB. Hãy chọn tệp nhỏ hơn.");
            return;
          }
          setName(file?.name ?? "");
          setError("");
        }} />
      <span className="festival-button outlined admin-button-compact"><Upload size={15} aria-hidden="true" /> Chọn tệp</span>
      <span>{name || "Chưa chọn tệp"}</span>
    </span>
    <small id="assessment-file-hint">PDF tối đa 4 MB hoặc TXT UTF-8, mỗi câu một dòng.</small>
    {error && <small className="ops-field-error" role="alert">{error}</small>}
    <OperationFieldError name="assessmentFile" />
  </OperationField>;
}

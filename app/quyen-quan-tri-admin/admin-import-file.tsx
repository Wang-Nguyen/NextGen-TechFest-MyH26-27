"use client";

import { Download, Upload, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { adminWorkbookMaxBytes } from "@/lib/admin-import-columns";
import { OperationFieldError } from "./operation-field-error";

export default function AdminImportFile({ name, label, template, hint, onFileChange }: {
  name: string;
  label: string;
  template: string | { docx: string; pdf: string };
  hint: string;
  onFileChange?: (file: File | null) => void;
}) {
  const allowDocuments = typeof template !== "string";
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");

  return <div className="ops-field">
    <span>{label}</span>
    <div className="admin-import-actions">
      <label className="ops-assessment-file">
        <input ref={input} type="file" name={name} aria-label={label} accept={allowDocuments ? ".docx,.pdf,.xlsx,.txt" : ".xlsx"}
          aria-describedby={hintId} onChange={event => {
            const file = event.currentTarget.files?.[0];
            const limit = allowDocuments && file && /\.(docx|pdf|txt)$/i.test(file.name) ? 4 * adminWorkbookMaxBytes : adminWorkbookMaxBytes;
            if (file && file.size > limit) {
              event.currentTarget.value = "";
              setFileName("");
              setError(`Tệp vượt quá ${limit / adminWorkbookMaxBytes} MB.`);
              onFileChange?.(null);
              return;
            }
            setFileName(file?.name ?? "");
            setError("");
            onFileChange?.(file ?? null);
          }} />
        <span className="festival-button outlined admin-button-refined"><Upload size={16} aria-hidden="true" /> Tải file lên</span>
      </label>
      {allowDocuments ? (["docx", "pdf"] as const).map(format => (
        <a key={format} className="festival-button outlined admin-button-refined" href={template[format]} download>
          <Download size={16} aria-hidden="true" /> Tải file mẫu {format.toUpperCase()}
        </a>
      )) : <a className="festival-button outlined admin-button-refined" href={template}>
        <Download size={16} aria-hidden="true" /> Tải file mẫu Excel
      </a>}
    </div>
    {fileName && <div className="admin-import-selection">
      <span className="admin-import-filename" role="status">{fileName}</span>
      <button type="button" className="admin-icon-button" aria-label="Bỏ tệp đã chọn" onClick={() => {
        if (!input.current) return;
        input.current.value = "";
        setFileName("");
        onFileChange?.(null);
        input.current.focus();
      }}><X size={16} aria-hidden="true" /></button>
    </div>}
    <small id={hintId}>{hint}</small>
    {error && <small className="ops-field-error" role="alert">{error}</small>}
    <OperationFieldError name={name} />
  </div>;
}

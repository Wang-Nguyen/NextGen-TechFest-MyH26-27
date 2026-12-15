"use client";

import { Download, FileCheck2, FileText, FileUp, Upload, X } from "lucide-react";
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

  const [dragging, setDragging] = useState(false);

  function selectFile(control: HTMLInputElement) {
    const file = control.files?.[0];
    const limit = allowDocuments && file && /\.(docx|pdf|txt)$/i.test(file.name) ? 4 * adminWorkbookMaxBytes : adminWorkbookMaxBytes;
    let message = "";
    if (file && allowDocuments && !/\.(docx|pdf|xlsx|txt)$/i.test(file.name)) message = "Chọn tệp DOCX, PDF, XLSX hoặc TXT.";
    else if (file && !file.size) message = "Tệp đã chọn không có nội dung.";
    else if (file && file.size > limit) message = `Tệp vượt quá ${limit / adminWorkbookMaxBytes} MB.`;
    if (message) control.value = "";
    setError(message);
    setFileName(message ? "" : file?.name ?? "");
    onFileChange?.(message ? null : file ?? null);
  }

  const picker = <input ref={input} type="file" name={name} aria-label={label}
    accept={allowDocuments ? ".docx,.pdf,.xlsx,.txt" : ".xlsx"}
    aria-describedby={hintId} onChange={event => selectFile(event.currentTarget)} />;
  const remove = <button type="button" className="admin-icon-button" aria-label="Bỏ tệp đã chọn" onClick={() => {
    if (!input.current) return;
    input.current.value = "";
    selectFile(input.current);
    input.current.focus();
  }}><X size={16} aria-hidden /></button>;
  const errors = <>
    {error && <small className="ops-field-error" role="alert">{error}</small>}
    <OperationFieldError name={name} />
  </>;

  if (allowDocuments) return <div className="assessment-files">
    <section className="ops-field">
      <h3><FileUp size={17} aria-hidden />{label}</h3>
      <div className="assessment-drop" data-dragging={dragging || undefined}
        onDragOver={event => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          setDragging(true);
        }}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          const control = input.current;
          if (!control || control.matches(":disabled")) return;
          if (event.dataTransfer.files.length !== 1) {
            setError("Mỗi lần chỉ kéo thả một tệp đề bài.");
            return;
          }
          control.files = event.dataTransfer.files;
          control.dispatchEvent(new Event("change", { bubbles: true }));
        }}>
        <label className="ops-assessment-file">
          {picker}
          {fileName ? <FileCheck2 size={23} aria-hidden /> : <Upload size={23} aria-hidden />}
          <strong role="status">{fileName || "Kéo thả tệp vào đây hoặc bấm để chọn"}</strong>
          <small id={hintId}>{fileName ? "Bấm để thay tệp" : "DOCX hoặc PDF · Tối đa 4 MB"}</small>
        </label>
        {fileName && remove}
      </div>
      {errors}
    </section>
    <section className="ops-field assessment-templates">
      <h3><Download size={17} aria-hidden />Tải file mẫu</h3>
      <div>
        <small>{hint}</small>
        <div className="admin-import-actions">
          {(["docx", "pdf"] as const).map(format =>
            <a key={format} className="festival-button outlined admin-button-refined" href={template[format]} download>
              <FileText size={17} aria-hidden />Tải file mẫu {format.toUpperCase()}
            </a>)}
        </div>
      </div>
    </section>
  </div>;

  return <div className="ops-field">
    <span>{label}</span>
    <div className="admin-import-actions">
      <label className="ops-assessment-file">
        {picker}
        <span className="festival-button outlined admin-button-refined"><Upload size={16} aria-hidden /> Tải file lên</span>
      </label>
      <a className="festival-button outlined admin-button-refined" href={template}>
        <Download size={16} aria-hidden /> Tải file mẫu Excel
      </a>
    </div>
    {fileName && <div className="admin-import-selection">
      <span className="admin-import-filename" role="status">{fileName}</span>
      {remove}
    </div>}
    <small id={hintId}>{hint}</small>
    {errors}
  </div>;
}

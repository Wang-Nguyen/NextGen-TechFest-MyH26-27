"use client";

import Image from "next/image";
import { FileSpreadsheet, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function BankUpload({ kind, image }: {
  kind: "workbook" | "image";
  image?: { src: string; alt: string };
}) {
  const excel = kind === "workbook";
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [removed, setRemoved] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const src = preview || (!removed && image?.src);
  const Icon = excel ? FileSpreadsheet : ImagePlus;
  const hint = excel ? "XLSX · Tối đa 1 MB" : "JPG, PNG hoặc WebP · Tối đa 3 MB";

  function choose(next?: File) {
    if (!input.current) return;
    const invalid = next && (!next.size || (excel ? !/\.xlsx$/i.test(next.name) || next.size > 1024 * 1024 :
      !["image/jpeg", "image/png", "image/webp"].includes(next.type) || next.size > 3 * 1024 * 1024));
    const transfer = new DataTransfer();
    const selected = invalid ? file : next;
    if (selected) transfer.items.add(selected);
    input.current.files = transfer.files;
    setError(invalid ? "Tệp không hợp lệ. " + hint : "");
    if (invalid) return;
    setFile(next);
    setPreview(next && !excel ? URL.createObjectURL(next) : "");
    setRemoved(false);
  }

  return <div className={excel ? "ops-field" : "bank-picture"}>
    {!excel && <h3>Ảnh minh họa</h3>}
    <div className="assessment-drop" data-dragging={dragging || undefined}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        if (event.dataTransfer.files.length !== 1) setError("Chỉ kéo thả một tệp mỗi lần.");
        else choose(event.dataTransfer.files[0]);
      }}>
      <label className="ops-assessment-file">
        <input ref={input} type="file" name={kind} required={excel} accept={excel ? ".xlsx" : "image/jpeg,image/png,image/webp"}
          aria-label={excel ? "Tệp XLSX tối đa 1 MB" : "Ảnh minh họa"}
          onChange={event => choose(event.target.files?.[0])} />
        {src ? <Image className="article-cover-preview" src={src} alt={file?.name || image?.alt || "Ảnh minh họa"}
          width={360} height={180} unoptimized /> : <Icon size={22} aria-hidden />}
        <strong role="status">{file?.name || (src ? "Thay ảnh" : excel ? "Kéo thả hoặc chọn tệp Excel" : "Kéo thả hoặc chọn ảnh")}</strong>
        <small>{hint}</small>
      </label>
      {file && <button type="button" className="admin-icon-button" aria-label="Bỏ tệp đã chọn" onClick={() => {
        choose();
        input.current?.focus();
      }}><X size={16} aria-hidden /></button>}
    </div>
    {error && <small className="ops-field-error" role="alert">{error}</small>}
    {!excel && file && <label className="ops-field">Mô tả ảnh<input name="alt" required maxLength={240} /></label>}
    {image && !file && <label className="bank-check"><input type="checkbox" name="removeImage"
      checked={removed} onChange={event => setRemoved(event.target.checked)} />Bỏ ảnh hiện tại</label>}
  </div>;
}

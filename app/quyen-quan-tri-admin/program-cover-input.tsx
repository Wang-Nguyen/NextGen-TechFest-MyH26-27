"use client";

import { useState } from "react";
import { OperationField, OperationFieldError } from "./operation-field-error";

export default function ProgramCoverInput({ current = "", alt = "" }: { current?: string; alt?: string }) {
  const isUpload = current.startsWith("/media-chuong-trinh/");
  const [source, setSource] = useState(current && !isUpload ? "url" : "file");
  const [url, setUrl] = useState(isUpload ? "" : current);
  const [remove, setRemove] = useState(false);
  const [description, setDescription] = useState(alt);
  const [fileError, setFileError] = useState("");
  const [hasFile, setHasFile] = useState(false);
  const descriptionRequired = Boolean(current || (source === "url" ? url.trim() : hasFile));

  return <fieldset className="ops-cover">
    <legend>Ảnh bìa</legend>
    {current && <label className="check-option">
      <input type="checkbox" name="removeCover" checked={remove} onChange={event => {
        setRemove(event.target.checked);
        setFileError("");
        setHasFile(false);
      }} />
      Bỏ ảnh bìa hiện tại
      <OperationFieldError name="removeCover" />
    </label>}
    {!remove && <>
      <div className="ops-cover-options">
        <label className="check-option"><input type="radio" name="coverSource" value="file" checked={source === "file"}
          onChange={() => setSource("file")} /> Tải ảnh lên</label>
        <label className="check-option"><input type="radio" name="coverSource" value="url" checked={source === "url"}
          onChange={() => {
            setSource("url");
            setFileError("");
            setHasFile(false);
          }} /> Dùng liên kết ảnh</label>
      </div>
      {source === "file" ? <label className="ops-field">
        <span>Tệp JPG, PNG hoặc WebP (tối đa 750 KB)</span>
        <input type="file" name="coverFile" accept="image/jpeg,image/png,image/webp" aria-invalid={Boolean(fileError) || undefined}
          onChange={event => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            const message = !file ? "" : file.size > 750_000 ? "Ảnh bìa tối đa 750 KB."
              : file.size === 0 ? "Tệp ảnh bìa đang rỗng." : "";
            input.setCustomValidity(message);
            setFileError(message);
            setHasFile(Boolean(file));
          }} />
        {current && <small>Chọn tệp mới để thay ảnh hiện tại.</small>}
        {fileError && <small className="ops-field-error" role="alert">{fileError}</small>}
        <OperationFieldError name="coverFile" />
      </label> : <label className="ops-field">
        <span>Liên kết HTTPS của ảnh bìa</span>
        <input name="coverUrl" type="url" maxLength={1000} value={url} onChange={event => setUrl(event.target.value)} />
        <OperationFieldError name="coverUrl" />
      </label>}
      <OperationField required={descriptionRequired}>
        <span>Mô tả ảnh bìa{descriptionRequired ? " *" : ""}</span>
        <input name="coverAlt" maxLength={160} required={descriptionRequired} value={description}
          onChange={event => setDescription(event.target.value)} />
        <OperationFieldError name="coverAlt" />
      </OperationField>
    </>}
  </fieldset>;
}

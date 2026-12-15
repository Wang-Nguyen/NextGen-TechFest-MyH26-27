"use client";

import Image from "next/image";
import { Copy, Upload } from "lucide-react";
import { useState } from "react";
import { articleLibraryImagePath } from "@/lib/article-document";
import OperationForm from "./operation-form";

export default function MediaLibrary({ images, canUpload }: {
  images: { id: string; name: string }[];
  canUpload: boolean;
}) {
  const [message, setMessage] = useState("");
  return <>
    {canUpload && <OperationForm module="content" operation="media-upload" label="Tải ảnh lên"
      buttonIcon={<Upload size={16} aria-hidden />} showCancel={false} onSuccess={() => setMessage("")}>
      <label className="ops-field">Chọn ảnh công khai
        <input type="file" name="mediaFile" accept="image/jpeg,image/png,image/webp" required />
        <small>JPG, PNG hoặc WebP, tối đa 750 KB. Ai có đường dẫn đều xem được ảnh.</small>
      </label>
    </OperationForm>}
    <p role="status">{message || (images.length ? "Sao chép đường dẫn rồi dán vào ô liên kết khi chèn ảnh trong bài viết." : "Chưa có ảnh trong thư viện.")}</p>
    <div className="library-grid">{images.map(({ id, name }) => {
      const path = articleLibraryImagePath + id;
      return <article key={id}>
        <a href={path} target="_blank" rel="noopener noreferrer">
          <Image unoptimized src={path} alt={name} width={320} height={180} />
        </a>
        <strong>{name}</strong>
        <input readOnly aria-label={`Đường dẫn ảnh ${name}`} value={path} onFocus={event => event.target.select()} />
        <button type="button" className="festival-button admin-button-refined" onClick={async event => {
          const input = event.currentTarget.previousElementSibling as HTMLInputElement;
          try {
            await navigator.clipboard.writeText(path);
            setMessage(`Đã sao chép đường dẫn ảnh ${name}.`);
          } catch {
            input.focus();
            input.select();
            setMessage("Đã chọn đường dẫn. Dùng lệnh Sao chép trên thiết bị của bạn.");
          }
        }}><Copy size={16} aria-hidden />Sao chép đường dẫn</button>
      </article>;
    })}</div>
  </>;
}

"use client";

import { QrCode, X } from "lucide-react";
import Image from "next/image";
import { useId, useRef } from "react";
import "./program-registration-qr.css";

export default function RegistrationQrDialog({ image, title, code, checkInOnly = false, label = "Hiện QR" }: {
  image: string;
  title: string;
  code?: string;
  checkInOnly?: boolean;
  label?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  return <>
    <button ref={trigger} className="registration-qr-trigger" type="button" aria-haspopup="dialog" aria-controls={`${id}-dialog`}
      aria-label={`${label} · ${title}`} onClick={() => dialog.current?.showModal()}>
      <QrCode size={16} aria-hidden="true" /> {label}
    </button>
    <dialog ref={dialog} className="registration-qr-dialog" id={`${id}-dialog`} aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-help`} onClose={() => trigger.current?.focus()}
      onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
      <div className="registration-qr-dialog-panel">
        <header className="registration-qr-dialog-heading">
          <div>
            <h2 id={`${id}-title`}>{checkInOnly ? "Mã QR check-in" : "Mã QR đăng ký"}</h2>
            <p>{title}</p>
          </div>
          <button type="button" autoFocus aria-label="Đóng hộp thoại QR" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="registration-qr-dialog-body">
          <Image src={image} alt={checkInOnly ? "Mã QR dùng để check-in tại ngày hội" : `Mã QR đăng ký ${title}`}
            width={256} height={256} unoptimized />
          {code && <code>{code}</code>}
          <p id={`${id}-help`}>{checkInOnly ? "Xuất trình mã này cho Ban tổ chức khi check-in." : "Xuất trình mã này cho Ban tổ chức khi check-in và check-out."}</p>
        </div>
        <footer>
          <button className="festival-button outlined" type="button" onClick={() => dialog.current?.close()}>Đóng</button>
        </footer>
      </div>
    </dialog>
  </>;
}

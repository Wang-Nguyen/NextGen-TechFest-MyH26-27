"use client";

import { QrCode, X } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState, useTransition } from "react";
import "./program-registration-qr.css";

type ProgramImages = { image?: string; checkoutImage?: string; message?: string };

export default function RegistrationQrDialog({ image, title, code, checkInOnly = false, label = "Hiện QR", loadProgramImages }: {
  image?: string;
  title: string;
  code?: string;
  checkInOnly?: boolean;
  label?: string;
  loadProgramImages?: () => Promise<ProgramImages>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [checkout, setCheckout] = useState(false);
  const [images, setImages] = useState<ProgramImages>();
  const [pending, startTransition] = useTransition();
  const checkIn = images?.image ?? image;
  const checkOut = images?.checkoutImage;
  const program = Boolean(loadProgramImages);
  const source = checkout ? checkOut : checkIn;

  function show() {
    dialog.current?.showModal();
    if (loadProgramImages && !checkIn && !pending) {
      startTransition(async () => {
        try {
          setImages(await loadProgramImages());
        } catch {
          setImages({ message: "Chưa mở được mã QR. Vui lòng thử lại." });
        }
      });
    }
  }

  return <>
    <button ref={trigger} className={`registration-qr-trigger${loadProgramImages ? " registration-qr-trigger-icon" : ""}`}
      type="button" aria-haspopup="dialog" aria-controls={`${id}-dialog`} title={loadProgramImages ? label : undefined}
      aria-label={`${label} · ${title}`} onClick={show}>
      <QrCode size={16} aria-hidden="true" /> {!loadProgramImages && label}
    </button>
    <dialog ref={dialog} className="registration-qr-dialog" id={`${id}-dialog`} aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-help`} onClose={() => trigger.current?.focus()}
      onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
      <div className="registration-qr-dialog-panel">
        <header className="registration-qr-dialog-heading">
          <div>
            <h2 id={`${id}-title`}>{program ? "Mã QR chương trình" : checkInOnly ? "Mã QR check-in" : "Mã QR đăng ký"}</h2>
            <p>{title}</p>
          </div>
          <button type="button" autoFocus aria-label="Đóng hộp thoại QR" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="registration-qr-dialog-body">
          {checkOut && <div className="registration-qr-switch" role="group" aria-label="Chọn mã điểm danh">
            <button type="button" aria-pressed={!checkout} onClick={() => setCheckout(false)}>Check-in</button>
            <button type="button" aria-pressed={checkout} onClick={() => setCheckout(true)}>Check-out</button>
          </div>}
          {source && <Image src={source}
            alt={program ? `Mã QR ${checkout ? "check-out" : "check-in"} ${title}`
              : checkInOnly ? "Mã QR dùng để check-in tại ngày hội" : `Mã QR đăng ký ${title}`}
            width={256} height={256} unoptimized />}
          {code && <code>{code}</code>}
          <p id={`${id}-help`} role={!source ? (pending ? "status" : "alert") : undefined}>{!source
            ? pending ? "Đang mở mã QR…" : images?.message ?? "Chưa mở được mã QR."
            : program ? `Chiếu mã này để người tham gia tự ${checkout ? "check-out" : "check-in"}.`
            : checkInOnly ? "Xuất trình mã này cho Ban tổ chức khi check-in." : "Xuất trình mã này cho Ban tổ chức khi check-in và check-out."}</p>
        </div>
        <footer>
          <button className="festival-button outlined" type="button" onClick={() => dialog.current?.close()}>Đóng</button>
        </footer>
      </div>
    </dialog>
  </>;
}

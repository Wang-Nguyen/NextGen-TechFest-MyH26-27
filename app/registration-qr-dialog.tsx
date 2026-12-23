"use client";

import { QrCode, X } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState, useTransition } from "react";
import "./program-registration-qr.css";

type ProgramImages = {
  image?: string; checkoutImage?: string; message?: string; assessment?: boolean;
  activities?: { title: string; day: string; time: string; image: string }[];
};

export default function RegistrationQrDialog({ image, title, code, issuedPass = false, label = "Hiện QR", loadProgramImages }: {
  image?: string;
  title: string;
  code?: string;
  issuedPass?: boolean;
  label?: string;
  loadProgramImages?: () => Promise<ProgramImages>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [selected, setSelected] = useState(-1);
  const checkout = selected === -2;
  const [images, setImages] = useState<ProgramImages>();
  const [pending, startTransition] = useTransition();
  const checkIn = images?.image ?? image;
  const checkOut = images?.checkoutImage;
  const program = Boolean(loadProgramImages);
  const activity = images?.activities?.[selected];
  const source = activity?.image ?? (checkout ? checkOut : checkIn);
  const direction = activity?.title ?? (images?.assessment ? "điểm danh bài đánh giá" : checkout ? "check-out" : "check-in");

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

  const iconOnly = issuedPass || !!loadProgramImages;
  return <>
    <button ref={trigger} className={`registration-qr-trigger${iconOnly ? " registration-qr-trigger-icon" : ""}`}
      type="button" aria-haspopup="dialog" aria-controls={`${id}-dialog`} title={iconOnly ? label : undefined}
      aria-label={`${label} · ${title}`} onClick={show}>
      <QrCode size={16} aria-hidden="true" />{!iconOnly && label}
    </button>
    <dialog ref={dialog} className="registration-qr-dialog" id={`${id}-dialog`} aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-help`} onClose={() => trigger.current?.focus()}
      onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
      <div className="registration-qr-dialog-panel" data-assessment={!!images?.assessment}>
        <header className="registration-qr-dialog-heading">
          {images?.assessment && <QrCode className="qr-assessment-icon" size={22} aria-hidden />}
          <div>
            <h2 id={`${id}-title`}>{images?.assessment ? "Mã QR bài đánh giá" : program ? "Mã QR chương trình" : issuedPass ? "Mã QR suất tham gia" : "Mã QR đăng ký"}</h2>
            <p>{title}</p>
          </div>
          <button type="button" autoFocus aria-label="Đóng hộp thoại QR" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="registration-qr-dialog-body">
          {checkOut && <div className="registration-qr-switch" role="group" aria-label="Chọn mã điểm danh">
            <button type="button" aria-pressed={selected === -1} onClick={() => setSelected(-1)}>Check-in</button>
            <button type="button" aria-pressed={checkout} onClick={() => setSelected(-2)}>Check-out</button>
          </div>}
          {!!images?.activities?.length && <select className="qr-activity-select" aria-label="Mã QR hoạt động"
            value={selected < 0 ? -1 : selected} onChange={event => setSelected(Number(event.target.value))}>
            <option value={-1}>Chọn hoạt động ({images.activities.length})</option>
            {images.activities.map((item, index) => <option key={index} value={index}>
              {index + 1}. {item.title} · {item.day.split("-").reverse().join("/")} {item.time}
            </option>)}
          </select>}
          {activity && <strong>{activity.title}</strong>}
          {source && <Image src={source}
            alt={program ? `Mã QR ${direction} ${title}`
              : `Mã QR ${issuedPass ? "suất tham gia" : "đăng ký"} ${title}`}
            width={256} height={256} unoptimized />}
          {code && <code>{code}</code>}
          <p id={`${id}-help`} role={!source ? (pending ? "status" : "alert") : undefined}>{!source
            ? pending ? "Đang mở mã QR…" : images?.message ?? "Chưa mở được mã QR."
            : images?.assessment ? "Quét mã để điểm danh."
            : activity ? "Chiếu mã này để người tham gia quét và ghi nhận tham gia."
            : program ? `Chiếu mã này để người tham gia tự ${checkout ? "check-out" : "check-in"}.`
            : "Xuất trình mã này cho Ban tổ chức khi check-in và check-out."}</p>
        </div>
        <footer>
          <button className="festival-button outlined" type="button" onClick={() => dialog.current?.close()}>Đóng</button>
        </footer>
      </div>
    </dialog>
  </>;
}

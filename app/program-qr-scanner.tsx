"use client";

import { QrCode, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useId, useRef, useState } from "react";
import type { ProgramKind } from "@/lib/program-editorial";
import AttendanceCamera from "./attendance-camera";
import { resolveProgramAttendanceScan } from "./diem-danh-chuong-trinh/shared-attendance-action";
import "./program-registration-qr.css";

export default function ProgramQrScanner({ kind, id, enabled }: { kind: ProgramKind; id: string; enabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const scanSession = useRef(0);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const onRead = useCallback(async (payload: string) => {
    const currentScan = scanSession.current;
    const path = await resolveProgramAttendanceScan(kind, id, payload);
    if (scanSession.current !== currentScan || !dialog.current?.open) return;
    if (!path) return "Hãy quét mã check-in hoặc check-out đang hoạt động của chương trình này.";
    dialog.current.close();
    router.push(path);
  }, [kind, id, router]);

  return <>
    <button ref={trigger} className="festival-button outlined" type="button" disabled={!enabled}
      aria-haspopup="dialog" aria-controls={titleId + "-dialog"}
      title={enabled ? undefined : "Ban tổ chức chưa bật QR tự điểm danh."}
      onClick={() => { scanSession.current += 1; dialog.current?.showModal(); setOpen(true); }}>
      <QrCode size={17} aria-hidden="true" /> Quét QR check-in/check-out
    </button>
    <dialog ref={dialog} className="registration-qr-dialog" id={titleId + "-dialog"} aria-labelledby={titleId}
      onClose={() => { setOpen(false); trigger.current?.focus(); }}>
      <div className="registration-qr-dialog-panel">
        <header className="registration-qr-dialog-heading">
          <div>
            <h2 id={titleId}>Quét QR điểm danh</h2>
            <p>Đưa mã check-in hoặc check-out của Ban tổ chức vào khung hình.</p>
          </div>
          <button type="button" aria-label="Đóng camera" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
        </header>
        <div className="registration-qr-dialog-body">
          {open && <AttendanceCamera className="program-scan-camera" onRead={onRead}
            unavailableMessage="Trình duyệt chưa hỗ trợ camera. Bạn có thể mở mã QR bằng camera của điện thoại." />}
        </div>
      </div>
    </dialog>
  </>;
}

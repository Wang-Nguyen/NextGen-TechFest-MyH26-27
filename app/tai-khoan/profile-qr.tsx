"use client";

import { QrCode, X, ScanLine, CheckCircle2 } from "lucide-react";
import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import AttendanceCamera from "../attendance-camera";
import { scanFromProfile } from "../diem-danh-chuong-trinh/shared-attendance-action";
import "../program-registration-qr.css";

export default function ProfileQr({ image, name }: { image: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const session = useRef(0);
  const [scan, setScan] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof scanFromProfile>>>();
  function switchMode(next: boolean) {
    session.current++;
    setScan(next);
    setResult(undefined);
  }
  const read = useCallback(async (value: string) => {
    const current = session.current;
    const response = await scanFromProfile(value);
    if (session.current !== current || !dialog.current?.open) return;
    if (!response.ok) return response.message;
    setResult(response);
  }, []);

  return <>
    <button type="button" className="button profile-signout profile-qr-button" aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}><QrCode size={17} aria-hidden /> Quét QR</button>
    <dialog ref={dialog} className="registration-qr-dialog" aria-labelledby="profile-qr-title" onClose={() => switchMode(false)}>
      <div className="registration-qr-dialog-panel">
        <header className="registration-qr-dialog-heading">
          <div><h2 id="profile-qr-title">Quét QR</h2><p>{name}</p></div>
          <button type="button" aria-label="Đóng" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        <div className="registration-qr-dialog-body">
          <div className="registration-qr-switch" role="group" aria-label="Chế độ QR">
            <button type="button" aria-pressed={!scan} onClick={() => switchMode(false)}>QR cá nhân</button>
            <button type="button" aria-pressed={scan} onClick={() => switchMode(true)}>Quét QR</button>
          </div>
          {!scan ? <>
            <Image src={image} alt="Mã QR cá nhân" width={256} height={256} unoptimized />
            <p>Xuất trình mã này cho Ban tổ chức khi điểm danh.</p>
          </> : result ? <div role="status">
            <CheckCircle2 className="attendance-result-success" size={36} aria-hidden />
            <h3>{result.title}</h3><p>{result.message}</p>
            <button type="button" className="festival-button filled" onClick={() => switchMode(true)}>
              <ScanLine size={17} aria-hidden /> Quét tiếp</button>
          </div> : <>
            <AttendanceCamera className="program-scan-camera" onRead={read}
              unavailableMessage="Không mở được camera. Hãy cấp quyền hoặc dùng camera điện thoại để mở mã QR." />
            <p>Quét mã check-in, hoạt động, bài đánh giá hoặc check-out của Ban tổ chức.</p>
          </>}
        </div>
      </div>
    </dialog>
  </>;
}

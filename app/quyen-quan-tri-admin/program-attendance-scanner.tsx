"use client";

import { Camera, ClipboardCheck, X } from "lucide-react";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import type { ProgramKind } from "@/lib/program-editorial";
import { readProgramAttendanceCode } from "@/lib/program-attendance-code";
import { scanProgramAttendance } from "./program-attendance-action";

const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

function AttendanceCamera({ onRead }: { onRead: (payload: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let closed = false;
    const player = video.current!;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia || !context) {
        setMessage("Thiết bị này không hỗ trợ camera. Bạn có thể dùng đầu đọc QR.");
        return;
      }
      try {
        const { default: decodeQr } = await import("jsqr");
        if (closed) return;
        const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (closed) {
          opened.getTracks().forEach(track => track.stop());
          return;
        }
        stream = opened;
        player.srcObject = stream;
        await player.play();
        if (closed) return;
        timer = window.setInterval(() => {
          if (player.readyState < 2 || !player.videoWidth) return;
          const scale = Math.min(1, 640 / Math.max(player.videoWidth, player.videoHeight));
          const width = Math.round(player.videoWidth * scale);
          const height = Math.round(player.videoHeight * scale);
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          context!.drawImage(player, 0, 0, width, height);
          const frame = context!.getImageData(0, 0, width, height);
          const qr = decodeQr(frame.data, width, height, { inversionAttempts: "dontInvert" });
          if (!qr) return;
          if (!readProgramAttendanceCode(qr.data)) {
            setMessage("Hãy đưa mã QR đăng ký TechFest vào khung hình.");
            return;
          }
          window.clearInterval(timer);
          onRead(qr.data);
        }, 150);
      } catch {
        stream?.getTracks().forEach(track => track.stop());
        if (!closed) setMessage("Không mở được camera. Hãy kiểm tra quyền camera hoặc dùng đầu đọc QR.");
      }
    }

    void start();
    return () => {
      closed = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach(track => track.stop());
      player.srcObject = null;
    };
  }, [onRead]);

  return <div className="ops-scan-camera">
    <video ref={video} muted playsInline aria-label="Khung quét mã QR" />
    {message && <p className="supporting" role="status">{message}</p>}
  </div>;
}

export default function ProgramAttendanceScanner({ kind, id }: { kind: ProgramKind; id: string }) {
  const [result, action, pending] = useActionState(scanProgramAttendance.bind(null, kind, id), { ok: false, message: "", time: undefined });
  const [direction, setDirection] = useState("in");
  const [cameraOpen, setCameraOpen] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const code = useRef<HTMLInputElement>(null);
  const onRead = useCallback((payload: string) => {
    if (code.current) code.current.value = payload;
    setCameraOpen(false);
    form.current?.requestSubmit();
  }, []);

  return <form ref={form} action={action} onSubmit={() => setCameraOpen(false)} className="ops-form ops-program-scanner" aria-busy={pending}>
    <div className="ops-scan-fields">
      <label className="ops-field">Thao tác
        <select name="direction" value={direction} onChange={event => setDirection(event.target.value)}>
          <option value="in">Check-in</option>
          <option value="out">Check-out</option>
        </select>
      </label>
      <label className="ops-field">Mã QR đăng ký
        <input name="code" ref={code} required maxLength={50} autoComplete="off" spellCheck={false} />
      </label>
    </div>
    <div className="ops-submit">
      <button className="festival-button outlined admin-button-refined" type="button" disabled={pending}
        aria-expanded={cameraOpen} onClick={() => setCameraOpen(open => !open)}>
        {cameraOpen ? <X size={16} aria-hidden="true" /> : <Camera size={16} aria-hidden="true" />}
        {cameraOpen ? "Đóng camera" : "Quét bằng camera"}
      </button>
      <button className="festival-button filled admin-button-refined" type="submit" disabled={pending}>
        <ClipboardCheck size={16} aria-hidden="true" /> {pending ? "Đang ghi nhận…" : "Ghi nhận"}
      </button>
    </div>
    {cameraOpen && <AttendanceCamera onRead={onRead} />}
    {result.message && <p className={result.ok ? "ops-success" : "form-error"} role={result.ok ? "status" : "alert"}>
      {result.message}{result.time ? ` ${dateTime.format(result.time)}` : ""}
    </p>}
  </form>;
}

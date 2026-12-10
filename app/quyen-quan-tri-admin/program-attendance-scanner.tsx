"use client";

import { Camera, ClipboardCheck, X } from "lucide-react";
import { useActionState, useCallback, useRef, useState } from "react";
import type { ProgramKind } from "@/lib/program-editorial";
import { readProgramAttendanceCode } from "@/lib/program-attendance-code";
import { scanProgramAttendance } from "./program-attendance-action";
import AttendanceCamera from "../attendance-camera";

const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export default function ProgramAttendanceScanner({ kind, id }: { kind: ProgramKind; id: string }) {
  const [result, action, pending] = useActionState(scanProgramAttendance.bind(null, kind, id), { ok: false, message: "", time: undefined });
  const [direction, setDirection] = useState("in");
  const [cameraOpen, setCameraOpen] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const code = useRef<HTMLInputElement>(null);
  const onRead = useCallback((payload: string) => {
    if (!readProgramAttendanceCode(payload)) return "Hãy đưa mã QR đăng ký TechFest vào khung hình.";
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
    {cameraOpen && <AttendanceCamera className="ops-scan-camera" onRead={onRead}
      unavailableMessage="Thiết bị này không hỗ trợ camera. Bạn có thể dùng đầu đọc QR." />}
    {result.message && <p className={result.ok ? "ops-success" : "form-error"} role={result.ok ? "status" : "alert"}>
      {result.message}{result.time ? ` ${dateTime.format(result.time)}` : ""}
    </p>}
  </form>;
}

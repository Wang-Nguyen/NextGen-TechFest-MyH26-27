"use client";

import { Camera, ClipboardCheck, LogIn, LogOut, X } from "lucide-react";
import { useActionState, useCallback, useId, useRef, useState } from "react";
import type { ProgramKind } from "@/lib/program-editorial";
import { readAttendancePassCode, readPersonalCode, readProgramAttendanceCode } from "@/lib/program-attendance-code";
import { scanProgramAttendance } from "./program-attendance-action";
import AttendanceCamera from "../attendance-camera";

const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const scanOptions = {
  in: { title: "Check-in", description: "Ghi nhận người tham gia đến.", icon: LogIn },
  out: { title: "Check-out", description: "Ghi nhận người tham gia rời đi sau khi đã check-in.", icon: LogOut },
};
type Direction = keyof typeof scanOptions;

export default function ProgramAttendanceScanner({ kind, id }: { kind: ProgramKind; id: string }) {
  const [activeCamera, setActiveCamera] = useState<Direction | null>(null);
  return <div className="ops-program-scan-grid">
    {(["in", "out"] as const).map(direction =>
      <AttendanceScanForm key={direction} kind={kind} id={id} direction={direction}
        cameraOpen={activeCamera === direction}
        toggleCamera={() => setActiveCamera(current => current === direction ? null : direction)}
        closeCamera={() => setActiveCamera(current => current === direction ? null : current)} />
    )}
  </div>;
}

function AttendanceScanForm({ kind, id, direction, cameraOpen, toggleCamera, closeCamera }: {
  kind: ProgramKind; id: string; direction: Direction; cameraOpen: boolean; toggleCamera: () => void; closeCamera: () => void;
}) {
  const [result, action, pending] = useActionState(scanProgramAttendance.bind(null, kind, id), { ok: false, message: "", time: undefined });
  const titleId = useId();
  const { title, description, icon: Icon } = scanOptions[direction];
  const form = useRef<HTMLFormElement>(null);
  const code = useRef<HTMLInputElement>(null);
  const onRead = useCallback((payload: string) => {
    if (!readPersonalCode(payload) && !readProgramAttendanceCode(payload) && !(kind === "events" && readAttendancePassCode(payload))) {
      return "Hãy đưa mã QR điểm danh TechFest vào khung hình.";
    }
    if (code.current) code.current.value = payload;
    form.current?.requestSubmit();
  }, [kind]);

  return <form ref={form} action={action} onSubmit={closeCamera} className="ops-form ops-program-scanner"
    aria-labelledby={titleId} aria-busy={pending}>
    <header className="ops-scan-heading">
      <h3 id={titleId}><Icon size={19} aria-hidden="true" /> {title}</h3>
      <p className="supporting">{description}</p>
    </header>
    <input type="hidden" name="direction" value={direction} />
    <label className="ops-field">{kind === "events" ? "Mã tham gia hoặc mã QR đăng ký" : "Mã QR đăng ký"} hoặc QR cá nhân
      <input name="code" ref={code} required maxLength={50} autoComplete="off" spellCheck={false} />
    </label>
    <div className="ops-submit">
      <button className="festival-button outlined admin-button-refined" type="button" disabled={pending}
        aria-expanded={cameraOpen} onClick={toggleCamera}>
        {cameraOpen ? <X size={16} aria-hidden="true" /> : <Camera size={16} aria-hidden="true" />}
        {cameraOpen ? "Đóng camera" : "Quét bằng camera"}
      </button>
      <button className="festival-button filled admin-button-refined" type="submit" disabled={pending}>
        <ClipboardCheck size={16} aria-hidden="true" /> {pending ? "Đang ghi nhận…" : `Ghi nhận ${title.toLowerCase()}`}
      </button>
    </div>
    {cameraOpen && <AttendanceCamera className="ops-scan-camera" onRead={onRead}
      unavailableMessage="Thiết bị này không hỗ trợ camera. Bạn có thể dùng đầu đọc QR." />}
    {result.message && <p className={result.ok ? "ops-success" : "form-error"} role={result.ok ? "status" : "alert"}>
      {result.message}{result.time ? ` ${dateTime.format(result.time)}` : ""}
    </p>}
  </form>;
}

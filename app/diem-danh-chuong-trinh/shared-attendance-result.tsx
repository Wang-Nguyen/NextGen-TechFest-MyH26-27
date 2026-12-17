"use client";

import Link from "next/link";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef } from "react";
import "../program-registration-qr.css";

type Result = { ok: boolean; title?: string; message: string };

export default function SharedAttendanceResult({ direction, action, initialMessage }: {
  direction: "check-in" | "check-out" | "activity";
  action?: () => Promise<Result>;
  initialMessage?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const started = useRef(false);
  const [result, submit] = useActionState(async (): Promise<Result> => action?.() ?? {
    ok: false, message: "Mã QR chương trình không hợp lệ.",
  }, initialMessage ? { ok: false, message: initialMessage } : null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    if (!initialMessage && !started.current) {
      started.current = true;
      startTransition(() => submit());
    }
  }, [initialMessage, submit]);

  const label = direction === "activity" ? "Quét hoạt động" : direction === "check-in" ? "Check-in" : "Check-out";
  const heading = result ? `${label} ${result.ok ? "thành công" : "thất bại"}` : `Đang ghi nhận ${label}…`;
  return <>
    <p className="section container"><Link href="/tai-khoan" className="festival-button outlined">Về tài khoản</Link></p>
    <dialog ref={dialog} className="registration-qr-dialog" aria-labelledby="shared-attendance-title">
      <div className="registration-qr-dialog-panel">
        <header className="registration-qr-dialog-heading">
          <div>
            <h1 id="shared-attendance-title">{heading}</h1>
            {result?.title && <p>{result.title}</p>}
          </div>
          <button type="button" aria-label="Đóng thông báo điểm danh" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="registration-qr-dialog-body" role={result?.ok === false ? "alert" : "status"}>
          {result && (result.ok
            ? <CheckCircle2 size={43} className="attendance-result-success" aria-hidden="true" />
            : <CircleAlert size={43} className="attendance-result-error" aria-hidden="true" />)}
          <p>{result?.message ?? "Vui lòng chờ trong giây lát."}</p>
        </div>
        <footer><Link href="/tai-khoan" className="festival-button outlined">Về tài khoản</Link></footer>
      </div>
    </dialog>
  </>;
}

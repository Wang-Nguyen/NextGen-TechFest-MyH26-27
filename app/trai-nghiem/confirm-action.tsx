"use client";

import { useId, useRef } from "react";
import { Award, Send } from "lucide-react";

export default function ConfirmAction({ intent, disabled, onOpen }: {
  intent: "submit" | "release";
  disabled: boolean;
  onOpen?: () => boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const release = intent === "release";
  const Icon = release ? Award : Send;
  const label = release ? "Công bố kết quả" : "Nộp bài";
  return <>
    <button type="button" className="xp-main" disabled={disabled} aria-haspopup="dialog"
      onClick={() => {
        if (!onOpen || onOpen()) dialog.current?.showModal();
      }}>
      <Icon size={17} aria-hidden/>{label}
    </button>
    <dialog ref={dialog} className="xp-confirm" aria-labelledby={id} aria-describedby={id + "-note"}>
      <span><Icon size={26} aria-hidden/></span>
      <h2 id={id}>{label}?</h2>
      <p id={id + "-note"}>{release
        ? "Điểm sẽ được khóa. Người tham gia sẽ thấy điểm và nhận xét trong hồ sơ."
        : "Sau khi nộp, bạn chỉ có thể sửa bài khi Mentor yêu cầu bổ sung."}</p>
      <div>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>Hủy</button>
        <button type="submit" className="xp-main" name="intent" value={intent} disabled={disabled}
          formNoValidate={release} onClick={() => dialog.current?.close()}>
          {release ? "Công bố" : "Xác nhận nộp"}
        </button>
      </div>
    </dialog>
  </>;
}

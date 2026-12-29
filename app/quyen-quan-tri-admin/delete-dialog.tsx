"use client";

import { CircleCheck, LogOut, Trash2, X } from "lucide-react";
import { useId, useRef, type ReactNode, type RefObject } from "react";

type Props = {
  dialog?: RefObject<HTMLDialogElement | null>;
  kind?: "delete" | "confirm" | "discard";
  title: string;
  message: ReactNode;
  actionLabel?: string;
  busy?: boolean;
  onCancel?: () => void;
  onConfirm: (form: HTMLFormElement | null) => void;
};

export default function DeleteDialog(props: Props) {
  return <ConfirmationDialog {...props} kind="delete" />;
}

export function ConfirmationDialog({ dialog, title, message, actionLabel, busy, onCancel, onConfirm, kind = "confirm" }: Props) {
  const Icon = kind === "delete" ? Trash2 : kind === "discard" ? LogOut : CircleCheck;
  const action = actionLabel ?? (kind === "delete" ? "Xác nhận xóa" : kind === "discard" ? "Bỏ thay đổi" : "Xác nhận");
  const id = useId();
  function dismiss() {
    if (busy) return;
    dialog?.current?.close();
    onCancel?.();
  }
  return <dialog className="delete-dialog" data-kind={kind} ref={dialog ?? (node => {
    if (node && !node.open) node.showModal();
  })} aria-labelledby={id} aria-describedby={id + "-message"} aria-busy={busy}
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    <div className="delete-heading">
      <span aria-hidden="true"><Icon size={22} /></span>
      <h2 id={id}>{title}</h2>
      <button type="button" aria-label="Đóng" disabled={busy} onClick={dismiss}><X size={19} /></button>
    </div>
    <div className="delete-message" id={id + "-message"}>{message}</div>
    <div className="delete-actions">
      <button type="button" ref={node => { node?.setAttribute("autofocus", ""); }} disabled={busy} onClick={dismiss}><X size={16} aria-hidden/>{kind === "discard" ? "Tiếp tục chỉnh sửa" : "Hủy"}</button>
      <button type="button" disabled={busy} onClick={event => {
        dialog?.current?.close();
        onConfirm(event.currentTarget.form);
      }}><Icon size={16} aria-hidden="true" />{busy ? "Đang xử lý…" : action}</button>
    </div>
  </dialog>;
}

export function RemoveDraftItem({ label, onRemove, disabled, showText }: {
  label: string; onRemove: () => void; disabled?: boolean; showText?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className={showText ? "festival-button outlined admin-button-refined" : "ops-remove"}
      data-tone={showText ? "danger" : undefined}
      disabled={disabled} aria-label={label} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <Trash2 size={17} aria-hidden="true" />{showText && " Xóa câu"}
    </button>
    <DeleteDialog dialog={dialog} title={label} message={label + " khỏi biểu mẫu đang chỉnh sửa?"} onConfirm={onRemove} />
  </>;
}

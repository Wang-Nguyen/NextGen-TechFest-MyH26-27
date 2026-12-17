"use client";

import { Eye, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

export default function RowDetailsDialog({ title, label, icon, showText = false, children }: {
  title: string;
  label: string;
  icon?: ReactNode;
  showText?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);

  return <>
    <button type="button" className={showText ? "festival-button outlined admin-button-refined" : "admin-icon-button admin-details-trigger"} aria-label={label}
      aria-haspopup="dialog" title={label} onClick={() => {
        dialog.current?.showModal();
        setOpen(true);
      }}>
      {icon ?? <Eye size={19} aria-hidden="true" />}{showText && label}
    </button>
    <dialog ref={dialog} className="admin-staff-dialog admin-details-dialog" aria-labelledby={titleId} onClose={event => {
      if (event.target === event.currentTarget) setOpen(false);
    }}>
      <div className="admin-dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng chi tiết" onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {open && children}
    </dialog>
  </>;
}

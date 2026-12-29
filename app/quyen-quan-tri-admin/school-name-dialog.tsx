"use client";

import { useId, useRef, useState } from "react";
import { Pencil, X } from "lucide-react";
import OperationForm from "./operation-form";
import { OperationField, OperationFieldError } from "./operation-field-error";

export default function SchoolNameDialog({ schoolId, label }: { schoolId: string; label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);

  function showDialog() {
    setOpen(true);
    dialog.current?.showModal();
  }

  function closeDialog() {
    dialog.current?.close();
  }

  return <>
    <button type="button" className="festival-button outlined admin-icon-action" title="Sửa" aria-label="Sửa" aria-haspopup="dialog" onClick={showDialog}>
      <Pencil size={17} aria-hidden="true" />
    </button>
    <dialog ref={dialog} className="admin-staff-dialog school-name-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)}>
      <div className="admin-dialog-heading">
        <h2 id={titleId}>Sửa tên trường hoặc đơn vị</h2>
        <button type="button" className="admin-icon-button" aria-label="Đóng biểu mẫu" onClick={closeDialog}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {open && <OperationForm module="schools" operation="school-edit" record={schoolId} label="Lưu tên" editorial onSuccess={closeDialog}>
        <OperationField required><span>Tên trường hoặc đơn vị</span>
          <input name="label" defaultValue={label} maxLength={160} required autoFocus />
          <OperationFieldError name="label" />
        </OperationField>
      </OperationForm>}
    </dialog>
  </>;
}

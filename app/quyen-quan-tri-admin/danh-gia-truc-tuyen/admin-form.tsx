"use client";

import { useActionState, useRef, type ReactNode } from "react";
import { administerAssessment } from "./actions";

export default function AdminAssessmentForm({ operation, id, label, children, confirmation }: {
  operation: string; id?: string; label: string; children?: ReactNode; confirmation?: string;
}) {
  const [state, action, pending] = useActionState(administerAssessment, {});
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);
  return <form action={action} className="ops-form"
    onSubmit={event => {
      if (confirmation && !confirmed.current) {
        event.preventDefault();
        dialog.current?.showModal();
      }
      confirmed.current = false;
    }}>
    <input type="hidden" name="operation" value={operation} />
    {id && <input type="hidden" name="id" value={id} />}
    {children}
    <div className="ops-submit">
      <button className="festival-button outlined admin-button-compact" type="submit" disabled={pending}>{pending ? "Đang lưu…" : label}</button>
      {state.error && <p className="form-error ops-wrap" role="alert">{state.error}</p>}
      {state.message && <p className="ops-success" role="status">{state.message}</p>}
    </div>
    {confirmation && <dialog ref={dialog} className="ops-confirm-dialog" aria-label={label}>
      <h2>{label}</h2><p>{confirmation}</p>
      <div className="ops-confirm-actions">
        <button type="button" className="festival-button outlined" onClick={() => dialog.current?.close()}>Quay lại</button>
        <button type="button" className="festival-button filled" onClick={event => {
          confirmed.current = true;
          dialog.current?.close();
          event.currentTarget.form?.requestSubmit();
        }}>Xác nhận</button>
      </div>
    </dialog>}
  </form>;
}

"use client";

import Link from "next/link";
import { Archive, ArrowLeft, CopyPlus, Save, Upload } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { startTransition, useActionState, useRef, useState, type ReactNode } from "react";
import { administerAssessment } from "./actions";

export default function AdminAssessmentForm({ operation, id, label, children, confirmation, primary = false, archive = false }: {
  primary?: boolean; archive?: boolean;
  operation: string; id?: string; label: string; children?: ReactNode; confirmation?: string;
}) {
  const bank = operation === "bank" || operation === "import";
  const [revision, setRevision] = useState(0);
  const [state, action, pending] = useActionState(async (previous: Parameters<typeof administerAssessment>[0], data: FormData) => {
    const result = await administerAssessment(previous, data);
    if (!result.error && bank && !id) setRevision(value => value + 1);
    return result;
  }, {});
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);
  const editor = operation === "definition";
  return <form action={action} className={editor ? "ops-form definition-form" : "ops-form"}
    onSubmit={event => {
      if (editor || bank) {
        // Preserve entered values and selected files on validation errors.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
        return;
      }
      if (confirmation && !confirmed.current) {
        event.preventDefault();
        dialog.current?.showModal();
      }
      confirmed.current = false;
    }}>
    <input type="hidden" name="operation" value={operation} />
    {id && <input type="hidden" name="id" value={id} />}
    {bank ? <fieldset className="ops-form-controls" key={revision} disabled={pending}>{children}</fieldset> : children}
    <div className="ops-submit">
      {editor && <Link href={`${adminPath}/danh-gia-truc-tuyen`} className="festival-button outlined admin-button-refined">
        <ArrowLeft size={16} aria-hidden />Quay lại
      </Link>}
      <button className={editor || bank || primary ? "festival-button filled admin-button-refined" :
        operation === "demo" || operation === "state" ? "festival-button outlined admin-button-refined" : "festival-button outlined admin-button-compact"}
        type="submit" disabled={pending}>
        {(editor || operation === "bank") && <Save size={16} aria-hidden />}
        {(operation === "import" || primary) && <Upload size={16} aria-hidden />}
        {archive && <Archive size={16} aria-hidden />}
        {operation === "demo" && <CopyPlus size={16} aria-hidden />}
        {pending ? "Đang lưu…" : label}
      </button>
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

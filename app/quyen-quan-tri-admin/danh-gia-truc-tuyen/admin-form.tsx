"use client";

import { ConfirmationDialog } from "../delete-dialog";

import Link from "next/link";
import { Archive, ArrowLeft, Save, Upload, Trash2, Send, UserPlus, CircleStop } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { startTransition, useActionState, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { administerAssessment } from "./actions";

const subscribe = () => () => {};

export default function AdminAssessmentForm({ operation, id, label, children, confirmation, iconOnly = false, primary = false, archive = false }: {
  iconOnly?: boolean; primary?: boolean; archive?: boolean;
  operation: string; id?: string; label: string; children?: ReactNode; confirmation?: string;
}) {
  const bank = operation === "bank" || operation === "import";
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [revision, setRevision] = useState(0);
  const [state, action, pending] = useActionState(async (previous: Parameters<typeof administerAssessment>[0], data: FormData) => {
    const result = await administerAssessment(previous, data);
    if (!result.error && bank && !id) setRevision(value => value + 1);
    return result;
  }, {});
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);
  const editor = operation === "definition";
  const sample = operation === "sample";
  const remove = operation === "delete-version";
  return <form action={action} className={editor ? "ops-form definition-form" : "ops-form"}
    data-confirm-save={!confirmation && label.startsWith("Lưu") ? label : undefined}
    onSubmit={event => {
      if (editor || sample || bank || operation === "document") {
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
      {sample && <button type="button" className="festival-button outlined admin-button-refined ops-back-action"
        disabled={pending} onClick={event => event.currentTarget.closest("dialog")?.close()}>
        <ArrowLeft size={16} aria-hidden />Trở lại
      </button>}
      {editor && <Link href={`${adminPath}/danh-gia-truc-tuyen`} className="festival-button outlined admin-button-refined ops-back-action">
        <ArrowLeft size={16} aria-hidden />Quay lại
      </Link>}
      <button className={remove ? "version-delete" : iconOnly ? "review-action" : editor || sample || bank || primary || operation === "rename" ? "festival-button filled admin-button-refined" :
        "festival-button outlined admin-button-refined"}
        aria-label={remove || iconOnly ? label : undefined} title={remove || iconOnly ? label : undefined}
        type="submit" disabled={pending || (!!confirmation && !ready)}>
        {(editor || sample || operation === "bank" || operation === "rename") && <Save size={16} aria-hidden />}
        {remove && <Trash2 size={18} aria-hidden />}
        {operation === "release" && <Send size={16} aria-hidden />}
        {operation === "grant" && <UserPlus size={16} aria-hidden />}
        {operation === "state" && !archive && !primary && <CircleStop size={16} aria-hidden />}
        {(operation === "import" || primary) && <Upload size={16} aria-hidden />}
        {archive && <Archive size={16} aria-hidden />}
        {!remove && !iconOnly && (pending ? "Đang lưu…" : label)}
      </button>
      {state.error && <p className="form-error ops-wrap" role="alert">{state.error}</p>}
      {state.message && <p className="ops-success" role="status">{state.message}</p>}
    </div>
    {confirmation && <ConfirmationDialog dialog={dialog} title={label} message={confirmation}
      kind={remove || operation === "delete-question" ? "delete" : "confirm"} onConfirm={form => {
        confirmed.current = true;
        form?.requestSubmit();
      }} />}
  </form>;
}

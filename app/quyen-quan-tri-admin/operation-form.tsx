"use client";

import DeleteDialog from "./delete-dialog";

import { createContext, startTransition, useActionState, useContext, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRightLeft, ClipboardCheck, FolderPlus, MailPlus, RotateCcw, Save, School, Send, Ticket, UserCheck, UserPlus, X, type LucideIcon } from "lucide-react";
import { operate } from "./operations-actions";
import type { Module } from "@/lib/admin-operations";
import { OperationErrorContext } from "./operation-field-error";

type Result = { ok: boolean; message: string; field?: string };
export const CancelOperationContext = createContext<(() => void) | null>(null);

const operationIcons: Partial<Record<string, LucideIcon>> = {
  add: UserPlus,
  assign: UserCheck,
  bank: Send,
  "category-add": FolderPlus,
  check: ClipboardCheck,
  enrol: Ticket,
  group: Send,
  "profile-transfer": ArrowRightLeft,
  school: School,
};

export default function OperationForm({ module, operation, label, children, record, version, editorial = false, confirmation, buttonTone, buttonIcon, iconOnly = false, onSuccess, onCancel, cancelHref, cancelLabel = "Quay lại", successHref, showCancel = Boolean(children), submitDisabled = false, extraAction, actionHeading }: {
  module: Module; operation: string; label: string; children?: ReactNode; record?: string; version?: number; editorial?: boolean;
  confirmation?: { message: string; actionLabel: string }; buttonTone?: "success" | "danger"; buttonIcon?: ReactNode; iconOnly?: boolean; onSuccess?: () => void;
  onCancel?: () => void; cancelHref?: string; cancelLabel?: string; successHref?: string; showCancel?: boolean; submitDisabled?: boolean;
  extraAction?: ReactNode; actionHeading?: ReactNode;
}) {
  const router = useRouter();
  const manageValues = editorial || module === "sites" || (module === "contests" && Boolean(children));
  const cancelContainer = useContext(CancelOperationContext);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogId = useId();
  const [revision, setRevision] = useState(0);
  const [showFieldError, setShowFieldError] = useState(false);
  const [showResult, setShowResult] = useState(true);
  const ActionIcon = module === "participants" && operation === "add" ? MailPlus : operationIcons[operation] ?? Save;
  const CancelIcon = operation === "progress" ? RotateCcw : ArrowLeft;
  const icon = buttonIcon ?? <ActionIcon size={16} aria-hidden="true" />;
  const [state, action, pending] = useActionState(async (previous: Result, form: FormData): Promise<Result> => {
    const result = await operate(module, previous, form);
    if (result.ok) {
      if (manageValues) setRevision(value => value + 1);
      onSuccess?.();
      if (successHref) router.replace(successHref);
    }
    setShowFieldError(true);
    setShowResult(true);
    return result;
  }, { ok: false, message: "" });
  function submitForm(element: HTMLFormElement) {
    if (pending || submitDisabled) return;
    const form = new FormData(element);
    startTransition(() => action(form));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || submitDisabled) return;
    if (confirmation) {
      dialog.current?.showModal();
      return;
    }
    submitForm(event.currentTarget);
  }

  function cancel(button: HTMLButtonElement) {
    setRevision(value => value + 1);
    setShowFieldError(false);
    setShowResult(false);
    onCancel?.();
    if (cancelContainer) {
      cancelContainer();
      return;
    }
    const container = button.closest("dialog[open], details[open]");
    if (container instanceof HTMLDialogElement) container.close();
    if (container instanceof HTMLDetailsElement) {
      container.open = false;
      container.querySelector("summary")?.focus();
    }
  }
  const actions = <div className="ops-submit">
    {actionHeading}
    {extraAction}
    {showCancel && (cancelHref && !pending
      ? <Link className="festival-button outlined admin-button-refined ops-back-action" href={cancelHref}>
        <ArrowLeft size={16} aria-hidden="true" /> {cancelLabel}
      </Link>
      : <button className="festival-button outlined admin-button-refined ops-back-action" type="button" disabled={pending}
        onClick={event => cancel(event.currentTarget)}>
        <CancelIcon size={16} aria-hidden="true" /> {cancelLabel}
      </button>)}
    <button className={`festival-button filled${iconOnly ? " admin-icon-action" : buttonIcon ? "" : " admin-button-refined"}`}
      aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined} aria-busy={iconOnly && pending || undefined}
      data-tone={buttonTone} type="submit" disabled={pending || submitDisabled}>
      {icon}
      {!iconOnly && (pending ? "Đang lưu…" : label)}
    </button>
    {showResult && state.message && (!editorial || !state.field) && <p className={state.ok ? "ops-success" : "form-error"}
      role={state.ok ? "status" : "alert"}>{state.message}</p>}
    {confirmation && (operation.includes("delete") || operation === "program-clear" ?
      <DeleteDialog dialog={dialog} title={label} {...confirmation} onConfirm={form => { if (form) submitForm(form); }} /> :
      <dialog className="ops-confirm-dialog" ref={dialog}
      aria-labelledby={dialogId + "-title"} aria-describedby={dialogId + "-message"}>
      <h2 id={dialogId + "-title"}>{label}</h2>
      <p id={dialogId + "-message"}>{confirmation.message}</p>
      <div className="ops-confirm-actions">
        <button className="festival-button outlined admin-button-refined" type="button" onClick={() => dialog.current?.close()}>
          <X size={16} aria-hidden="true" /> Hủy
        </button>
        <button className="festival-button filled admin-button-refined" data-tone={buttonTone} type="button"
          onClick={event => {
            const form = event.currentTarget.form;
            dialog.current?.close();
            if (form) submitForm(form);
          }}>{icon}{confirmation.actionLabel}</button>
      </div>
    </dialog>)}
  </div>;
  return <form className={`ops-form${editorial ? " ops-editor-form" : children ? "" : " ops-quick-form"}`}
    action={action} onSubmit={manageValues || confirmation ? submit : undefined} aria-busy={pending}>
    <input type="hidden" name="operation" value={operation} />
    {record && <input type="hidden" name="id" value={record} />}
    {version !== undefined && <input type="hidden" name="version" value={version} />}
    {actionHeading ? actions : null}
    <fieldset className="ops-form-controls" key={revision} disabled={pending} onChange={event => {
      if (operation === "progress") {
        setShowResult(false);
        setShowFieldError(false);
      }
      const input = event.target;
      if (input instanceof HTMLElement && (input.closest(".ops-field")?.querySelector("[data-operation-field-error]") ||
        ["coverSource", "removeCover"].includes(input.getAttribute("name") || ""))) {
        setShowFieldError(false);
      }
    }}>
      <OperationErrorContext.Provider value={showFieldError && state.field ? { field: state.field, message: state.message } : null}>
        {children}
      </OperationErrorContext.Provider>
    </fieldset>
    {actionHeading ? null : actions}
  </form>;
}

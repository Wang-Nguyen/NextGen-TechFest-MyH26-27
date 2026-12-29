"use client";

import { ConfirmationDialog } from "./delete-dialog";

import { createContext, startTransition, useActionState, useContext, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRightLeft, ClipboardCheck, FolderPlus, MailPlus, RotateCcw, Save, School, Send, Ticket, UserCheck, UserPlus, type LucideIcon } from "lucide-react";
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

const confirmations: Record<string, { message: string; actionLabel: string }> = {
  approve: { message: "Bạn có chắc chắn muốn duyệt mục này?", actionLabel: "Xác nhận duyệt" },
  submit: { message: "Gửi nội dung này để xét duyệt?", actionLabel: "Xác nhận gửi" },
  review: { message: "Gửi bài viết này để xét duyệt?", actionLabel: "Xác nhận gửi" },
  publish: { message: "Nội dung này sẽ được công khai. Bạn có muốn tiếp tục?", actionLabel: "Xác nhận công bố" },
  archive: { message: "Bài viết sẽ được gỡ khỏi các trang công khai. Bạn có muốn lưu trữ?", actionLabel: "Xác nhận lưu trữ" },
};

export default function OperationForm({ module, operation, label, children, record, version, editorial = false, confirmation: prompt, buttonTone, buttonIcon, iconOnly = label.trim().split(/\s+/).length > 3, onSuccess, onResult, onCancel, cancelHref, cancelLabel = "Quay lại", successHref, showCancel = Boolean(children), submitDisabled = false, extraAction, actionHeading }: {
  onResult?: (result: Result) => void;
  module: Module; operation: string; label: string; children?: ReactNode; record?: string; version?: number; editorial?: boolean;
  confirmation?: { message: string; actionLabel: string }; buttonTone?: "success" | "danger"; buttonIcon?: ReactNode; iconOnly?: boolean; onSuccess?: () => void;
  onCancel?: () => void; cancelHref?: string; cancelLabel?: string; successHref?: string; showCancel?: boolean; submitDisabled?: boolean;
  extraAction?: ReactNode; actionHeading?: ReactNode;
}) {
  const router = useRouter();
  const [intent, setIntent] = useState("");
  const confirmation = prompt ?? confirmations[intent || operation];
  const manageValues = editorial || operation === "work-assign" || module === "sites" || (module === "contests" && Boolean(children));
  const cancelContainer = useContext(CancelOperationContext);
  const dialog = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [revision, setRevision] = useState(0);
  const [showFieldError, setShowFieldError] = useState(false);
  const [showResult, setShowResult] = useState(true);
  const ActionIcon = module === "participants" && operation === "add" ? MailPlus : operationIcons[operation] ?? Save;
  const CancelIcon = operation === "progress" ? RotateCcw : ArrowLeft;
  const icon = buttonIcon ?? <ActionIcon size={16} aria-hidden="true" />;
  const [state, action, pending] = useActionState(async (previous: Result, form: FormData): Promise<Result> => {
    const result = await operate(module, previous, form);
    if (result.ok) {
      if (formRef.current) delete formRef.current.dataset.unsaved;
      if (manageValues) setRevision(value => value + 1);
      onSuccess?.();
      if (successHref) router.replace(successHref);
    }
    setShowFieldError(true);
    onResult?.(result);
    setShowResult(!onResult);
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
    {confirmation && <ConfirmationDialog dialog={dialog}
      title={intent === "publish" ? "Xuất bản bài viết" : intent === "review" ? "Gửi duyệt bài viết" : label}
      {...confirmation}
      kind={operation.includes("delete") || operation === "program-clear" ? "delete" : "confirm"}
      onConfirm={form => { if (form) submitForm(form); }} />}
  </div>;
  return <form ref={formRef} className={`ops-form${editorial ? " ops-editor-form" : children ? "" : " ops-quick-form"}`}
    data-confirm-save={!confirmation && label.startsWith("Lưu") ? label : undefined}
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
      if (module === "content" && input instanceof HTMLInputElement && input.name === "articleIntent") {
        setIntent(input.value === "published" ? "publish" : input.value === "review" ? "review" : "");
      }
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

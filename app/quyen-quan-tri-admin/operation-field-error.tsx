"use client";

import { createContext, useContext, useState, type ReactNode, type SyntheticEvent } from "react";

export const OperationErrorContext = createContext<{ field: string; message: string } | null>(null);
export const requiredFieldMessage = "Không được để trống";

export function OperationField({ children, className = "", required = true }: {
  children: ReactNode; className?: string; required?: boolean;
}) {
  const [missing, setMissing] = useState(false);

  function check(event: SyntheticEvent<HTMLLabelElement>) {
    const control = event.target;
    if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement) {
      setMissing(control.required && !control.value.trim());
    }
  }

  return <label className={`ops-field ${className}`} onFocus={event => {
    const field = event.target;
    if (field instanceof HTMLSelectElement && field.name === "site" && field.closest("#dang-ky-doan") &&
        window.innerHeight - field.getBoundingClientRect().bottom < Math.min(340, window.innerHeight / 2)) {
      field.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }} onBlur={check} onInvalid={check}
    onInput={missing ? check : undefined} onChange={missing ? check : undefined}>
    {children}
    {required && missing && <small className="ops-field-error" role="alert">{requiredFieldMessage}</small>}
  </label>;
}

export function OperationFieldError({ name }: { name?: string }) {
  const error = useContext(OperationErrorContext);
  if (!error || error.field !== name) return null;
  return <small className="ops-field-error" data-operation-field-error={name} role="alert">{error.message}</small>;
}

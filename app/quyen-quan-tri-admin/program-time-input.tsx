"use client";

import { useId, useState } from "react";
import { programTimePattern } from "@/lib/program-editorial";
import { OperationFieldError, requiredFieldMessage } from "./operation-field-error";

function formatTypedTime(value: string) {
  if (/^[0-9]{4}$/.test(value)) return value.slice(0, 2) + ":" + value.slice(2);
  if (/^[0-9]:[0-9]{2}$/.test(value)) return "0" + value;
  return value;
}

export default function ProgramTimeInput({ label, name, feedbackName = name, value = "", required = false, onChange, onEnter }: {
  label: string; name?: string; feedbackName?: string; value?: string; required?: boolean;
  onChange?: (time: string) => void; onEnter?: () => void;
}) {
  const id = useId();
  const [typed, setTyped] = useState(value);
  const [showError, setShowError] = useState(false);
  const time = onChange ? value : typed;
  const invalid = showError && (time ? !programTimePattern.test(time) : required);

  return <label className="ops-field ops-time-field">
    <span>{label}{required ? " *" : ""}</span>
    <input type="text" inputMode="numeric" autoComplete="off" name={name} value={time}
      placeholder="VD: 06:00" title="Nhập giờ 24 tiếng, ví dụ 06:00."
      pattern={programTimePattern.source} required={required}
      aria-invalid={invalid || undefined} aria-describedby={invalid ? id : undefined}
      onChange={event => {
        const next = formatTypedTime(event.target.value);
        if (onChange) onChange(next);
        else setTyped(next);
      }}
      onBlur={() => setShowError(true)}
      onInvalid={() => setShowError(true)}
      onKeyDown={event => {
        if (event.key === "Enter" && onEnter) {
          event.preventDefault();
          setShowError(true);
          onEnter();
        }
      }} />
    {invalid && <small id={id} className="ops-field-error" role="alert">{time ? "Nhập giờ từ 00:00 đến 23:59." : requiredFieldMessage}</small>}
    <OperationFieldError name={feedbackName} />
  </label>;
}

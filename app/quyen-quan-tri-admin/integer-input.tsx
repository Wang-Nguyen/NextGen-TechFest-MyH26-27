"use client";

import { useId, useRef, useState } from "react";

export default function IntegerInput({ name, value, min = 0, max = 999999999, required }: {
  name: string; value?: string; min?: number; max?: number; required: boolean;
}) {
  const fee = name === "fee";
  const lastValue = useRef(value ?? "");
  const id = useId();
  const [error, setError] = useState("");
  return <><input name={name} type="text" inputMode="numeric" pattern="[0-9]+" maxLength={fee ? undefined : 9}
    title={`Chỉ nhập số nguyên từ ${min} đến ${max}.`} defaultValue={value} required={required}
    aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined}
    onKeyDown={event => {
      if (fee && event.key === "Backspace" && !event.currentTarget.value) {
        event.currentTarget.setCustomValidity("");
        setError("");
      }
    }}
    onInput={({ currentTarget: input }) => {
      if (fee && /[^0-9]/.test(input.value)) {
        input.value = lastValue.current;
        const message = "Chỉ nhập chữ số. Nhập 0 nếu miễn phí.";
        input.setCustomValidity(message);
        setError(message);
        return;
      }
      input.value = input.value.replace(/[^0-9]/g, "");
      const number = Number(input.value);
      const message = input.value && (input.value.length > 9 || number < min || number > max) ?
        `Nhập số nguyên từ ${min} đến ${max}.` : "";
      lastValue.current = input.value;
      input.setCustomValidity(message);
      setError(message);
    }} />
    {error && <small id={id} className="ops-field-error" role="alert">{error}</small>}
  </>;
}

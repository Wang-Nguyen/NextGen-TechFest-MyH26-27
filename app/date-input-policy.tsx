"use client";

import { useEffect } from "react";

function dateField(target: EventTarget | null) {
  return target instanceof HTMLInputElement && (target.type === "date" || target.type === "datetime-local")
    && !target.disabled && !target.readOnly ? target : null;
}

export default function DateInputPolicy() {
  useEffect(() => {
    function open(event: MouseEvent | KeyboardEvent) {
      const input = dateField(event.target);
      if (!input || event.defaultPrevented) return;
      if (event instanceof KeyboardEvent) {
        if (event.key === "Tab" || event.key === "Escape" || event.key === "Delete" || event.key === "Backspace") return;
        if (event.key !== "Enter" && event.key !== " " && event.key !== "F4" && !(event.altKey && event.key === "ArrowDown")) {
          if (event.key.length === 1 || /^(Arrow|Page|Home|End)/.test(event.key)) event.preventDefault();
          return;
        }
      }
      if (!input.showPicker) return;
      try {
        input.showPicker();
        event.preventDefault();
      } catch {
        // Leave the browser's native calendar button available.
      }
    }
    function preventTyping(event: Event) {
      if (dateField(event.target)) event.preventDefault();
    }
    document.addEventListener("click", open, true);
    document.addEventListener("keydown", open, true);
    document.addEventListener("paste", preventTyping, true);
    document.addEventListener("drop", preventTyping, true);
    return () => {
      document.removeEventListener("click", open, true);
      document.removeEventListener("keydown", open, true);
      document.removeEventListener("paste", preventTyping, true);
      document.removeEventListener("drop", preventTyping, true);
    };
  }, []);
  return null;
}

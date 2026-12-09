"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

export default function CreateBlock({ id, heading, action, label, form, children }: {
  id?: string; heading: ReactNode; action?: ReactNode; label: string; form: ReactNode; children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const formId = useId();
  const region = useRef<HTMLDivElement>(null);

  function toggle() {
    setOpen(!open);
    if (!open) requestAnimationFrame(() => region.current?.querySelector<HTMLElement>(
      "input:not([type=hidden]), select, textarea, button",
    )?.focus());
  }

  return <section className="ops-block" id={id}>
    <div className="ops-block-toolbar">
      {heading}
      <div className="admin-heading-actions">
        {action}
        <button className="festival-button outlined" type="button" aria-controls={formId} aria-expanded={open} onClick={toggle}>
          <Plus size={16} aria-hidden="true" />{label}
        </button>
      </div>
    </div>
    <div className="admin-create-form" id={formId} ref={region} hidden={!open}>{form}</div>
    {children}
  </section>;
}

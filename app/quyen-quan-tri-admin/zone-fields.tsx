"use client";

import { useState } from "react";
import type { ZoneKind } from "@/lib/admin-operations";
import { OperationField, OperationFieldError } from "./operation-field-error";

type Option = { value: string; label: string };

export default function ZoneFields({ sites, schools, label, originalKind, selected = [] }: {
  sites: Option[];
  schools: Option[];
  label?: string;
  originalKind?: ZoneKind;
  selected?: string[];
}) {
  const [kind, setKind] = useState<ZoneKind>(originalKind ?? "site");
  const choices = kind === "site" ? sites : schools;
  return <>
    <div className="ops-grid">
      <OperationField required><span>Tên Zone</span>
        <input name="label" defaultValue={label} maxLength={80} required />
        <OperationFieldError name="label" />
      </OperationField>
      {originalKind ? <input type="hidden" name="zoneKind" value={kind} /> : <OperationField required>
        <span>Loại phạm vi</span>
        <select name="zoneKind" value={kind} onChange={event => setKind(event.target.value === "school" ? "school" : "site")}>
          <option value="site">Điểm ngày hội</option>
          <option value="school">Trường</option>
        </select>
        <OperationFieldError name="zoneKind" />
      </OperationField>}
    </div>
    <fieldset className="zone-targets" key={kind}>
      <legend>{kind === "site" ? "Điểm trong Zone" : "Trường trong Zone"}</legend>
      {choices.length ? <div className="zone-checklist">
        {choices.map(item => <label key={item.value}>
          <input type="checkbox" name="zoneMember" value={item.value} defaultChecked={selected.includes(item.value)} />
          <span>{item.label}</span>
        </label>)}
      </div> : <p className="supporting">Chưa có mục nào khả dụng để chọn.</p>}
      <OperationFieldError name="zoneMember" />
    </fieldset>
  </>;
}

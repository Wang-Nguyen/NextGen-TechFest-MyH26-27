"use client";

import { RemoveDraftItem } from "./delete-dialog";

import { useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { programWordError, programSchedule, type ScheduleItem } from "@/lib/program-editorial";
import ProgramPicker from "./program-picker";
import ProgramTimeInput from "./program-time-input";
import { OperationErrorContext, OperationField, OperationFieldError } from "./operation-field-error";

export function ProgramLongText({ name, label, value, placeholder }: {
  name: string; label: string; value: string; placeholder?: string;
}) {
  return <OperationField required={false}>
    <span>{label}</span>
    <textarea name={name} defaultValue={value} rows={4} placeholder={placeholder}
      onInput={({ currentTarget }) => currentTarget.setCustomValidity(programWordError(currentTarget.value))} />
    <OperationFieldError name={name} />
  </OperationField>;
}

export function ProgramEditor({ sections }: { sections: { title: string; icon: ReactNode; content: ReactNode; ownHeading?: boolean }[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const editor = useRef<HTMLDivElement>(null);
  const invalidField = useRef<HTMLElement | null>(null);
  const operationError = useContext(OperationErrorContext);

  useEffect(() => {
    if (!operationError) return;
    const error = editor.current?.querySelector("[data-operation-field-error]");
    const steps = editor.current?.querySelectorAll(".ops-editor-step");
    const step = error?.closest(".ops-editor-step");
    if (!steps || !step) return;
    setActive(Array.from(steps).indexOf(step));
    const input = error?.parentElement?.querySelector<HTMLElement>(
      "input:not([type=hidden]), textarea, select:not([hidden]), .ops-picker-trigger",
    );
    const frame = requestAnimationFrame(() => input?.focus());
    return () => cancelAnimationFrame(frame);
  }, [operationError]);

  return <div className="ops-editor" ref={editor}>
    <nav className="ops-editor-nav" aria-label="Các phần của chương trình">
      {sections.map(({ title, icon }, index) => <button key={title} type="button" aria-controls={`${id}-${index}`}
        aria-current={active === index ? "step" : undefined} onClick={() => setActive(index)}>{icon}{title}</button>)}
    </nav>
    {sections.map(({ title, content, ownHeading }, index) => <section key={title} id={`${id}-${index}`} hidden={active !== index}
      aria-labelledby={ownHeading ? undefined : `${id}-title-${index}`} aria-label={ownHeading ? title : undefined}
      className="ops-editor-step" onInvalidCapture={event => {
        if (invalidField.current || !(event.target instanceof HTMLElement)) return;
        invalidField.current = event.target.matches("[data-picker-value]") ?
          event.target.parentElement?.querySelector(".ops-picker-trigger") ?? event.target : event.target;
        setActive(index);
        requestAnimationFrame(() => {
          invalidField.current?.focus();
          invalidField.current = null;
        });
      }}>
      {!ownHeading && <h3 id={`${id}-title-${index}`}>{title}</h3>}
      {content}
    </section>)}
    <div className="ops-editor-navigation">
      {active > 0 && <button type="button" onClick={() => setActive(active - 1)}><ChevronLeft size={16} /> Bước trước</button>}
      {active < sections.length - 1 && <button type="button" onClick={() => setActive(active + 1)}>Tiếp theo <ChevronRight size={16} /></button>}
    </div>
  </div>;
}

const emptyItem = { activityId: "", day: "", time: "", title: "", location: "" };

export function ScheduleEditor({ value, contest }: { value?: string; contest: boolean }) {
  const [items, setItems] = useState(() => programSchedule(value).map((item, key) => ({ ...item, activityId: item.activityId ?? `legacy-${key}`, key })));
  const nextKey = useRef(items.length);
  const name = contest ? "mốc thi" : "hoạt động";
  const scheduleName = contest ? "rounds" : "agenda";
  const hasContent = (item: ScheduleItem) => item.day || item.time || item.title.trim() || item.location.trim();
  const submittedItems = items.filter(hasContent);
  function update(key: number, field: keyof ScheduleItem, value: string) {
    setItems(items => items.map(item => item.key === key ? { ...item, [field]: value } : item));
  }
  return <div className="ops-schedule">
    <div className="admin-editor-heading">
      <h3>{contest ? "Các vòng thi" : "Lịch hoạt động"}</h3>
      <button className="ops-add-row" type="button" disabled={items.length >= 50}
        onClick={() => {
          const key = nextKey.current++;
          setItems(items => [...items, { ...emptyItem, key }]);
        }}><Plus size={17} aria-hidden="true" /> Thêm {name}</button>
    </div>
    <p className="supporting">{contest ? "Có thể bổ sung giờ sau." :
      "Để trống ngày để dùng ngày khai mạc."}</p>
    <p className="supporting">Mỗi hoạt động có mã QR riêng sau khi công bố.</p>
    <OperationFieldError name={scheduleName} />
    <input type="hidden" name={scheduleName} value={JSON.stringify(submittedItems
      .map(({ activityId, day, time, title, location }) => ({ activityId, day, time, title, location })))} />
    {items.map((item, index) => {
      const row = `${scheduleName}.${submittedItems.indexOf(item)}`;
      const populated = Boolean(hasContent(item));
      return <fieldset className="ops-schedule-item" key={item.key}>
        <legend>{contest ? "Mốc thi" : "Hoạt động"} {index + 1}</legend>
        <OperationField className="ops-schedule-title" required={populated}><span>Tên {name}</span><input value={item.title} maxLength={250}
          onChange={event => update(item.key, "title", event.target.value)} required={populated} />
          <OperationFieldError name={row + ".title"} />
        </OperationField>
        <ProgramPicker label="Ngày" type="date" value={item.day} feedbackName={row + ".day"} required={contest && populated}
          onChange={value => update(item.key, "day", value)} />
        <ProgramTimeInput label="Giờ" value={item.time} feedbackName={row + ".time"} onChange={value => update(item.key, "time", value)}
          required={!contest && populated} />
        <label className="ops-field ops-schedule-location"><span>Địa điểm hoặc hình thức</span><input value={item.location} maxLength={120}
          onChange={event => update(item.key, "location", event.target.value)} />
          <OperationFieldError name={row + ".location"} />
        </label>
        <RemoveDraftItem label={`Xóa ${name} ${index + 1}`}
            onRemove={() => setItems(items => items.filter(row => row.key !== item.key))} />
      </fieldset>;
    })}
  </div>;
}

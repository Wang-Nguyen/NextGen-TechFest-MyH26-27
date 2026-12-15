"use client";

import { CalendarDays, Check, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { firstProgramYear, lastProgramYear, programTimePattern, validProgramDay } from "@/lib/program-editorial";
import ProgramTimeInput from "./program-time-input";
import { OperationFieldError, requiredFieldMessage } from "./operation-field-error";
const pad = (value: number) => String(value).padStart(2, "0");
const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const years = Array.from({ length: lastProgramYear - firstProgramYear + 1 }, (_, i) => firstProgramYear + i);
const formatDay = (value: string) => value.split("-").reverse().join("/");

export default function ProgramPicker({ label, name, feedbackName = name, type, value = "", required = false, onChange }: {
  label: string; name?: string; feedbackName?: string; type: "date" | "datetime-local"; value?: string; required?: boolean; onChange?: (value: string) => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState(value);
  const [day, setDay] = useState("");
  const [month, setMonth] = useState(1);
  const [year, setYear] = useState(firstProgramYear);
  const [time, setTime] = useState("00:00");
  const [invalid, setInvalid] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const chosen = onChange ? value : selected;
  const missing = required && !chosen && invalid;
  const hasTime = type === "datetime-local";
  const placeholder = hasTime ? "Chọn ngày và giờ" : "Chọn ngày";
  const [datePart, timePart] = chosen.split("T");
  const display = [datePart && formatDay(datePart), timePart].filter(Boolean).join(" · ");
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const canConfirm = Boolean(day) && programTimePattern.test(time);

  useEffect(() => {
    if (isOpen && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [isOpen]);

  function open() {
    const today = new Intl.DateTimeFormat("fr-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format();
    const [initialYear, initialMonth] = (validProgramDay(datePart) ? datePart : today).split("-").map(Number);
    setDay(validProgramDay(datePart) ? datePart : "");
    setMonth(initialMonth);
    setYear(initialYear);
    setTime(programTimePattern.test(timePart) ? timePart : "00:00");
    setIsOpen(true);
  }

  function commit(next: string) {
    if (next !== chosen && trigger.current?.form) trigger.current.form.dataset.unsaved = "true";
    if (onChange) onChange(next);
    else setSelected(next);
    setInvalid(false);
    dialog.current?.close();
  }

  function confirmDateTime() {
    if (canConfirm) commit(`${day}T${time}`);
  }

  return <div className="ops-field ops-picker">
    <label id={id + "-label"} htmlFor={id}>{label}{required ? " *" : ""}</label>
    <button ref={trigger} id={id} type="button" className="ops-picker-trigger" data-empty={!chosen}
      aria-labelledby={id + "-label " + id + "-value"} aria-haspopup="dialog" aria-controls={id + "-dialog"}
      aria-invalid={missing || undefined} aria-describedby={missing ? id + "-error" : undefined} onClick={open}
      onBlur={() => { if (required && !chosen && !dialog.current?.open) setInvalid(true); }}>
      <span id={id + "-value"}>{display || placeholder}</span><CalendarDays size={18} aria-hidden="true" />
    </button>
    {required ? <select hidden tabIndex={-1} aria-hidden="true" data-picker-value name={name} required
      value={chosen} onChange={() => {}} onInvalid={event => {
        event.preventDefault();
        setInvalid(true);
        trigger.current?.focus();
      }}>
      <option value="" />{chosen && <option value={chosen}>{chosen}</option>}
    </select> : name && <input type="hidden" name={name} value={chosen} />}
    {missing && <small id={id + "-error"} className="ops-field-error" role="alert">{requiredFieldMessage}</small>}
    <OperationFieldError name={feedbackName} />
    <dialog id={id + "-dialog"} className="ops-picker-dialog" ref={dialog} aria-labelledby={id + "-title"}
      onClose={() => {
        setIsOpen(false);
        if (required && !chosen) setInvalid(true);
        trigger.current?.focus({ preventScroll: true });
      }}>
      {isOpen && <>
        <div className="ops-picker-header">
          <h4 id={id + "-title"}>{label}</h4>
          <button type="button" className="ops-picker-close" aria-label="Đóng bộ chọn" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </div>
        <div className="ops-picker-selects">
          <select aria-label="Tháng" value={month} onChange={event => setMonth(Number(event.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(item => <option key={item} value={item}>Tháng {item}</option>)}
          </select>
          <select aria-label="Năm" value={year} onChange={event => setYear(Number(event.target.value))}>
            {years.map(item => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div className="ops-picker-calendar">
          {weekdays.map(item => <span key={item} aria-hidden="true">{item}</span>)}
          {Array.from({ length: days }, (_, i) => {
            const date = `${year}-${pad(month)}-${pad(i + 1)}`;
            return <button type="button" key={date} aria-label={formatDay(date)} aria-pressed={day === date}
              style={i === 0 ? { gridColumnStart: firstWeekday + 1 } : undefined}
              onClick={() => hasTime ? setDay(date) : commit(date)}>{i + 1}</button>;
          })}
        </div>
        {hasTime && <ProgramTimeInput label="Giờ (24 tiếng)" value={time} onChange={setTime} onEnter={confirmDateTime} required />}
        <div className="ops-picker-actions">
          {!required && chosen && <button type="button" className="festival-button outlined admin-button-refined" onClick={() => commit("")}>
            <X size={16} aria-hidden="true" /> Xóa lựa chọn
          </button>}
          {hasTime && <button type="button" className="festival-button filled admin-button-refined" disabled={!canConfirm} onClick={confirmDateTime}>
            <Check size={16} aria-hidden="true" /> Xác nhận
          </button>}
        </div>
      </>}
    </dialog>
  </div>;
}

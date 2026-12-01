"use client";

import { CalendarDays, X } from "lucide-react";
import { useRef, useState } from "react";
import { earliestBirthYear, signupAgeRequirement } from "@/lib/registration";

const pad = (number: number) => String(number).padStart(2, "0");
const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export default function BirthDateFields({ maxDate, value = "", error }: { maxDate: string; value?: string; error?: string }) {
  const [maxYear, maxMonth, maxDay] = maxDate.split("-").map(Number);
  const [chosen, setChosen] = useState(/^\d{4}-\d{2}-\d{2}$/.test(value) && value >= `${earliestBirthYear}-01-01` && value <= maxDate ? value : "");
  const [calendar, setCalendar] = useState({ year: maxYear, month: maxMonth });
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const yearSelect = useRef<HTMLSelectElement>(null);
  const { year, month } = calendar;
  const monthLimit = year === maxYear ? maxMonth : 12;
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const latestDay = year === maxYear && month === maxMonth ? maxDay : dayCount;

  function openCalendar() {
    const [selectedYear, selectedMonth] = (chosen || maxDate).split("-").map(Number);
    setCalendar({ year: selectedYear, month: selectedMonth });
    dialog.current?.showModal();
    yearSelect.current?.focus();
  }

  return <div className="field">
    <label id="birthDate-label" htmlFor="birthDate-picker">Ngày tháng năm sinh</label>
    <button type="button" className="birth-date-picker" id="birthDate-picker" ref={trigger}
      data-empty={!chosen} aria-haspopup="dialog" aria-controls="birthDate-calendar"
      aria-labelledby="birthDate-label birthDate-value" aria-invalid={error ? true : undefined}
      aria-describedby="birthDate-description" onClick={openCalendar}>
      <span id="birthDate-value">{chosen ? chosen.split("-").reverse().join("/") : "Chọn ngày sinh"}</span>
      <CalendarDays size={18} aria-hidden="true" />
    </button>
    <input type="hidden" name="birthDate" value={chosen} />
    <dialog className="birth-date-calendar" id="birthDate-calendar" aria-labelledby="birthDate-calendar-title"
      ref={dialog} onClose={() => trigger.current?.focus({ preventScroll: true })}>
      <div className="birth-date-calendar-header">
        <h2 id="birthDate-calendar-title">Chọn ngày sinh</h2>
        <button type="button" className="birth-date-close" aria-label="Đóng lịch" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
      </div>
      <div className="birth-date-selects">
        <select aria-label="Tháng" value={month} onChange={event => setCalendar({ year, month: Number(event.target.value) })}>
          {Array.from({ length: monthLimit }, (_, index) => index + 1).map(item => <option key={item} value={item}>Tháng {item}</option>)}
        </select>
        <select aria-label="Năm" ref={yearSelect} value={year} onChange={event => {
          const nextYear = Number(event.target.value);
          setCalendar({ year: nextYear, month: Math.min(month, nextYear === maxYear ? maxMonth : 12) });
        }}>
          {Array.from({ length: maxYear - earliestBirthYear + 1 }, (_, index) => maxYear - index).map(item => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="birth-date-days">
        {weekdays.map(weekday => <span key={weekday} className="birth-date-weekday" aria-hidden="true">{weekday}</span>)}
        {Array.from({ length: dayCount }, (_, index) => {
          const date = `${year}-${pad(month)}-${pad(index + 1)}`;
          return <button type="button" key={date} disabled={index + 1 > latestDay} aria-pressed={date === chosen}
            aria-label={`${pad(index + 1)}/${pad(month)}/${year}`}
            style={index === 0 ? { gridColumnStart: firstWeekday + 1 } : undefined}
            onClick={() => { setChosen(date); dialog.current?.close(); }}>{index + 1}</button>;
        })}
      </div>
    </dialog>
    <small className={error ? "field-error" : undefined} id="birthDate-description">{error ?? signupAgeRequirement}</small>
  </div>;
}

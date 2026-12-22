"use client";

import { useState } from "react";
import { CalendarPlus } from "lucide-react";

function attachValidation(group: HTMLFieldSetElement | null) {
  const form = group?.form;
  if (!group || !form) return;
  const inputs = Array.from(group.querySelectorAll<HTMLInputElement>("input:not([type=hidden])"));
  const [day, start, end, venue] = inputs;
  function validate() {
    const required = day.disabled || inputs.some(input => input.value !== "");
    inputs.forEach(input => { input.required = required; });
    venue.setCustomValidity(venue.value && !venue.value.trim() ? "Nhập địa điểm tư vấn." : "");
    start.setCustomValidity(!day.disabled && day.value && start.value && Date.parse(day.value + "T" + start.value + ":00+07:00") <= Date.now()
      ? "Chọn giờ bắt đầu trong tương lai." : "");
    end.setCustomValidity(start.value && end.value && end.value <= start.value
      ? "Giờ kết thúc phải sau giờ bắt đầu." : "");
  }
  function reset() { queueMicrotask(validate); }
  validate();
  group.addEventListener("input", validate);
  form.addEventListener("reset", reset);
  return () => {
    group.removeEventListener("input", validate);
    form.removeEventListener("reset", reset);
  };
}

export default function SlotFields({ today, days }: { today: string; days: string[] }) {
  const [all,setAll]=useState(false);
  return <fieldset ref={all ? group => attachValidation(group) : attachValidation} className="mentor-slot-form" id="them-gio">
    <legend><CalendarPlus size={19} aria-hidden/>Thêm khung giờ</legend>
    <p>Giờ Việt Nam (GMT+7). Để trống cả bốn ô nếu chỉ sửa hồ sơ.</p>
    <div className="mentor-day">
      <label>Ngày tư vấn<input type="date" name="day" min={today} disabled={all}/></label>
      <button type="button" aria-pressed={all} disabled={!days.length} onClick={()=>setAll(!all)}>Toàn thời gian</button>
      {all && <input type="hidden" name="allDays" value="1"/>}
    </div>
    <label>Bắt đầu<input type="time" name="start"/></label>
    <label>Kết thúc<input type="time" name="end"/></label>
    <label>Địa điểm<input name="venue" maxLength={300} placeholder="Phòng hoặc khu vực tư vấn"/></label>
    {all && <p role="status">Tự thêm lịch cho cả ngày hội công bố sau này. Bỏ qua giờ đã qua và giờ trùng lịch. {days.map(day=>day.split("-").reverse().join("/")).join(", ")}</p>}
    {!days.length && <p>Chưa có ngày hội sắp diễn ra để áp dụng toàn thời gian.</p>}
  </fieldset>;
}

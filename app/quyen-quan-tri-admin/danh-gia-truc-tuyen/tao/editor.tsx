"use client";

import { useState, type ReactNode } from "react";
import { ClipboardList, Settings2, SlidersHorizontal, ChevronDown } from "lucide-react";
import type { AssessmentTrack } from "@/lib/assessment-model";

const tracks = { digital: "Năng lực số", career: "Nghề nghiệp" };

export default function DefinitionEditor({ initial, banks, info, settings, children }: {
  initial: AssessmentTrack;
  banks?: Partial<Record<AssessmentTrack, ReactNode>>;
  info: ReactNode;
  settings: { minutes?: number; timed?: boolean; attemptLimit?: number; opensAt: string; closesAt: string;
    shuffleOptions?: boolean; shuffleQuestions?: boolean };
  children?: ReactNode;
}) {
  const [track, setTrack] = useState(initial);
  const [minutes, setMinutes] = useState({ digital: String(settings.minutes ?? 25), career: String(settings.minutes ?? 18) });
  const [timed, setTimed] = useState({ digital: settings.timed ?? true, career: settings.timed ?? false });
  const locked = banks && Object.keys(banks).length === 1;
  return <>
    <input type="hidden" name="track" value={track} />
    <div className="definition-columns">
      <section className="ops-block definition-section">
        <h2><ClipboardList aria-hidden size={19} />Thông tin bộ đề</h2>
        <fieldset className="definition-track">
          <legend>Loại bài</legend>
          {locked ? <strong>{tracks[track]}</strong> :
            (Object.keys(tracks) as AssessmentTrack[]).map(key => <label key={key}>
              <input type="radio" name="loai" value={key} checked={track === key} onChange={() => setTrack(key)} />
              {tracks[key]}
            </label>)}
        </fieldset>
        {info}
      </section>
      <section className="ops-block definition-section">
        <h2><Settings2 aria-hidden size={19} />Thiết lập làm bài</h2>
        <div className="ops-grid ops-grid-two">
          <label className="ops-field">Thời lượng (phút)<input name="minutes" type="number" min={1} max={180} value={minutes[track]}
            onChange={event => setMinutes({ ...minutes, [track]: event.target.value })} required /></label>
          <label className="ops-field">Số lượt làm tối đa<input name="attemptLimit" type="number" min={1} max={20} defaultValue={settings.attemptLimit ?? 1} required /></label>
        </div>
        <div className="ops-grid ops-grid-two">
          <label className="ops-field">Mở bài<input name="opensAt" type="datetime-local" defaultValue={settings.opensAt} /></label>
          <label className="ops-field">Đóng bài<input name="closesAt" type="datetime-local" defaultValue={settings.closesAt} /></label>
        </div>
        <p className="definition-note">Giờ Việt Nam (UTC+7). Để trống nếu không giới hạn lịch mở hoặc đóng bài.</p>
        <div className="definition-options">
          <label><input name="timed" type="checkbox" checked={timed[track]}
            onChange={event => setTimed({ ...timed, [track]: event.target.checked })} />Giới hạn thời gian</label>
          <label><input name="shuffleQuestions" type="checkbox" defaultChecked={settings.shuffleQuestions} />Trộn câu hỏi</label>
          <label><input name="shuffleOptions" type="checkbox" defaultChecked={settings.shuffleOptions ?? true} />Trộn lựa chọn</label>
        </div>
      </section>
    </div>
    {banks && Object.entries(banks).map(([key, picker]) =>
      <fieldset className="definition-bank" key={key} hidden={track !== key} disabled={track !== key}>
        {picker}
      </fieldset>)}
    {children && <details className="ops-block definition-advanced">
      <summary><SlidersHorizontal size={18} aria-hidden />Cấu hình nâng cao<ChevronDown size={18} aria-hidden /></summary>
      {children}
    </details>}
  </>;
}

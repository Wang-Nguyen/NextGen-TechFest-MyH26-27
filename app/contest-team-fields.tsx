"use client";

import { useState } from "react";
import { memberFields, teamFields, teamMemberLabel, type TeamField, type TeamRegistration } from "@/lib/team-registration";

export default function ContestTeamFields({ team, captain, error }: {
  team: TeamRegistration;
  captain: { name: string; email: string; studentId: string };
  error?: { field?: string; message: string };
}) {
  const [format, setFormat] = useState(team.format === "team" ? "team" : "");
  const [count, setCount] = useState(team.min);
  const [values, setValues] = useState<Record<string, string>>({
    "team-email": captain.email,
    "member-0-studentId": captain.studentId,
  });

  function feedback(field: string) {
    return {
      "aria-invalid": error?.field === field || undefined,
      "aria-describedby": error?.field === field ? `${field}-error` : undefined,
    };
  }

  function fieldError(field: string) {
    return error?.field === field && <small className="field-error" id={`${field}-error`} role="alert">{error.message}</small>;
  }

  function field(name: string, spec: TeamField, fromAccount?: string) {
    return <div className="field" key={name}>
      <label htmlFor={name}>{spec.label}{spec.required && fromAccount === undefined ? " *" : ""}</label>
      <input id={name} name={fromAccount === undefined ? name : undefined} type={spec.type} required={fromAccount === undefined && spec.required}
        readOnly={fromAccount !== undefined} maxLength={spec.maxLength} pattern={spec.pattern} {...feedback(name)}
        value={fromAccount ?? values[name] ?? ""} onChange={fromAccount === undefined ? event => {
          const value = event.target.value;
          setValues(current => ({ ...current, [name]: value }));
        } : undefined} />
      {fieldError(name)}
    </div>;
  }

  return <>
    {team.format === "both" && <div className="field">
      <label htmlFor="entry-format">Hình thức dự thi *</label>
      <select id="entry-format" name="entry-format" value={format} required {...feedback("entry-format")}
        onChange={event => setFormat(event.target.value)}>
        <option value="">Chọn hình thức</option>
        <option value="individual">Cá nhân</option>
        <option value="team">Theo đội</option>
      </select>
      {fieldError("entry-format")}
    </div>}
    {format === "team" && <>
      <fieldset className="program-team-group program-team-info">
        <legend>Thông tin đội thi</legend>
        <div className="program-team-grid">
          {Object.entries(teamFields).map(([key, spec]) => field(`team-${key}`, spec))}
          {team.min !== team.max ? <div className="field">
            <label htmlFor="team-size">Số thành viên, gồm đội trưởng *</label>
            <select id="team-size" name="team-size" value={count} onChange={event => setCount(Number(event.target.value))}
              {...feedback("team-size")}>
              {Array.from({ length: team.max - team.min + 1 }, (_, index) => index + team.min)
                .map(size => <option key={size} value={size}>{size} người</option>)}
            </select>
            {fieldError("team-size")}
          </div> : <div>
            <input type="hidden" name="team-size" value={team.min} />
            <p>{team.min} thành viên, gồm đội trưởng</p>
            {fieldError("team-size")}
          </div>}
        </div>
      </fieldset>
      {Array.from({ length: count }, (_, index) => <fieldset className="program-team-group" key={index}>
        <legend>{teamMemberLabel(index)}</legend>
        <div className="program-team-grid">
          {Object.entries(memberFields).map(([key, spec]) => field(`member-${index}-${key}`, spec,
            index === 0 && key === "name" ? captain.name : index === 0 && key === "email" ? captain.email : undefined))}
        </div>
      </fieldset>)}
    </>}
  </>;
}

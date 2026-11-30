"use client";

import { useActionState, useState } from "react";
import { registrationAnswerLimits, type RegistrationQuestion } from "@/lib/program-editorial";

type RegistrationResult = { ok: boolean; message: string; field?: string };

export default function ProgramRegistrationForm({ questions, action, name, email }: {
  questions: RegistrationQuestion[];
  action: (state: RegistrationResult, form: FormData) => Promise<RegistrationResult>;
  name: string;
  email: string;
}) {
  const [state, submit, pending] = useActionState(action, { ok: false, message: "" });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  return <section className="section container" id="bieu-mau">
    {state.ok ? <p className="tile program-entry-form" role="status">{state.message}</p> :
      <form className="tile program-entry-form" action={submit} aria-busy={pending}>
        <h2>Biểu mẫu đăng ký</h2>
        <p className="program-entry-account"><strong>{name}</strong><br />{email}</p>
        {questions.map((question, index) => {
          const field = `answer-${index}`;
          const failed = state.field === field;
          const props = {
            id: field, name: field, required: question.required, maxLength: registrationAnswerLimits[question.type],
            value: answers[field] || "", "aria-invalid": failed || undefined,
            "aria-describedby": failed ? field + "-error" : undefined,
          };
          return <div className="field" key={field}>
            <label htmlFor={field}>{question.label}{question.required ? " *" : ""}</label>
            {question.type === "textarea" ?
              <textarea {...props} rows={4} onChange={event => setAnswers({ ...answers, [field]: event.target.value })} /> :
              <input {...props} onChange={event => setAnswers({ ...answers, [field]: event.target.value })} />}
            {failed && <small className="field-error" id={field + "-error"} role="alert">{state.message}</small>}
          </div>;
        })}
        {state.message && !state.field && <p className="form-error" role="alert">{state.message}</p>}
        <button type="submit" className="festival-button filled" disabled={pending}>{pending ? "Đang gửi…" : "Gửi đăng ký"}</button>
      </form>}
  </section>;
}

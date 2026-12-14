"use client";

import { useActionState } from "react";
import { startAssessment } from "./assessment-actions";

export default function AssessmentStart({ id }: { id: string }) {
  const [state, action, pending] = useActionState(startAssessment.bind(null, id), { error: "" });
  return <form action={action}>
    <button disabled={pending} className="festival-button filled" type="submit">{pending ? "Đang mở bài…" : "Bắt đầu làm bài"}</button>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
  </form>;
}

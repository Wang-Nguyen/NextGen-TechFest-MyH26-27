"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useTransition } from "react";
import type { ProgramKind } from "@/lib/program-editorial";
import { markProgramAttendance } from "./program-attendance-action";

export function RefreshProgramAttendance() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button className="festival-button outlined admin-button-compact" type="button" disabled={pending}
    onClick={() => startTransition(() => router.refresh())}>
    <RefreshCw size={16} aria-hidden="true" /> {pending ? "Đang tải…" : "Làm mới"}
  </button>;
}

export function ProgramAttendanceControl({ kind, id, email, name, direction }: {
  kind: ProgramKind; id: string; email: string; name: string; direction?: "in" | "out";
}) {
  const [result, action, pending] = useActionState(async () => {
    if (direction) return markProgramAttendance(kind, id, email, direction);
    return { ok: false, message: "Vui lòng làm mới danh sách." };
  }, { ok: false, message: "" });
  if (!direction) return <span>—</span>;
  const label = direction === "in" ? "Check-in" : "Check-out";
  return <form action={action} aria-busy={pending}>
    <button type="submit" className="festival-button outlined admin-button-compact" disabled={pending}
      aria-label={`${label} cho ${name}`}>{pending ? "Đang ghi nhận…" : label}</button>
    {result.message && <p className={result.ok ? "ops-success" : "form-error"} role={result.ok ? "status" : "alert"}>{result.message}</p>}
  </form>;
}

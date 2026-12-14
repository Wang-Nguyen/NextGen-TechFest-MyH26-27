"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export default function ReviewRefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button className="festival-button outlined admin-button-refined news-review-refresh" type="button"
    disabled={pending} onClick={() => startTransition(() => router.refresh())}>
    <RefreshCw size={16} aria-hidden="true" /> {pending ? "Đang tải…" : "Làm mới"}
  </button>;
}

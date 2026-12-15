"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { adminPath } from "@/lib/admin-path";

export default function AssessmentNavigation({ base }: { base: string }) {
  const bank = useSelectedLayoutSegment() === "ngan-hang";
  return <nav className="assessment-navigation" aria-label="Quản lý đánh giá">
    <Link href={base} aria-current={bank ? undefined : "location"}>Bộ đề trực tuyến</Link>
    <Link href={`${base}/ngan-hang`} aria-current={bank ? "page" : undefined}>Ngân hàng câu hỏi</Link>
    <Link href={`${adminPath}?m=tests`}>Bộ đề tài liệu và ghi nhận tại điểm</Link>
  </nav>;
}

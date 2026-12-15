"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminPath } from "@/lib/admin-path";

export default function AssessmentNavigation() {
  const documentPath = `${adminPath}/bai-danh-gia/tao`;
  const document = usePathname() === documentPath;
  return <nav className="assessment-navigation" aria-label="Quản lý đánh giá">
    <Link href={`${adminPath}/danh-gia-truc-tuyen`} aria-current={document ? undefined : "location"}>Bộ đề trực tuyến</Link>
    <Link href={documentPath} aria-current={document ? "page" : undefined}>Tạo bộ đề tài liệu</Link>
    <Link href={`${adminPath}?m=tests`}>Bộ đề tài liệu và ghi nhận tại điểm</Link>
  </nav>;
}

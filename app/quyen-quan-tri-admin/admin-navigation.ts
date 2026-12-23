import {
  BookOpenCheck, ListChecks, CalendarDays, FileChartColumn, FileText, FolderTree, History, ImagePlus, Inbox,
  UserRound, LayoutDashboard, School, ShieldCheck, Trophy, UsersRound,
} from "lucide-react";
import type { Module } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";

export type AdminModule = Exclude<Module, "sites" | "attendance"> | "experiences" | "my-mentor" | "mentor" | "media" | "news-categories" | "news-review";

export const programCreation = {
  events: { label: "Tạo ngày hội", href: `${adminPath}/chuong-trinh/tao/ngay-hoi` },
  contests: { label: "Tạo cuộc thi", href: `${adminPath}/chuong-trinh/tao/cuoc-thi` },
} as const;

export const documentAssessmentCreation = { label: "Tạo bộ đề tài liệu", href: `${adminPath}/bai-danh-gia/tao` } as const;
export const assessmentCreation = { label: "Tạo bài đánh giá", href: documentAssessmentCreation.href } as const;

export const adminNavigation = {
  "my-mentor": { icon: UserRound, color: "violet" },
  mentor: { icon: CalendarDays, color: "violet" },
  overview: { icon: LayoutDashboard, color: "blue" },
  events: { icon: CalendarDays, color: "sky" },
  schools: { icon: School, color: "mint" },
  experiences: { icon: ListChecks, color: "violet" },
  tests: { icon: BookOpenCheck, color: "violet" },
  contests: { icon: Trophy, color: "amber" },
  "news-categories": { icon: FolderTree, color: "sky" },
  content: { icon: FileText, color: "sky" },
  media: { icon: ImagePlus, color: "sky" },
  "news-review": { icon: BookOpenCheck, color: "mint" },
  reports: { icon: FileChartColumn, color: "violet" },
  staff: { icon: ShieldCheck, color: "violet" },
  participants: { icon: UsersRound, color: "sky" },
  audit: { icon: History, color: "blue" },
  mail: { icon: Inbox, color: "mint" },
} as const satisfies Record<AdminModule | "overview" | "mail", { icon: typeof LayoutDashboard; color: string }>;

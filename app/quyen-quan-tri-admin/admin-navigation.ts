import {
  BookOpenCheck, CalendarDays, ScanLine, FileChartColumn, FileText, History, Inbox,
  LayoutDashboard, MapPin, School, ShieldCheck, Trophy, UsersRound,
} from "lucide-react";
import type { Module } from "@/lib/admin-operations";

export const adminNavigation = {
  overview: { icon: LayoutDashboard, color: "blue" },
  events: { icon: CalendarDays, color: "sky" },
  sites: { icon: MapPin, color: "blue" },
  schools: { icon: School, color: "mint" },
  attendance: { icon: ScanLine, color: "mint" },
  tests: { icon: BookOpenCheck, color: "violet" },
  contests: { icon: Trophy, color: "amber" },
  content: { icon: FileText, color: "sky" },
  reports: { icon: FileChartColumn, color: "violet" },
  staff: { icon: ShieldCheck, color: "violet" },
  zones: { icon: MapPin, color: "mint" },
  participants: { icon: UsersRound, color: "sky" },
  audit: { icon: History, color: "blue" },
  mail: { icon: Inbox, color: "mint" },
} as const satisfies Record<Module | "overview" | "mail", { icon: typeof LayoutDashboard; color: string }>;

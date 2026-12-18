import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { adminThemeCookie, adminThemePreference } from "@/lib/admin-theme";
import AdminTheme from "./admin-theme";
import DiscardGuard from "./discard-guard";
import "./admin.css";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const theme = adminThemePreference((await cookies()).get(adminThemeCookie)?.value);
  return <AdminTheme initialTheme={theme}>{children}<DiscardGuard /></AdminTheme>;
}

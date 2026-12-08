export const adminThemeCookie = "techfest_admin_theme";

export type AdminThemePreference = "light" | "dark" | "system";

export function adminThemePreference(value: string | undefined): AdminThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

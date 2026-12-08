"use client";

import { Check, Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { adminPath } from "@/lib/admin-path";
import { adminThemeCookie, type AdminThemePreference } from "@/lib/admin-theme";

const ThemeContext = createContext<{
  theme: AdminThemePreference;
  choose: (theme: AdminThemePreference) => void;
}>({ theme: "system", choose: () => {} });

const options = [
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
  { value: "system", label: "Theo hệ thống", icon: Monitor },
] as const;

export default function AdminTheme({ initialTheme, children }: { initialTheme: AdminThemePreference; children: ReactNode }) {
  const [theme, setTheme] = useState(initialTheme);

  function choose(preference: AdminThemePreference) {
    setTheme(preference);
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${adminThemeCookie}=${preference}; Path=${adminPath}; Max-Age=31536000; SameSite=Lax${secure}`;
  }

  return <ThemeContext.Provider value={{ theme, choose }}>
    <div className="admin-theme" data-admin-theme={theme}>{children}</div>
  </ThemeContext.Provider>;
}

export function AdminThemeToggle() {
  const { theme, choose } = useContext(ThemeContext);
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const current = options.find(option => option.value === theme);
  const Icon = theme === "system" ? SunMoon : current?.icon ?? SunMoon;

  function closeMenu() {
    if (menu.current) menu.current.open = false;
    trigger.current?.focus();
  }

  return <details className="admin-theme-menu" ref={menu}
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }}
    onKeyDown={event => {
      if (event.key === "Escape" && menu.current?.open) {
        event.preventDefault();
        closeMenu();
      }
    }}>
    <summary ref={trigger} className="admin-icon-button admin-theme-trigger"
      title={`Giao diện · ${current?.label}`} aria-label={`Chế độ giao diện, ${current?.label}`}>
      <Icon size={19} aria-hidden="true" />
    </summary>
    <div className="admin-theme-options" role="group" aria-label="Chế độ giao diện">
      {options.map(({ value, label, icon: OptionIcon }) => <button key={value} type="button" aria-pressed={theme === value}
        onClick={() => { choose(value); closeMenu(); }}>
        <OptionIcon size={16} aria-hidden="true" /> {label}
        {theme === value && <Check className="admin-theme-check" size={16} aria-hidden="true" />}
      </button>)}
    </div>
  </details>;
}

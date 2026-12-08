"use client";

import { adminPath } from "@/lib/admin-path";
import { ArrowUpRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Module } from "@/lib/admin-operations";
import { signOut } from "../actions";
import { adminNavigation as navigation } from "./admin-navigation";

type ModuleLink = { key: Module; label: string };
const sections: { title: string; modules: Module[] }[] = [
  { title: "Vận hành chương trình", modules: ["events", "contests", "sites", "schools", "attendance", "tests"] },
  { title: "Nội dung và đối soát", modules: ["content", "reports"] },
  { title: "Hệ thống", modules: ["participants", "staff", "audit"] },
];
const quickModules: Module[] = ["events", "contests", "attendance"];

export default function AdminWorkspace({ name, role, title, current, links, mailPreview, children }: {
  name: string; role: string; title: string; current: Module | "mail" | null; links: ModuleLink[]; mailPreview: boolean; children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const content = useRef<HTMLElement>(null);
  const initial = Array.from(name.trim())[0]?.toUpperCase() || "T";
  const active = navigation[current ?? "overview"];
  const ActiveIcon = active.icon;
  const quickLinks = quickModules.flatMap(key => links.filter(link => link.key === key));

  function navLink(key: keyof typeof navigation, label: string, href: string) {
    const { icon: Icon, color } = navigation[key];
    return <Link href={href} title={label} aria-label={label} aria-current={(current ?? "overview") === key ? "page" : undefined}
      data-color={color} onClick={navigateFromMenu} key={key}>
      <span className="admin-nav-icon" aria-hidden="true"><Icon /></span>
      <span className="admin-nav-label">{label}</span>
    </Link>;
  }

  function closeMobile(restoreFocus = false) {
    setMobileOpen(false);
    if (restoreFocus) requestAnimationFrame(() => opener.current?.focus());
  }

  function navigateFromMenu() {
    if (!mobileOpen) return;
    closeMobile();
    requestAnimationFrame(() => content.current?.focus());
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const focusFrame = requestAnimationFrame(() => closeButton.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        requestAnimationFrame(() => opener.current?.focus());
      }
      if (event.key === "Tab") {
        const items = sidebar.current?.querySelectorAll<HTMLElement>("a[href], button:not(.admin-collapse-button)");
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (document.activeElement !== (event.shiftKey ? first : last)) return;
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 901px)");
    const onBreakpoint = () => setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onBreakpoint);
    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onBreakpoint);
    };
  }, [mobileOpen]);

  return <div className={`admin-workspace${collapsed ? " admin-collapsed" : ""}${mobileOpen ? " admin-sidebar-open" : ""}`}>
    {mobileOpen && <div className="admin-scrim" aria-hidden="true" onClick={() => closeMobile(true)} />}
    <aside id="admin-sidebar" ref={sidebar} className="admin-sidebar" aria-label="Menu quản trị">
      <div className="admin-brand">
        <Link href={adminPath} onClick={navigateFromMenu} className="admin-brand-link" aria-label="TechFest quản trị, tổng quan">
          <span className="admin-brand-icon"><ShieldCheck size={21} aria-hidden="true" /></span>
          <span className="admin-brand-copy"><strong>TechFest</strong><small>Cổng quản trị</small></span>
        </Link>
        <button className="admin-icon-button admin-collapse-button" type="button" aria-controls="admin-sidebar"
          aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
        </button>
        <button ref={closeButton} type="button" className="admin-icon-button admin-drawer-close" aria-label="Đóng menu" onClick={() => closeMobile(true)}>
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      <nav className="admin-side-navigation" aria-label="Chức năng quản trị">
        {navLink("overview", "Tổng quan", adminPath)}
        {sections.map(section => {
          const visible = section.modules.flatMap(key => links.filter(link => link.key === key));
          if (!visible.length) return null;
          return <div key={section.title} className="admin-side-section">
            <p>{section.title}</p>
            {visible.map(({ key, label }) => navLink(key, label, `${adminPath}?m=${key}`))}
          </div>;
        })}
        {mailPreview && navLink("mail", "Hộp thư thử", `${adminPath}/thu-thu`)}
      </nav>
      <div className="admin-sidebar-footer">
        <span className="admin-avatar admin-avatar-dark" aria-hidden="true">{initial}</span>
        <div className="admin-user-text"><strong>{name}</strong><small>{role}</small></div>
        <form action={signOut}><button className="admin-icon-button" type="submit" title="Đăng xuất" aria-label="Đăng xuất"><LogOut size={19} aria-hidden="true" /></button></form>
      </div>
    </aside>
    <div className="admin-workspace-content" inert={mobileOpen}>
      <header className="admin-topbar">
        <div className="admin-topbar-title" data-color={active.color}>
          <button ref={opener} className="admin-icon-button admin-mobile-menu" type="button" aria-label="Mở menu quản trị"
            aria-controls="admin-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><Menu size={21} aria-hidden="true" /></button>
          <span className="admin-topbar-icon" aria-hidden="true"><ActiveIcon /></span>
          <strong>{title}</strong>
        </div>
        {quickLinks.length > 0 && <nav className="admin-quick-nav" aria-label="Lối tắt chương trình">
          {navLink("overview", "Tổng quan", adminPath)}
          {quickLinks.map(({ key, label }) => navLink(key, label, `${adminPath}?m=${key}`))}
        </nav>}
        <div className="admin-topbar-actions">
          <Link href="/" className="admin-view-site" aria-label="Xem website công khai"><ArrowUpRight size={17} aria-hidden="true" /><span>Xem website</span></Link>
          <div className="admin-topbar-account"><span className="admin-avatar" aria-hidden="true">{initial}</span><span className="admin-user-text"><strong>{name}</strong><small>{role}</small></span></div>
        </div>
      </header>
      <main ref={content} className="admin-content" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}

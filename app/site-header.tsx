"use client";

import { ArrowUpRight, ChevronDown, Menu, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { schoolSection } from "@/lib/festival";
import SiteLogo from "./site-logo";

import { navigation as links } from "@/lib/site-options";

const profileLinks = [
  ["/tai-khoan", "Thông tin cá nhân"],
  ["/ngay-hoi#lich", "Xem lịch ngày hội"],
  ["/dang-ky-du-thi", "Đăng ký dự thi"],
] as const;

function subscribeToScroll(notify: () => void) {
  window.addEventListener("scroll", notify, { passive: true });
  return () => window.removeEventListener("scroll", notify);
}

const hasScrolled = () => window.scrollY > 12;
const startsAtTop = () => false;

export default function SiteHeader({ signedIn, categories, labels }: {
  labels:string[];
  signedIn: boolean;
  categories: { id: string; name: string }[];
}) {
  const path = usePathname();
  const scrolled = useSyncExternalStore(subscribeToScroll, hasScrolled, startsAtTop);
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);
  const profileButton = useRef<HTMLButtonElement>(null);
  const navButton = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const profileMenu = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); setProfileOpen(false); setNewsOpen(false); };

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (profileOpen) { setProfileOpen(false); profileButton.current?.focus(); }
      else if (newsOpen) { setNewsOpen(false); document.getElementById("news-menu-button")?.focus(); }
      else if (open) { setOpen(false); navButton.current?.focus(); }
    }
    function outside(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (!profileMenu.current?.contains(event.target)) setProfileOpen(false);
      if (!navigation.current?.contains(event.target) && !navButton.current?.contains(event.target)) {
        setOpen(false);
        setNewsOpen(false);
      }
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open, profileOpen, newsOpen]);

  return <header id="dau-trang" className="festival-header" data-scrolled={scrolled}>
    <div className="container header-inner">
      <Link href="/" className="festival-brand" aria-label="NEXTGEN TECHFEST 2027, trang chủ" onClick={close}><SiteLogo /></Link>
      <nav ref={navigation} id="festival-navigation" className={`festival-nav ${open ? "is-open" : ""}`} aria-label="Điều hướng chính">
        {links.map(([href, fallback],i) => {
          const name=labels[i]||fallback;
          const active = path === href || path.startsWith(href + "/");
          if (href === "/tin-tuc") return <div key={href} className="festival-nav-dropdown"
            onMouseEnter={() => setNewsOpen(true)} onMouseLeave={() => setNewsOpen(false)}
            onFocusCapture={() => setNewsOpen(true)}
            onBlurCapture={event => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setNewsOpen(false);
            }}>
            <div className="festival-nav-news-link" data-active={active || path === schoolSection.href}>
              <Link href={href} aria-current={active ? "page" : undefined} onClick={close}>{name}</Link>
              <button id="news-menu-button" type="button" aria-label="Mở chuyên mục Tin tức"
                aria-expanded={newsOpen} aria-controls="news-category-menu"
                onClick={() => setNewsOpen(true)}><ChevronDown size={14} aria-hidden="true" /></button>
            </div>
            <div id="news-category-menu" className="festival-nav-submenu" hidden={!newsOpen}>
              <Link href={schoolSection.href} aria-current={path === schoolSection.href ? "page" : undefined}
                onClick={close}>{schoolSection.label}</Link>
              {categories.map(category => <Link key={category.id} href={`/tin-tuc/chuyen-muc/${encodeURIComponent(category.id)}`}
                onClick={close}>{category.name}</Link>)}
            </div>
          </div>;
          return <Link href={href} key={href} aria-current={active ? "page" : undefined} onClick={close}>{name}</Link>;
        })}
      </nav>
      <div className="nav-actions">
        {signedIn ? <div className="profile-menu" ref={profileMenu}>
          <button ref={profileButton} className="festival-button filled" type="button" aria-expanded={profileOpen} aria-controls="profile-choices"
            onClick={() => { setProfileOpen(!profileOpen); setOpen(false); }}>
            <UserRound size={17} aria-hidden="true" /> Hồ sơ <ChevronDown size={15} aria-hidden="true" />
          </button>
          <div className="profile-choices" id="profile-choices" hidden={!profileOpen}>
            {profileLinks.map(([href, label]) => <Link key={href} href={href}
              aria-current={path === href ? "page" : undefined} onClick={close}>
              {label} <ArrowUpRight size={15} aria-hidden="true" />
            </Link>)}
          </div>
        </div> : ["/gioi-thieu", "/ngay-hoi", "/cuoc-thi"].includes(path) ? <Link
          href={path === "/cuoc-thi" ? "/dang-ky-du-thi" : path === "/ngay-hoi" ? "#dang-ky" : "/dang-ky-ngay-hoi"}
          className="festival-button filled" onClick={close}>
          Đăng ký
        </Link> : <Link href="/dang-nhap" className="festival-button filled"
          aria-current={path === "/dang-nhap" ? "page" : undefined} onClick={close}>
          Đăng nhập
        </Link>}
        <button ref={navButton} type="button" className="menu-toggle" aria-label={open ? "Đóng điều hướng" : "Mở điều hướng"} aria-expanded={open} aria-controls="festival-navigation" onClick={() => { setOpen(!open); setProfileOpen(false); }}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
    </div>
  </header>;
}

"use client";

import { ArrowUpRight, ChevronDown, Menu, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import SiteLogo from "./site-logo";

const links = [
  ["/", "Trang chủ"], ["/gioi-thieu", "Giới thiệu"], ["/ngay-hoi", "Ngày hội"], ["/cuoc-thi", "Cuộc thi"],
  ["/danh-gia", "Đánh giá năng lực"], ["/cong-truong", "Trường THPT"], ["/tin-tuc", "Tin tức"], ["/huong-dan", "Hướng dẫn"],
] as const;

function subscribeToScroll(notify: () => void) {
  window.addEventListener("scroll", notify, { passive: true });
  return () => window.removeEventListener("scroll", notify);
}

const hasScrolled = () => window.scrollY > 12;
const startsAtTop = () => false;

export default function SiteHeader() {
  const path = usePathname();
  const scrolled = useSyncExternalStore(subscribeToScroll, hasScrolled, startsAtTop);
  const [open, setOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const registerButton = useRef<HTMLButtonElement>(null);
  const navButton = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const registerMenu = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); setRegisterOpen(false); };

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (registerOpen) { setRegisterOpen(false); registerButton.current?.focus(); }
      else if (open) { setOpen(false); navButton.current?.focus(); }
    }
    function outside(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (!registerMenu.current?.contains(event.target)) setRegisterOpen(false);
      if (!navigation.current?.contains(event.target) && !navButton.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open, registerOpen]);

  return <header className="festival-header" data-scrolled={scrolled}>
    <div className="container header-inner">
      <Link href="/" className="festival-brand" aria-label="NEXTGEN TECHFEST 2027, trang chủ" onClick={close}><SiteLogo /></Link>
      <nav ref={navigation} id="festival-navigation" className={`festival-nav ${open ? "is-open" : ""}`} aria-label="Điều hướng chính">
        {links.map(([href, name]) => {
          const active = path === href || (href !== "/" && path.startsWith(href + "/"));
          return <Link href={href} key={href} aria-current={active ? "page" : undefined} onClick={close}>{name}</Link>;
        })}
        <Link className="mobile-profile" href="/tai-khoan" aria-current={path === "/tai-khoan" ? "page" : undefined} onClick={close}><UserRound size={17} aria-hidden="true" /> Hồ sơ</Link>
      </nav>
      <div className="nav-actions">
          <Link className="profile-link" href="/tai-khoan" aria-label="Hồ sơ cá nhân" aria-current={path === "/tai-khoan" ? "page" : undefined} onClick={close}><UserRound size={18} aria-hidden="true" /><span>Hồ sơ</span></Link>
          <div className="register-menu" ref={registerMenu}>
            <button ref={registerButton} className="festival-button filled" type="button" aria-expanded={registerOpen} aria-controls="register-choices" onClick={() => {setRegisterOpen(!registerOpen); setOpen(false);}}>
              Đăng ký <ChevronDown size={15} aria-hidden="true" />
            </button>
            <div className="register-choices" id="register-choices" hidden={!registerOpen}>
              <Link href="/dang-ky-ngay-hoi" onClick={close}>Tạo tài khoản <ArrowUpRight size={15} aria-hidden="true" /></Link>
              <Link href="/ngay-hoi#lich" onClick={close}>Xem lịch ngày hội <ArrowUpRight size={15} aria-hidden="true" /></Link>
              <Link href="/dang-ky-du-thi" onClick={close}>Đăng ký dự thi <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </div>
          </div>
          <button ref={navButton} type="button" className="menu-toggle" aria-label={open ? "Đóng điều hướng" : "Mở điều hướng"} aria-expanded={open} aria-controls="festival-navigation" onClick={() => {setOpen(!open); setRegisterOpen(false);}}>
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
      </div>
    </div>
  </header>;
}

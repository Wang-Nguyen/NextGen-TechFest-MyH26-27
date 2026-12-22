"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

type Activity = {
  group: "A" | "B" | "C";
  title: string;
  status: string;
  description: string;
  href: string;
  mode: string;
};
const groups = ["A", "B", "C"] as const;

export function Highlights({ activities, names }: { activities: Activity[]; names: string[] }) {
  const [tab, setTab] = useState(0);
  const group = groups[tab];
  return <section className="tf-highlights" aria-labelledby="home-highlights-title">
    <div className="home-section-head">
      <h2 id="home-highlights-title">Chương trình nổi bật</h2>
    </div>
    <div className="tf-tabs" role="tablist" aria-label="Cụm trải nghiệm">
      {names.map((name, index) => <button key={name} id={`home-highlight-tab-${index}`} type="button" role="tab"
        aria-selected={tab === index} aria-controls="home-highlight-panel" tabIndex={tab === index ? 0 : -1}
        onClick={() => setTab(index)} onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? names.length - 1
            : (index + (event.key === "ArrowRight" ? 1 : names.length - 1)) % names.length;
          setTab(next);
          event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
        }}>{name}</button>)}
    </div>
    <div className="tf-features" id="home-highlight-panel" role="tabpanel" aria-labelledby={`home-highlight-tab-${tab}`} tabIndex={0}>
      {activities.filter(item => item.group === group).slice(0, 4).map(({ title, status, description, mode, href }, index) =>
        <article key={`${group}-${title}`}>
          <div className="tf-photo" style={{ backgroundImage: `url(/techfest/home/feature${index}.webp)` }} />
          <div className="tf-feature-body">
            <div className="tf-feature-meta"><span data-open={status === "Đang mở"}>{status}</span><b>{mode}</b></div>
            <h3>{title}</h3><p>{description}</p>
            <strong>Dành cho thành viên TechFest</strong>
            <Link className="tf-btn" href={href}>{status === "Đang mở" ? "Đăng ký tham gia" : "Xem chi tiết"} <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
        </article>)}
      {!activities.some(item => item.group === group) && <p className="tf-empty">Chưa có chương trình nổi bật trong cụm này.</p>}
    </div>
    <Link className="festival-button home-directory-cta" href="/ngay-hoi#trai-nghiem">Xem tất cả</Link>
  </section>;
}

export function Steps({ steps }: { steps: readonly (readonly [string, string])[] }) {
  const [selected, setSelected] = useState(1);
  return <section className="tf-steps" aria-labelledby="home-steps-title">
    <h2 id="home-steps-title">5 bước tham gia</h2>
    <div className="tf-step-grid" data-selected={selected}>{steps.map(([title, description], index) => <button key={title} type="button"
      aria-label={`Bước ${index + 1}: ${title}`} aria-pressed={selected === index}
      onPointerEnter={event => {
        if (event.pointerType === "mouse") setSelected(index);
      }}
      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setSelected(index); }}
      onClick={() => setSelected(index)}
      style={{ backgroundImage: `url(/techfest/home/step${index}.webp)` }}>
      <span>0{index + 1}</span><strong>{title}</strong>
      <small>{selected === index ? description : "Xem chi tiết"}</small>
    </button>)}</div>
  </section>;
}

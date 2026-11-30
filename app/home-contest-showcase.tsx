"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";

export type ShowcaseEntry = {
  title: string;
  description: string;
  meta: string;
  href: string;
  image: string;
  imageAlt: string;
};

export default function HomeContestShowcase({ entries }: { entries: ShowcaseEntry[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const featured = entries[active];

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = entries.length - 1;
    const next = event.key === "ArrowLeft" ? (index + last) % entries.length :
      event.key === "ArrowRight" ? (index + 1) % entries.length :
      event.key === "Home" ? 0 : event.key === "End" ? last : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return <div className="contest-showcase">
    <div className="contest-showcase-heading">
      <p className="eyebrow">Cuộc thi</p>
      <h2>Đưa ý tưởng vào thử thách</h2>
    </div>
    <div className="contest-showcase-media">
      <Image key={featured.image} src={featured.image} alt={featured.imageAlt} fill
        sizes="(max-width: 820px) 100vw, 470px" unoptimized={!featured.image.startsWith("/techfest/")}
        referrerPolicy="no-referrer" />
    </div>
    {entries.length > 1 && <div className="contest-showcase-tabs" role="tablist" aria-label="Hạng mục nổi bật">
      {entries.map((entry, index) => <button type="button" role="tab" key={entry.href}
        ref={button => { tabs.current[index] = button; }} id={`${id}-tab-${index}`}
        aria-selected={index === active} aria-controls={`${id}-panel-${index}`} tabIndex={index === active ? 0 : -1}
        onClick={() => setActive(index)} onKeyDown={event => navigate(event, index)}>
        {entry.title}
      </button>)}
    </div>}
    {entries.map((entry, index) => <article className="contest-showcase-detail" key={entry.href}
      id={`${id}-panel-${index}`} role={entries.length > 1 ? "tabpanel" : undefined}
      aria-labelledby={entries.length > 1 ? `${id}-tab-${index}` : undefined} hidden={index !== active}>
      <div className="contest-showcase-copy">
        <h3>{entry.title}</h3>
        <p className="contest-showcase-meta">{entry.meta}</p>
        {entry.description && <p className="contest-showcase-summary">{entry.description}</p>}
      </div>
      <Link className="contest-showcase-rules" href={entry.href}>Xem thể lệ <ArrowUpRight size={23} aria-hidden="true" /></Link>
      <Link className="home-section-link contest-showcase-all" href="/cuoc-thi">Tất cả hạng mục <ArrowUpRight size={16} aria-hidden="true" /></Link>
    </article>)}
  </div>;
}

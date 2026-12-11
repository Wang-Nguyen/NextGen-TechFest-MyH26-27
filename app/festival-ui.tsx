import { ArrowDown, ArrowUpRight, CalendarDays, ChevronRight, Compass, Monitor, Trophy } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { publishedAssessments } from "@/lib/admin-operations";
import { assessments, faqs, guides, prototypeImages, zones, type PrototypeImageName } from "@/lib/festival";

export function SectionTitle({ label, title, text }: { label?: string; title: string; text?: string }) {
  return <div className="section-title">
    {label && <p className="eyebrow">{label}</p>}
    <h2>{title}</h2>
    {text && <p className="section-description">{text}</p>}
  </div>;
}

export function PageSections({ sections }: { sections: readonly (readonly [string, string])[] }) {
  return <nav className="festival-page-sections" aria-label="Nội dung trên trang">
    <div className="container">
      {sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}<ArrowDown size={15} aria-hidden="true" /></a>)}
    </div>
  </nav>;
}

export function PrototypeImage({ name, className = "", sizes = "(max-width: 600px) 100vw, (max-width: 820px) 45vw, 390px", eager }: {
  name: PrototypeImageName; className?: string; sizes?: string; eager?: boolean;
}) {
  return <figure className={`prototype-photo ${className}`}>
    <Image src={`/techfest/prototype/${name}.webp`} alt={prototypeImages[name]} fill sizes={sizes} loading={eager ? "eager" : undefined} />
  </figure>;
}

export function InteriorHero({ category, title, description, image, cover, hideImageOnMobile = false, children }: {
  category: string; title: string; description: string; image?: PrototypeImageName;
  cover?: { src: string; alt: string }; hideImageOnMobile?: boolean; children?: ReactNode;
}) {
  const photoClass = hideImageOnMobile ? "interior-photo mobile-text-only" : "interior-photo";
  return <section className="interior-hero">
    <div className={`container ${image || cover ? "interior-hero-grid" : ""}`}>
      <div className="interior-hero-copy" data-parallax-copy>
        <nav className="breadcrumb" aria-label="Đường dẫn trang"><Link href="/">Trang chủ</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{category}</span></nav>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children && <div className="action-row">{children}</div>}
      </div>
      {cover ? <figure className={`prototype-photo ${photoClass}`}>
        <img src={cover.src} alt={cover.alt} referrerPolicy="no-referrer" />
      </figure> : image && <PrototypeImage name={image} className={photoClass}
        sizes="(max-width: 820px) 100vw, min(67vw, 50vw + 220px)" eager={!hideImageOnMobile} />}
    </div>
  </section>;
}

export function ZoneCards() {
  return <div className="card-grid three">
    {zones.map(zone => <article key={zone.letter} className={`zone-card tile illustrated-card ${zone.color}`}>
      <PrototypeImage name={zone.image} />
      <div className="illustrated-body">
        <p className="tile-kicker">Cụm {zone.letter} · {zone.subtitle}</p>
        <h3>{zone.title}</h3><p>{zone.description}</p>
      </div>
    </article>)}
  </div>;
}

export function AssessmentCards({ published }: { published: ReturnType<typeof publishedAssessments> }) {
  const icons = { monitor: Monitor, compass: Compass };
  return <div className="card-grid two">
    {assessments.map(assessment => {
      const Icon = icons[assessment.icon];
      const bank = published.find(item => item.track === (assessment.type === "so" ? "digital" : "career"));
      return <article className="tile assessment-card" key={assessment.type} data-assessment={assessment.type}>
        <div className="icon-box"><Icon size={23} aria-hidden="true" /></div>
        <h3>{assessment.title}</h3><p>{assessment.description}</p>
        {bank && <div className="action-row">
          <Link className="festival-button outlined" href={`/danh-gia/bai/${bank.id}`}>
            {bank.title} <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>}
      </article>;
    })}
  </div>;
}

const resourceIcons = {
  "chuan-bi-ngay-hoi": CalendarDays,
  "chon-hang-muc": Trophy,
  "hai-bai-danh-gia": Compass,
};

export function ResourceLinks() {
  return <ul className="resource-links" role="list">
    {guides.map(guide => {
      const Icon = resourceIcons[guide.id];
      return <li key={guide.id}><Link href={guide.href}>
        <span className="icon-box"><Icon size={22} aria-hidden="true" /></span>
        <span className="resource-copy">
          <span className="resource-category">{guide.category}</span>
          <strong>{guide.title}</strong>
          <span>{guide.description}</span>
        </span>
        <ArrowUpRight className="resource-arrow" size={20} aria-hidden="true" />
      </Link></li>;
    })}
  </ul>;
}

export function FaqList() {
  return <div className="faq-list">
    {faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
  </div>;
}

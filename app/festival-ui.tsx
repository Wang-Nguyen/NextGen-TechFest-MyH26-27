import { ArrowDown, ArrowUpRight, CalendarDays, ChevronRight, Clock3, Compass, ListChecks, Monitor, MonitorCheck, Trophy } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { publishedAssessments } from "@/lib/admin-operations";
import { assessments, faqs, guides, prototypeImages, zones, type PrototypeImageName } from "@/lib/festival";
import ProgramDirectory from "./program-directory";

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

export function AssessmentCards({ home = false, heading, published, online = [], showSearch = true }: {
  home?: boolean; heading: ReactNode; published: ReturnType<typeof publishedAssessments>; showSearch?: boolean;
  online?: { id: string; title: string; track: "digital" | "career"; count: number; minutes: number }[];
}) {
  const icons = { monitor: Monitor, compass: Compass };
  if (home) return <div className="program-directory">
    <div className="program-directory-heading">{heading}</div>
    <div className="frame-tests">
      <div className="test-branches" aria-hidden="true">
        <svg viewBox="0 0 600 92" preserveAspectRatio="none" fill="none">
          <path d="M300 0C220 21 0 14 0 92" stroke="#7664ee" />
          <path d="M300 0C380 21 600 14 600 92" stroke="#1997a7" />
        </svg>
        <i/><i/>
        <strong><b>X</b> NEXTGEN</strong>
      </div>
      {assessments.map(({title,icon},index)=>{
        const Icon=icon==="monitor" ? MonitorCheck : Compass;
        const track=index===0?"digital":"career";
        const quiz=online.find(item=>item.track===track);
        const document=published.find(item=>item.track===track);
        const href=quiz?"/danh-gia/truc-tuyen/"+quiz.id:document?"/danh-gia/bai/"+document.id:"/danh-gia#bai-danh-gia";
        return <article key={track}>
          <div><Icon/><span>BÀI 0{index+1}</span></div>
          <h3>{title}</h3>
          <p>{index===0?"Tìm hiểu cách bạn dùng AI, kiểm chứng thông tin, bảo vệ dữ liệu và sáng tạo nội dung số.":"Nhìn lại sở thích, cách bạn học, làm việc cùng người khác và giải quyết vấn đề."}</p>
          <div>{(index===0?["Tư duy AI","An toàn dữ liệu","Sáng tạo số"]:["Sở thích","Làm việc nhóm","Giải quyết vấn đề"]).map(tag=><span key={tag}>{tag}</span>)}</div>
          <Link href={href} aria-label={"Kiểm tra năng lực – "+title}>Kiểm tra năng lực »</Link>
        </article>;
      })}
    </div>
  </div>;
  const items = [...online.map(item => ({ ...item, availableOnline: true as const })), ...published.map(item => ({ ...item, availableOnline: false as const }))].map(bank => {
    const category = assessments[bank.track === "digital" ? 0 : 1];
    const Icon = icons[category.icon];
    return { id: bank.id, searchText: `${bank.title} ${category.title}`,
      content: <article className="tile assessment-card" data-assessment={category.type}>
        <div className="assessment-category"><span className="icon-box"><Icon size={20} aria-hidden /></span>{category.title}</div>
        <h3><Link href={`/danh-gia/${bank.availableOnline ? "truc-tuyen" : "bai"}/${bank.id}`}>{bank.title}</Link></h3>
        <div className="assessment-summary">
          {bank.availableOnline ? <>
            <span><ListChecks size={16} aria-hidden />{bank.count} câu</span>
            <span><Clock3 size={16} aria-hidden />{bank.minutes} phút</span>
          </> : <span>Đề tài liệu</span>}
          <ChevronRight size={20} aria-hidden />
        </div>
      </article> };
  });
  return <>
    <ProgramDirectory heading={heading} items={items} label="bài đánh giá" placeholder={showSearch ? "Tên bài đánh giá hoặc loại bài" : undefined}
      empty="Chưa có bài đánh giá nào được công bố." />
    {!items.length && <div className="card-grid two assessment-category-grid">
      {assessments.map(category => {
        const Icon = icons[category.icon];
        return <article className="tile assessment-card" key={category.type} data-assessment={category.type}>
          <div className="icon-box"><Icon size={20} aria-hidden="true" /></div>
          <h3>{category.title}</h3><p>{category.description}</p>
        </article>;
      })}
    </div>}
  </>;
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

export function FaqList({ firstOpen = false }: { firstOpen?: boolean }) {
  return <div className="faq-list">
    {faqs.map(([question, answer], index) => <details key={question} open={firstOpen && index === 0}>
      <summary>{question}</summary><p>{answer}</p>
    </details>)}
  </div>;
}

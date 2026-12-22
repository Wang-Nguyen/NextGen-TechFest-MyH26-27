import HomeBanner from "./home-banner";
import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import "./policy.css";

export default function PolicyDocument({ title, description, icon: DocumentIcon, topics }: {
  title: string;
  description: string;
  icon: LucideIcon;
  topics: { id: string; title: string; icon: LucideIcon; content: ReactNode }[];
}) {
  return <main className="festival-page privacy-page">
    <header className="interior-hero privacy-hero motion-header">
      <HomeBanner />
      <div className="container privacy-container privacy-hero-inner">
        <div>
          <nav className="breadcrumb" aria-label="Đường dẫn trang">
            <Link href="/">Trang chủ</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{title}</span>
          </nav>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="privacy-hero-icon" aria-hidden="true">
          <DocumentIcon strokeWidth={1.4} />
        </div>
      </div>
    </header>

    <div className="container privacy-container privacy-layout">
      <nav className="privacy-nav" aria-labelledby="privacy-nav-title">
        <h2 id="privacy-nav-title">Trên trang này</h2>
        <ul role="list">
          {topics.map(({ id, title }) => <li key={id}>
            <a href={`#${id}`}>{title}<ChevronRight size={15} aria-hidden="true" /></a>
          </li>)}
        </ul>
      </nav>

      <div className="privacy-topics">
        {topics.map(({ id, title, icon: Icon, content }) => <section
          key={id} id={id} className="tile privacy-topic" aria-labelledby={`${id}-title`} data-page-intro
        >
          <div className="privacy-topic-heading">
            <span className="icon-box"><Icon size={21} aria-hidden="true" /></span>
            <h2 id={`${id}-title`}>{title}</h2>
          </div>
          {content}
        </section>)}

      </div>
    </div>
  </main>;
}

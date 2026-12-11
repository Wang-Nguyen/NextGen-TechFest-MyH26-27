import { ChevronRight, FileText } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { articleExcerpt } from "@/lib/article-document";
import { schoolSection } from "@/lib/festival";
import type { publishedContent } from "@/lib/admin-operations";

type NewsItem = ReturnType<typeof publishedContent>[number];
type NewsCategory = { id: string; name: string };
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });

export function NewsDate({ value }: { value: unknown }) {
  const date = new Date(Number(value));
  return <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time>;
}

export function NewsBreadcrumb({ children }: { children: ReactNode }) {
  return <nav className="news-breadcrumb" aria-label="Đường dẫn tin tức">
    <Link href="/tin-tuc">Tin tức</Link>
    <ChevronRight size={14} aria-hidden="true" />
    {children}
  </nav>;
}

export function NewsMasthead({ title, categories, activeId }: {
  title: string; categories: NewsCategory[]; activeId?: string;
}) {
  return <header className="news-masthead">
    <div className="container news-wrap">
      {activeId && <NewsBreadcrumb><span aria-current="page">{title}</span></NewsBreadcrumb>}
      <h1>{title}</h1>
      {!activeId && <p>Thông báo và tài liệu chính thức từ Ban tổ chức TechFest.</p>}
      <nav className="news-sections" aria-label="Chuyên mục tin tức">
        <Link href={schoolSection.href}>{schoolSection.label}</Link>
        <Link href="/tin-tuc" aria-current={!activeId ? "page" : undefined}>Tất cả tin</Link>
        {categories.map(category => <Link key={category.id} href={`/tin-tuc/chuyen-muc/${category.id}`}
          aria-current={category.id === activeId ? "page" : undefined}>{category.name}</Link>)}
        <Link href="/tin-tuc#tai-lieu">Tài liệu</Link>
      </nav>
    </div>
  </header>;
}

export function NewsList({ items, categoryLabels, empty }: {
  items: NewsItem[]; categoryLabels?: Map<string, string>; empty: string;
}) {
  if (!items.length) return <p className="news-empty">{empty}</p>;

  return <div className="news-list">
    {items.map((item, index) => {
      const id = String(item.id);
      const excerpt = articleExcerpt(String(item.body), 170);
      const category = categoryLabels?.get(id);
      return <article className="news-list-item" id={`thong-bao-${id}`} key={id}>
        <Link className="news-list-link" href={`/tin-tuc/${id}`} aria-labelledby={`tin-${id}-title`}>
          <span className="news-thumbnail" aria-hidden="true">
            {item.cover_alt ? <Image src={`/media-bai-viet/${id}`} alt="" width={320} height={200}
              loading={index === 0 ? "eager" : "lazy"} unoptimized />
              : <FileText size={26} />}
          </span>
          <div className="news-list-copy">
            <p className="news-meta">
              {category && <span className="news-category-label">{category}</span>}
              <NewsDate value={item.published_at} />
            </p>
            <h3 id={`tin-${id}-title`}>{item.title}</h3>
            {excerpt && <p className="news-excerpt">{excerpt}</p>}
          </div>
        </Link>
      </article>;
    })}
  </div>;
}

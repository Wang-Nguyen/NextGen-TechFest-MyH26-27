import HomeBanner from "../home-banner";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import NewsRows from "../news-rows";
import Link from "next/link";
import type { ReactNode } from "react";
import { articleExcerpt } from "@/lib/article-document";
import { articlePublicPath } from "@/lib/article-editorial";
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
  return <header className="news-masthead motion-header">
    <HomeBanner />
    <div className="container news-wrap">
      {activeId && <NewsBreadcrumb><span aria-current="page">{title}</span></NewsBreadcrumb>}
      <h1>{title}</h1>
      {!activeId && <p>Thông báo và tài liệu chính thức từ Ban tổ chức TechFest.</p>}
      <nav className="news-sections site-news-categories" aria-label="Chuyên mục tin tức">
        <Link href="/tin-tuc" aria-current={!activeId ? "page" : undefined}>Tất cả tin</Link>
        {categories.map(category => <Link key={category.id} href={`/tin-tuc/chuyen-muc/${category.id}`}
          aria-current={category.id === activeId ? "page" : undefined}>{category.name}<ArrowUpRight size={15} aria-hidden /></Link>)}
        <Link href="/tin-tuc#tai-lieu">Tài liệu<ArrowUpRight size={15} aria-hidden /></Link>
      </nav>
    </div>
  </header>;
}

export function NewsList({ items, categoryLabels, category, empty }: {
  items: NewsItem[]; categoryLabels?: Map<string, string>; category?: string; empty: string;
}) {
  if (!items.length) return <p className="news-empty">{empty}</p>;

  return <NewsRows items={items.map(item => {
    const id = String(item.id);
    const label = category ?? categoryLabels?.get(id);
    return {
      id, href: articlePublicPath(id, item.slug), title: item.title,
      label: <>{label && `${label} · `}<NewsDate value={item.published_at} /></>,
      description: String(item.excerpt || articleExcerpt(String(item.body), 170)),
    };
  })} />;
}

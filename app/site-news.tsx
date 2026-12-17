"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Flame } from "lucide-react";
import { adminPath } from "@/lib/admin-path";

type Item = { pages: string[]; href: string; title: string; category: string; featured: boolean; date: string };

export default function SiteNews({ items, categories }: { items: Item[]; categories: { id: string; name: string }[] }) {
  const path = usePathname();
  if (path === "/" || path === "/tin-tuc" || path.startsWith(adminPath)) return null;
  const visible = items.filter(item => item.href !== path && !item.pages.includes(path)).slice(0, 3);

  return <section className="site-news" aria-labelledby="site-news-title">
    <div className="container">
      <div className="site-news-heading">
        <h2 id="site-news-title">Tin tức</h2>
        <Link href="/tin-tuc">Xem tất cả <ArrowUpRight size={17} aria-hidden /></Link>
      </div>
      {visible.length ? <div className="site-news-list">
        {visible.map(item => <Link key={item.href} href={item.href}>
          <span>{item.featured && <strong><Flame size={15} aria-hidden />Nổi bật</strong>}
            {item.category && <b>{item.category}</b>}{item.date}</span>
          <h3>{item.title}</h3>
        </Link>)}
      </div> : <NewsCategories categories={categories} />}
    </div>
  </section>;
}

export function NewsCategories({ categories }: { categories: { id: string; name: string }[] }) {
  return <div className="site-news-categories">
    {categories.slice(0, 6).map(category => <Link key={category.id} href={`/tin-tuc/chuyen-muc/${encodeURIComponent(category.id)}`}>
      {category.name}<ArrowUpRight size={15} aria-hidden />
    </Link>)}
    {!categories.length && <Link href="/tin-tuc#thong-bao">Tin mới nhất <ArrowUpRight size={15} aria-hidden /></Link>}
  </div>;
}

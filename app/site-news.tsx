"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import NewsRows from "./news-rows";
import { ArrowUpRight } from "lucide-react";
import { adminPath } from "@/lib/admin-path";

type Item = { description: string; pages: string[]; href: string; title: string; category: string; featured: boolean; date: string };

export default function SiteNews({ items, categories }: { items: Item[]; categories: { id: string; name: string }[] }) {
  const path = usePathname();
  if (path === "/" || path === "/tin-tuc" || path.startsWith("/tin-tuc/") || path.startsWith(adminPath)) return null;
  const visible = items.filter(item => item.href !== path && !item.pages.includes(path)).slice(0, 3);
  if (path === "/gioi-thieu" && !visible.length && !categories.length) return null;

  return <section className="site-news" aria-labelledby="site-news-title">
    <div className="container">
      <div className="site-news-heading">
        <h2 id="site-news-title">Tin tức</h2>
        <Link href="/tin-tuc">Xem tất cả <ArrowUpRight size={17} aria-hidden /></Link>
      </div>
      {(categories.length > 0 || !visible.length) && <NewsCategories categories={categories} />}
      {visible.length > 0 && <NewsRows items={visible.map(item => ({
        href: item.href, title: item.title, description: item.description,
        label: [item.featured && "Nổi bật", item.category, item.date].filter(Boolean).join(" · "),
      }))} />}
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

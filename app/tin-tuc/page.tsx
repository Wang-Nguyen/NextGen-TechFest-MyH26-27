import { publicSeo } from "@/lib/public-seo";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { articleCategories, articleCategoryIds, publishedContent } from "@/lib/admin-operations";
import { ResourceLinks, SectionTitle } from "../festival-ui";
import { NewsList, NewsMasthead } from "./news-ui";
import "../article.css";

export function generateMetadata() { return { title: "Tin tức và tài liệu", ...publicSeo("/tin-tuc","Tin tức và tài liệu") }; }
export const dynamic = "force-dynamic";
export default function News() {
  const announcements = publishedContent();
  const categories = articleCategories();
  const membership = articleCategoryIds(announcements.map(item => String(item.id)));
  const categoryLabels = new Map<string, string>();
  for (const [id, categoryIds] of membership) {
    const primary = categories.find(category => categoryIds.includes(category.id));
    if (primary) categoryLabels.set(id, primary.name);
  }
  return <main className="festival-page" data-theme="news">
    <NewsMasthead title="Tin tức và thông báo" categories={categories} />
    <section className="container news-wrap news-feed" id="thong-bao">
      <h2 className="news-section-title">Tin mới nhất</h2>
      <NewsList items={announcements} categoryLabels={categoryLabels} empty="Chưa có thông báo chính thức." />
    </section>
    <section className="section tint" id="tai-lieu"><div className="container news-wrap">
      <div className="festival-section-heading">
        <SectionTitle title="Tài liệu chuẩn bị" />
        <Link href="/huong-dan" className="text-link">Xem hướng dẫn tham gia <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      <ResourceLinks />
    </div></section>
  </main>;
}

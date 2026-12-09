import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { articleCategories, articleCategoryIds, publishedContent } from "@/lib/admin-operations";
import { articleExcerpt } from "@/lib/article-document";
import { InteriorHero, ResourceLinks, SectionTitle } from "../festival-ui";
import "../article.css";

export const metadata = { title: "Tin tức và tài liệu" };
export const dynamic = "force-dynamic";
const announcementDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });

export default function News() {
  const announcements = publishedContent();
  const membership = articleCategoryIds(announcements.map(item => String(item.id)));
  const columns = articleCategories().map(category => ({ ...category,
    articles: announcements.filter(item => membership.get(String(item.id))?.includes(category.id)),
  }));
  const uncategorized = announcements.filter(item => !membership.get(String(item.id))?.length);
  if (uncategorized.length) columns.push({ id: "chua-phan-muc", name: columns.length ? "Tin khác" : "Tin mới", articles: uncategorized });
  const anchors = new Set<string>();
  return <main className="festival-page" data-theme="news">
    <InteriorHero category="Tin tức" title="Tin tức và tài liệu TechFest" description="Theo dõi thông báo chính thức và tra cứu tài liệu về ngày hội, các hạng mục thi và hai bài đánh giá." image="maker">
      <Link href="#thong-bao" className="festival-button filled">Xem thông báo <ArrowDown size={17} aria-hidden="true" /></Link>
      <Link href="#tai-lieu" className="festival-button outlined">Tra cứu tài liệu</Link>
    </InteriorHero>
    <section className="section container festival-split" id="thong-bao">
      <SectionTitle title="Thông báo từ Ban tổ chức" />
      {columns.length || uncategorized.length ? <div className="news-category-grid">{columns.map(column => <section className="news-category" id={`chuyen-muc-${column.id}`} key={column.id}>
        <h3>{column.name}</h3>
        <div className="announcement-list">{column.articles.map(item => {
          const published = new Date(Number(item.published_at));
          const id = String(item.id);
          const anchor = anchors.has(id) ? undefined : `thong-bao-${id}`;
          anchors.add(id);
          return <article className="tile news-article-card" id={anchor} key={id}>
            {item.cover_alt && <Image src={`/media-bai-viet/${id}`} alt={String(item.cover_alt)} width={480} height={270} unoptimized />}
            <time dateTime={published.toISOString()}>{announcementDate.format(published)}</time>
            <h4><Link href={`/tin-tuc/${id}`}>{item.title}</Link></h4>
            <p>{articleExcerpt(String(item.body),170)}</p>
          </article>;
        })}{column.articles.length === 0 && <p>Chưa có bài viết trong chuyên mục này.</p>}</div>
      </section>)}</div> : <div className="tile"><p>Chưa có thông báo chính thức. Bạn có thể xem tài liệu chuẩn bị bên dưới.</p></div>}
    </section>
    <section className="section tint" id="tai-lieu"><div className="container">
      <div className="festival-section-heading">
        <SectionTitle title="Tài liệu chuẩn bị" />
        <Link href="/huong-dan" className="text-link">Xem hướng dẫn tham gia <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      <ResourceLinks />
    </div></section>
  </main>;
}

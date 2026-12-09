import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { articleCategory, publishedCategoryArticles } from "@/lib/admin-operations";
import { programId } from "@/lib/access-context";
import { articleExcerpt } from "@/lib/article-document";
import { InteriorHero, SectionTitle } from "../../../festival-ui";
import "../../../article.css";

type Props = { params: Promise<{ id: string }> };
const announcementDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = programId((await params).id);
  const category = id ? articleCategory(id) : undefined;
  return { title: category?.name ?? "Chuyên mục tin tức" };
}

export default async function NewsCategory({ params }: Props) {
  const id = programId((await params).id);
  const category = id ? articleCategory(id) : undefined;
  if (!id || !category) notFound();

  const articles = publishedCategoryArticles(id);
  return <main className="festival-page" data-theme="news">
    <InteriorHero category="Tin tức" title={category.name}
      description={`Các bài viết đã xuất bản trong chuyên mục ${category.name}.`} image="maker">
      <Link href="/tin-tuc" className="festival-button outlined"><ArrowLeft size={17} aria-hidden="true" /> Tất cả tin tức</Link>
    </InteriorHero>
    <section className="section container festival-split">
      <SectionTitle title="Bài viết trong chuyên mục" />
      {articles.length > 0 ? <div className="news-category-grid"><section className="news-category">
        <div className="announcement-list">{articles.map(item => {
          const published = new Date(Number(item.published_at));
          const articleId = String(item.id);
          return <article className="tile news-article-card" key={articleId}>
            {item.cover_alt && <Image src={`/media-bai-viet/${articleId}`} alt={String(item.cover_alt)} width={480} height={270} unoptimized />}
            <time dateTime={published.toISOString()}>{announcementDate.format(published)}</time>
            <h3><Link href={`/tin-tuc/${articleId}`}>{item.title}</Link></h3>
            <p>{articleExcerpt(String(item.body), 170)}</p>
          </article>;
        })}</div>
      </section></div> : <div className="tile"><p>Chuyên mục này chưa có bài viết được xuất bản.</p></div>}
    </section>
  </main>;
}

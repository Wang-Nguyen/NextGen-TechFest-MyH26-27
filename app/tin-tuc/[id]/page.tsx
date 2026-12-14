import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { articleCategories, articleCategoryIds, publishedArticle, publishedCategoryArticles } from "@/lib/admin-operations";
import { programId } from "@/lib/access-context";
import { articleExcerpt } from "@/lib/article-document";
import { articlePublicPath, articleRouteId } from "@/lib/article-editorial";
import { articleFileLink } from "@/lib/article-file";
import { appUrl } from "@/lib/mail";
import ArticleBody from "../../article-body";
import { NewsBreadcrumb, NewsDate } from "../news-ui";
import "../../article.css";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = programId((await params).id);
  const article = id && publishedArticle(articleRouteId(id));
  return article ? { title: String(article.title), description: String(article.excerpt || articleExcerpt(String(article.body), 160)) || undefined,
    alternates: { canonical: new URL(articlePublicPath(article.id, article.slug), appUrl()) } }
    : { title: "Tin tức" };
}

export default async function NewsArticle({ params }: Props) {
  const segment = programId((await params).id);
  const article = segment && publishedArticle(articleRouteId(segment));
  if (!article) notFound();
  const id = String(article.id);
  const ids = articleCategoryIds([id]).get(id) ?? [];
  const primary = ids.length ? articleCategories().find(category => ids.includes(category.id)) : undefined;
  const related = primary ? publishedCategoryArticles(primary.id, 4).filter(item => item.id !== id).slice(0, 3) : [];
  return <main className="festival-page" data-theme="news">
    <article className="container news-article">
      <NewsBreadcrumb>
        {primary ? <Link href={`/tin-tuc/chuyen-muc/${primary.id}`}>{primary.name}</Link> : <span aria-current="page">Bài viết</span>}
      </NewsBreadcrumb>
      <header className="news-article-heading">
        <h1>{article.title}</h1>
        <p className="news-meta"><CalendarDays size={16} aria-hidden="true" /><NewsDate value={article.published_at} />
          {article.byline ? <span>{String(article.byline)}</span> : null}</p>
      </header>
      {article.cover_alt && <figure className="news-cover-frame">
        <Image className="news-article-cover" src={`/media-bai-viet/${id}`} alt={String(article.cover_alt)}
          width={960} height={540} unoptimized priority />
      </figure>}
      <ArticleBody body={String(article.body)} format={article.format} mediaUrl={article.media_url}
        mediaFile={articleFileLink(article.media_id, article.media_name)} />
    </article>
    {related.length > 0 && <section className="container news-article news-related" aria-labelledby="news-related-title">
      <h2 id="news-related-title" className="news-section-title">Cùng chuyên mục</h2>
      <ul>
        {related.map(item => <li key={String(item.id)}>
          <Link href={articlePublicPath(item.id, item.slug)}>{item.title}<ArrowUpRight size={16} aria-hidden="true" /></Link>
          <NewsDate value={item.published_at} />
        </li>)}
      </ul>
    </section>}
  </main>;
}

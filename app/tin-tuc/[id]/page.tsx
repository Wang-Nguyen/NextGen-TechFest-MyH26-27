import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { articleCategories, articleCategoryIds, publishedArticle } from "@/lib/admin-operations";
import { programId } from "@/lib/access-context";
import ArticleBody from "../../article-body";
import "../../article.css";

type Props = { params: Promise<{ id: string }> };
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = programId((await params).id);
  const article = id && publishedArticle(id);
  return { title: article ? String(article.title) : "Tin tức" };
}

export default async function NewsArticle({ params }: Props) {
  const id = programId((await params).id);
  const article = id && publishedArticle(id);
  if (!id || !article) notFound();
  const ids = articleCategoryIds([id]).get(id) ?? [];
  const categories = articleCategories().filter(category => ids.includes(category.id));
  const published = new Date(Number(article.published_at));
  return <main className="festival-page" data-theme="news"><article className="section container news-article">
    <Link href="/tin-tuc#thong-bao" className="festival-button outlined"><ArrowLeft size={17} aria-hidden="true" /> Về trang tin tức</Link>
    <header>
      {categories.length > 0 && <p>{categories.map(category => category.name).join(" · ")}</p>}
      <h1>{article.title}</h1>
      <time dateTime={published.toISOString()}>{dateFormat.format(published)}</time>
    </header>
    {article.cover_alt && <Image className="news-article-cover" src={`/media-bai-viet/${id}`} alt={String(article.cover_alt)} width={960} height={540} unoptimized priority />}
    <ArticleBody body={String(article.body)} />
  </article></main>;
}

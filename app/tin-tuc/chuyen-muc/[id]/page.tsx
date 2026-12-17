import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { articleCategories, articleCategory, publishedCategoryArticles } from "@/lib/admin-operations";
import { programId } from "@/lib/access-context";
import { NewsList, NewsMasthead } from "../../news-ui";
import "../../../article.css";

type Props = { params: Promise<{ id: string }> };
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
    <NewsMasthead title={category.name} categories={articleCategories()} activeId={id} />
    <section className="container news-wrap news-feed">
      <h2 className="news-section-title">Tin mới trong chuyên mục</h2>
      <NewsList items={articles} category={category.name} empty="Chuyên mục này chưa có bài viết được xuất bản." />
    </section>
  </main>;
}

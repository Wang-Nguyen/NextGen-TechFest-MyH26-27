import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { NewsCategories } from "./site-news";
import { categoryPage } from "@/lib/page-categories";
import { articleCategories, type pageNews } from "@/lib/admin-operations";
import { NewsList } from "./tin-tuc/news-ui";
import "./article.css";

export default function PageNews({ news }: { news: ReturnType<typeof pageNews> }) {
  if (!news) return null;
  const categories = articleCategories().filter(item => !categoryPage(item.name));
  return <section className="container news-feed page-news" aria-labelledby="page-news-title">
    <div className="site-news-heading">
      <h2 id="page-news-title">Tin mới</h2>
      <Link href={`/tin-tuc/chuyen-muc/${news.id}`} aria-label={`Xem tất cả tin trong mục ${news.name}`}>
        Xem tất cả <ArrowUpRight size={17} aria-hidden />
      </Link>
    </div>
    {categories.length > 0 && <NewsCategories categories={categories} />}
    <NewsList items={news.items} category={news.name} empty="" />
  </section>;
}

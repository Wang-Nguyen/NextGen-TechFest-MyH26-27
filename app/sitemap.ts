import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/mail";
import { rows } from "@/lib/admin-operations";
import { articlePublicPath } from "@/lib/article-editorial";
import { publicPaths } from "@/lib/site-options";

export const dynamic="force-dynamic";
export default function sitemap():MetadataRoute.Sitemap {
  const origin=appUrl();
  const articles=rows("SELECT a.id,e.slug FROM ops_content a LEFT JOIN ops_article_editorial e ON a.id=e.article_id WHERE a.status='published'");
  return [...publicPaths,...articles.map(row=>articlePublicPath(row.id,row.slug))].map(path=>({url:new URL(path,origin).href}));
}

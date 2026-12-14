import { adminPath } from "./admin-path";
import type { ArticleFormat } from "./article-editorial";

export const articleFileOptions = {
  document: { accept: ".pdf,.doc,.docx,.xls,.xlsx", maxBytes: 8_000_000, limit: "8 MB", formats: "PDF, Word hoặc Excel" },
  video: { accept: ".mp4,.webm", maxBytes: 20_000_000, limit: "20 MB", formats: "MP4 hoặc WebM" },
} as const;
export type ArticleFileKind = Exclude<ArticleFormat, "rich">;
export type ArticleFileLink = { href: string; name: string };

export function articleFileHref(id: string, admin = false) {
  return (admin ? adminPath : "") + "/media-bai-viet/tep/" + id;
}

export function articleFileLink(id: unknown, name: unknown, admin = false): ArticleFileLink | undefined {
  if (typeof id === "string" && id && typeof name === "string" && name) return { href: articleFileHref(id, admin), name };
}

export function validArticleFile(file: File, kind: ArticleFileKind) {
  const { accept, maxBytes } = articleFileOptions[kind];
  const suffix = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];
  return Boolean(suffix && accept.split(",").includes(suffix) && file.size > 0 && file.size <= maxBytes);
}

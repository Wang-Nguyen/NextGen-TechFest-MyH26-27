const articlePrefix = "techfest-article-v1\n";
const blocks = ["paragraph", "heading", "bulletList", "orderedList", "blockquote", "image"];
const inline = ["text", "hardBreak"];
const childrenByType = new Map([
  ["doc", [...blocks, "table"]], ["blockquote", blocks], ["listItem", blocks],
  ["paragraph", inline], ["heading", inline], ["bulletList", ["listItem"]], ["orderedList", ["listItem"]],
  ["table", ["tableRow"]], ["tableRow", ["tableCell", "tableHeader"]],
  ["tableCell", ["paragraph"]], ["tableHeader", ["paragraph"]],
]);
const marks = new Set(["bold", "italic", "underline", "strike", "link", "articlePaint"]);
export const articlePaintColors = [
  { value: "", label: "Mặc định" },
  { value: "blue", label: "Xanh dương" },
  { value: "green", label: "Xanh lá" },
  { value: "red", label: "Đỏ" },
  { value: "amber", label: "Vàng" },
] as const;
export function isArticlePaint(value: unknown): value is Exclude<(typeof articlePaintColors)[number]["value"], ""> {
  return typeof value === "string" && value !== "" && articlePaintColors.some(color => color.value === value);
}
export function isArticleIndent(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 4;
}
export type ArticleTextAlignment = "left" | "center" | "right" | "justify";
export function isArticleTextAlignment(value: unknown): value is ArticleTextAlignment {
  return value === "left" || value === "center" || value === "right" || value === "justify";
}
export const maxArticleUploads = 4;
export const articleImageMaxBytes = 750_000;
export const articleAttachmentPath = "/media-bai-viet/noi-dung/";
export const articleLibraryImagePath = "/media-bai-viet/thu-vien/";
const attachmentPattern = /^\/media-bai-viet\/noi-dung\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/;
const libraryImagePattern = /^\/media-bai-viet\/thu-vien\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/;

export type ArticleNode = {
  type: string;
  text?: string;
  attrs?: { level?: number; src?: string; alt?: string; textAlign?: ArticleTextAlignment; indent?: number; colspan?: number; rowspan?: number };
  marks?: { type: string; attrs?: { href?: string; ink?: string; highlight?: string } }[];
  content?: ArticleNode[];
};

export function articleImageUrl(value: unknown) {
  if (typeof value !== "string" || !value || value.length > 1000) return;
  if (libraryImagePattern.test(value)) return value;
  const url = URL.parse(value);
  if (url?.protocol === "https:" && !url.username && !url.password) return url.href;
}

export function articleAttachmentId(src: unknown) {
  return typeof src === "string" ? attachmentPattern.exec(src)?.[1] : undefined;
}

type ArticleImageTree = { type?: string; attrs?: { src?: unknown }; content?: ArticleImageTree[] };

export function articleAttachmentIds(doc: ArticleImageTree): string[] {
  const id = doc.type === "image" && articleAttachmentId(doc.attrs?.src);
  return id ? [id] : (doc.content ?? []).flatMap(articleAttachmentIds);
}

function cleanNode(input: unknown, allowed: string[], depth = 0): ArticleNode {
  if (!input || typeof input !== "object" || depth > 12) throw new Error("Invalid article node");
  const node = input as ArticleNode;
  if (!allowed.includes(node.type)) throw new Error("Unsupported article node");
  const clean: ArticleNode = { type: node.type };
  if (node.type === "text") {
    if (typeof node.text !== "string" || !node.text) throw new Error("Invalid article text");
    clean.text = node.text;
    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks) || node.marks.length > marks.size || node.marks.some(mark => !marks.has(mark?.type))) {
        throw new Error("Unsupported article formatting");
      }
      clean.marks = node.marks.flatMap<NonNullable<ArticleNode["marks"]>[number]>(({ type, attrs }) => {
        if (type === "link") {
          const href = articleImageUrl(attrs?.href);
          return href ? [{ type, attrs: { href } }] : [];
        }
        if (type === "articlePaint") {
          const ink = isArticlePaint(attrs?.ink) ? attrs.ink : undefined;
          const highlight = isArticlePaint(attrs?.highlight) ? attrs.highlight : undefined;
          return ink || highlight ? [{ type, attrs: { ink, highlight } }] : [];
        }
        return [{ type }];
      });
    }
  }
  if (node.type === "heading") {
    const level = node.attrs?.level;
    if (level !== 2 && level !== 3) throw new Error("Invalid article heading");
    clean.attrs = { level };
  }
  if (node.type === "paragraph" || node.type === "heading") {
    const textAlign = node.attrs?.textAlign;
    if (isArticleTextAlignment(textAlign) && textAlign !== "left") clean.attrs = { ...clean.attrs, textAlign };
    if (isArticleIndent(node.attrs?.indent)) clean.attrs = { ...clean.attrs, indent: node.attrs.indent };
  }
  if (node.type === "image") {
    const src = articleAttachmentId(node.attrs?.src) ? node.attrs?.src : articleImageUrl(node.attrs?.src);
    const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt.trim() : "";
    if (!src || !alt || alt.length > 160) throw new Error("Invalid article image");
    clean.attrs = { src, alt };
  }
  if (node.content !== undefined) {
    const childTypes = childrenByType.get(node.type);
    if (!childTypes || !Array.isArray(node.content)) throw new Error("Invalid article content");
    clean.content = node.content.map(child => cleanNode(child, childTypes, depth + 1));
  }
  if (["doc", "blockquote", "bulletList", "orderedList", "listItem", "table", "tableRow", "tableCell", "tableHeader"].includes(node.type) && !clean.content?.length) {
    throw new Error("Empty article block");
  }
  if (node.type === "tableCell" || node.type === "tableHeader") {
    for (const key of ["colspan", "rowspan"] as const) {
      const span = node.attrs?.[key];
      if (typeof span === "number" && Number.isInteger(span) && span >= 2 && span <= 50) clean.attrs = { ...clean.attrs, [key]: span };
    }
  }
  if (node.type === "listItem" && clean.content?.[0].type !== "paragraph") throw new Error("Invalid list item");
  return clean;
}

function articleText(node: ArticleNode): string {
  return node.text ?? node.content?.map(articleText).join(["paragraph", "heading"].includes(node.type) ? "" : " ") ?? "";
}

export function encodeArticleDocument(value: string, allowEmptyText = false) {
  const doc = cleanNode(JSON.parse(value), ["doc"]);
  if (!allowEmptyText && !articleText(doc).trim()) throw new Error("Empty article text");
  return articlePrefix + JSON.stringify(doc);
}

export function readArticleDraft(document: string): ArticleNode {
  try { return cleanNode(JSON.parse(document), ["doc"]); }
  catch { return { type: "doc", content: [{ type: "paragraph" }] }; }
}

export function readArticleDocument(body: string): ArticleNode {
  if (body.startsWith(articlePrefix)) return readArticleDraft(body.slice(articlePrefix.length));
  return { type: "doc", content: body.split(/\r?\n/).map(text => ({
    type: "paragraph", content: text ? [{ type: "text", text }] : undefined,
  })) };
}

export function articleExcerpt(body: string, limit = 220) {
  const text = articleText(readArticleDocument(body)).replace(/\s+/g, " ").trim();
  return text.length > limit ? text.slice(0, limit).replace(/\s+\S*$/, "") + "…" : text;
}

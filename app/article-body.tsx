import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import { ArrowUpRight, FileText, Video } from "lucide-react";
import { articleAttachmentId, articleImageUrl, readArticleDocument, readArticleDraft, type ArticleNode } from "@/lib/article-document";
import { articleFormat } from "@/lib/article-editorial";
import type { ArticleFileLink } from "@/lib/article-file";
import { adminPath } from "@/lib/admin-path";
import "./article.css";

function articleNode(node: ArticleNode, previewImages: boolean, localImage?: (id: string) => string | undefined): ReactNode {
  const children = node.content?.map((child, index) => <Fragment key={index}>{articleNode(child, previewImages, localImage)}</Fragment>);
  switch (node.type) {
    case "text": return node.marks?.reduce<ReactNode>((text, mark) => {
      if (mark.type === "bold") return <strong>{text}</strong>;
      if (mark.type === "italic") return <em>{text}</em>;
      if (mark.type === "underline") return <u>{text}</u>;
      if (mark.type === "link") return <a href={mark.attrs?.href} rel="noopener noreferrer">{text}</a>;
      if (mark.type === "articlePaint") return <span data-article-ink={mark.attrs?.ink} data-article-highlight={mark.attrs?.highlight}>{text}</span>;
      return <s>{text}</s>;
    }, node.text) ?? node.text;
    case "paragraph": return <p data-article-indent={node.attrs?.indent} style={node.attrs?.textAlign ? { textAlign: node.attrs.textAlign } : undefined}>
      {children?.length ? children : <br />}
    </p>;
    case "heading": {
      const Heading = node.attrs?.level === 3 ? "h3" : "h2";
      return <Heading data-article-indent={node.attrs?.indent} style={node.attrs?.textAlign ? { textAlign: node.attrs.textAlign } : undefined}>{children}</Heading>;
    }
    case "bulletList": return <ul>{children}</ul>;
    case "orderedList": return <ol>{children}</ol>;
    case "listItem": return <li>{children}</li>;
    case "blockquote": return <blockquote>{children}</blockquote>;
    case "table": return <div className="article-table-scroll"><table><tbody>{children}</tbody></table></div>;
    case "tableRow": return <tr>{children}</tr>;
    case "tableCell": return <td colSpan={node.attrs?.colspan} rowSpan={node.attrs?.rowspan}>{children}</td>;
    case "tableHeader": return <th scope="col" colSpan={node.attrs?.colspan} rowSpan={node.attrs?.rowspan}>{children}</th>;
    case "image": {
      const src = node.attrs?.src;
      if (!src) return null;
      const id = articleAttachmentId(src);
      return <Image src={id ? localImage?.(id) || (previewImages ? adminPath + src : src) : src} alt={node.attrs?.alt ?? ""}
        width={960} height={540} loading={previewImages ? "eager" : "lazy"} unoptimized />;
    }
    case "hardBreak": return <br />;
    default: return children;
  }
}

export function ArticleMedia({ format, mediaUrl, mediaFile }: { format: unknown; mediaUrl: unknown; mediaFile?: ArticleFileLink }) {
  const type = articleFormat(format);
  if (type !== "rich" && mediaFile) return <div className="article-media">
    {type === "video" ? <video className="article-video" controls preload="metadata" playsInline src={mediaFile.href} aria-label={mediaFile.name} />
      : <a className="article-media-link" href={mediaFile.href} download={mediaFile.name}><FileText size={18} aria-hidden="true" /> {mediaFile.name}</a>}
  </div>;
  const href = articleImageUrl(mediaUrl);
  if (type === "rich" || !href) return null;
  const Icon = type === "video" ? Video : FileText;
  const url = new URL(href);
  const youtubeId = url.hostname === "youtu.be" ? url.pathname.split("/")[1] :
    ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) ?
      url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] : undefined;
  return <div className="article-media">
    {type === "video" && youtubeId && /^[a-zA-Z0-9_-]{11}$/.test(youtubeId) &&
      <iframe loading="lazy" src={`https://www.youtube-nocookie.com/embed/${youtubeId}`} title="Video bài viết"
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
    <a className="article-media-link" href={href} target="_blank" rel="noopener noreferrer">
      <Icon size={18} aria-hidden="true" /> {type === "video" ? "Mở video" : "Mở tài liệu"} <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  </div>;
}

export default function ArticleBody({ body, draft = false, previewImages = false, localImage, format, mediaUrl, mediaFile }: {
  body: string; draft?: boolean; previewImages?: boolean; localImage?: (id: string) => string | undefined;
  format?: unknown; mediaUrl?: unknown;
  mediaFile?: ArticleFileLink;
}) {
  return <div className="article-body">
    <ArticleMedia format={format} mediaUrl={mediaUrl} mediaFile={mediaFile} />
    {articleNode(draft ? readArticleDraft(body) : readArticleDocument(body), previewImages, localImage)}
  </div>;
}

import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import { articleAttachmentId, readArticleDocument, readArticleDraft, type ArticleNode } from "@/lib/article-document";
import { adminPath } from "@/lib/admin-path";
import "./article.css";

function articleNode(node: ArticleNode, previewImages: boolean, localImage?: (id: string) => string | undefined): ReactNode {
  const children = node.content?.map((child, index) => <Fragment key={index}>{articleNode(child, previewImages, localImage)}</Fragment>);
  switch (node.type) {
    case "text": return node.marks?.reduce<ReactNode>((text, mark) => {
      if (mark.type === "bold") return <strong>{text}</strong>;
      if (mark.type === "italic") return <em>{text}</em>;
      if (mark.type === "underline") return <u>{text}</u>;
      return <s>{text}</s>;
    }, node.text) ?? node.text;
    case "paragraph": return <p>{children?.length ? children : <br />}</p>;
    case "heading": return node.attrs?.level === 3 ? <h3>{children}</h3> : <h2>{children}</h2>;
    case "bulletList": return <ul>{children}</ul>;
    case "orderedList": return <ol>{children}</ol>;
    case "listItem": return <li>{children}</li>;
    case "blockquote": return <blockquote>{children}</blockquote>;
    case "image": {
      const src = node.attrs?.src;
      if (!src) return null;
      const id = articleAttachmentId(src);
      return <Image src={id ? localImage?.(id) || (previewImages ? adminPath + src : src) : src} alt={node.attrs?.alt ?? ""}
        width={960} height={540} unoptimized />;
    }
    case "hardBreak": return <br />;
    default: return children;
  }
}

export default function ArticleBody({ body, draft = false, previewImages = false, localImage }: {
  body: string; draft?: boolean; previewImages?: boolean; localImage?: (id: string) => string | undefined;
}) {
  return <div className="article-body">{articleNode(draft ? readArticleDraft(body) : readArticleDocument(body), previewImages, localImage)}</div>;
}

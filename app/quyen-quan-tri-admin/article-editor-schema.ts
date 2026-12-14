import { Extension, Mark } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TiptapImage from "@tiptap/extension-image";
import { adminPath } from "@/lib/admin-path";
import { articleAttachmentId, articleImageUrl, isArticleIndent, isArticlePaint, isArticleTextAlignment } from "@/lib/article-document";
import { articleTableExtensions } from "./article-table-editor";

const EditorImage = TiptapImage.extend({
  addAttributes() {
    return { ...this.parent?.(), previewSrc: { default: null, rendered: false } };
  },
  renderHTML({ node, HTMLAttributes }) {
    const src = HTMLAttributes.src;
    return ["img", { ...HTMLAttributes, src: node.attrs.previewSrc || (articleAttachmentId(src) ? adminPath + src : src) }];
  },
});

const alignableBlocks = ["paragraph", "heading"];
const colors = {
  blue: ["#164492", "#d9eaff"], green: ["#135b39", "#d6f5dd"],
  red: ["#922331", "#ffe3e7"], amber: ["#734408", "#ffefb4"],
} as const;

function getPaint(style: string) {
  const rgb = style.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  const hex = rgb ? "#" + rgb.slice(1).map(value => Number(value).toString(16).padStart(2, "0")).join("") : style.toLowerCase();
  return Object.entries(colors).find(([, variants]) => variants.some(value => value === hex))?.[0] ?? null;
}
const ArticleBlockFormatting = Extension.create({
  name: "articleBlockFormatting",
  addGlobalAttributes() {
    return [{
      types: alignableBlocks,
      attributes: {
        textAlign: {
          default: "left",
          parseHTML: element => isArticleTextAlignment(element.style.textAlign) ? element.style.textAlign : "left",
          renderHTML: ({ textAlign }) => isArticleTextAlignment(textAlign) && textAlign !== "left" ? { style: `text-align: ${textAlign}` } : {},
        },
        indent: {
          default: 0,
          parseHTML: element => Number(element.getAttribute("data-article-indent")) || Math.min(4, Math.round((Number.parseFloat(element.style.paddingLeft) || 0) / 24)),
          renderHTML: ({ indent }) => isArticleIndent(indent) ? { style: `padding-left: ${24 * indent}px` } : {},
        },
      },
    }];
  },
});
const ArticlePaint = Mark.create({
  name: "articlePaint",
  addAttributes() {
    return {
      ink: { default: null, parseHTML: element => getPaint(element.style.color) ?? element.getAttribute("data-article-ink") },
      highlight: { default: null, parseHTML: element => getPaint(element.style.backgroundColor) ?? element.getAttribute("data-article-highlight") },
    };
  },
  parseHTML() {
    return [{ tag: "span[style]", consuming: false }, { tag: "span[data-article-ink]" }, { tag: "span[data-article-highlight]" }];
  },
  renderHTML({ mark }) {
    const { ink, highlight } = mark.attrs;
    return ["span", {
      style: (isArticlePaint(ink) ? `color: ${colors[ink][0]};` : "") +
        (isArticlePaint(highlight) ? `background-color: ${colors[highlight][1]};` : ""),
    }, 0];
  },
});
export const articleSchema = [StarterKit.configure({ code: false, codeBlock: false, dropcursor: false,
  horizontalRule: false, link: { autolink: false, openOnClick: false, linkOnPaste: false,
    isAllowedUri: url => Boolean(articleImageUrl(url)) }, heading: { levels: [2, 3] } }),
  EditorImage, ArticleBlockFormatting, ArticlePaint, ...articleTableExtensions];

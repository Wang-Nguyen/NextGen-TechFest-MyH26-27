import { Node } from "@tiptap/react";

const ArticleTable = Node.create({
  name: "table",
  group: "block",
  content: "tableRow+",
  isolating: true,
  parseHTML: () => [{ tag: "table" }],
  renderHTML: () => ["table", ["tbody", 0]],
});

const ArticleTableRow = Node.create({
  name: "tableRow",
  content: "(tableCell | tableHeader)+",
  parseHTML: () => [{ tag: "tr" }],
  renderHTML: () => ["tr", 0],
});

function articleCell(name: "tableCell" | "tableHeader", tag: "td" | "th") {
  return Node.create({
    name,
    content: "paragraph+",
    isolating: true,
    addAttributes: () => ({
      colspan: { default: 1, parseHTML: element => Number(element.getAttribute("colspan")) || 1 },
      rowspan: { default: 1, parseHTML: element => Number(element.getAttribute("rowspan")) || 1 },
    }),
    parseHTML: () => [{ tag }],
    renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
  });
}

export const articleTableExtensions = [ArticleTable, ArticleTableRow, articleCell("tableCell", "td"), articleCell("tableHeader", "th")];

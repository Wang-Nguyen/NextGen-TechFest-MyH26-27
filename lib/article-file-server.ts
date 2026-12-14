import { unzipSync } from "fflate";
import { articleFileOptions, validArticleFile, type ArticleFileKind } from "./article-file";

const compoundSignature = Buffer.from("d0cf11e0a1b11ae1", "hex");
const webmSignature = Buffer.from("1a45dfa3", "hex");

export async function readArticleFile(file: File, kind: ArticleFileKind) {
  if (!validArticleFile(file, kind)) return;
  const name = file.name.split(/[\\/]/).pop()?.replace(/[\x00-\x1F\x7F]/g, "").slice(-160);
  if (!name) return;
  const bytes = Buffer.from(await file.arrayBuffer());
  const suffix = name.split(".").pop()?.toLowerCase();
  let mime: string | undefined;
  switch (suffix) {
    case "pdf":
      if (bytes.toString("ascii", 0, 5) === "%PDF-") mime = "application/pdf";
      break;
    case "doc":
    case "xls":
      if (bytes.subarray(0, 8).equals(compoundSignature)) mime = suffix === "doc" ? "application/msword" : "application/vnd.ms-excel";
      break;
    case "docx":
    case "xlsx": {
      const marker = suffix === "docx" ? "word/document.xml" : "xl/workbook.xml";
      let officeDocument = false;
      try {
        unzipSync(bytes, { filter: entry => { if (entry.name === marker && entry.originalSize > 0) officeDocument = true; return false; } });
      } catch { return; }
      if (officeDocument) mime = suffix === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" :
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      break;
    }
    case "mp4":
      if (bytes.length >= 16 && bytes.toString("ascii", 4, 8) === "ftyp") mime = "video/mp4";
      break;
    case "webm":
      if (bytes.subarray(0, 4).equals(webmSignature) && bytes.subarray(0, 4096).includes(Buffer.from("webm"))) mime = "video/webm";
      break;
  }
  if (mime) return { name, mime, bytes, kind };
}

export function articleFileError(kind: ArticleFileKind) {
  const { formats, limit } = articleFileOptions[kind];
  return `Chọn tệp ${formats} hợp lệ, tối đa ${limit}.`;
}

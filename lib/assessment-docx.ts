import { unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { assessmentChoices } from "./admin-import-columns";
import type { AssessmentMcq } from "./assessment-mcq";

function documentText(bytes: Uint8Array) {
  const path = "word/document.xml";
  let text = "";
  try {
    let found = false;
    const xml = unzipSync(bytes, { filter(entry) {
      if (found || entry.name !== path || !entry.originalSize || entry.originalSize > 4 * 1024 * 1024) return false;
      found = true;
      return true;
    } })[path];
    if (!xml) return;

    // Word may split one line into several formatted text runs.
    const parser = new SaxesParser({ xmlns: true });
    let inText = false;
    parser.on("opentag", tag => {
      if (tag.local === "t") inText = true;
      if (tag.local === "br" || tag.local === "cr") text += "\n";
      if (tag.local === "tab") text += " ";
    });
    parser.on("text", value => { if (inText) text += value; });
    parser.on("closetag", tag => {
      if (tag.local === "t") inText = false;
      if (tag.local === "p") text += "\n";
    });
    parser.write(new TextDecoder("utf-8", { fatal: true }).decode(xml)).close();
    return text;
  } catch { return; }
}

const questionStart = /^Câu\s+(?:hỏi(?:\s+\d+)?|\d+)\s*[:.)]\s*/iu;

export function readAssessmentDocx(bytes: Uint8Array) {
  const text = documentText(bytes);
  if (!text?.trim()) return { error: "Không đọc được nội dung DOCX. Hãy lưu lại tệp Word có văn bản rồi thử lại." };
  const lines = text.normalize("NFC").replace(/[\u200B\uFEFF]/g, "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  // Allow one title before the first question, without skipping malformed question blocks.
  if (lines.length > 1 && !questionStart.test(lines[0]) && questionStart.test(lines[1])) lines.shift();
  if (!lines.length) return { error: "Tệp DOCX chưa có câu hỏi." };
  const questions: (AssessmentMcq & { answer?: string })[] = [];
  for (let i = 0; i < lines.length; i += 5) {
    const number = questions.length + 1;
    if (number > 20) return { error: "Tệp DOCX có hơn 20 câu. Hãy chia thành các đề từ 1 đến 20 câu." };
    if (!questionStart.test(lines[i])) {
      return { error: `DOCX – Câu ${number}: bắt đầu bằng “Câu hỏi:” hoặc “Câu ${number}:”.` };
    }
    const prompt = lines[i].replace(questionStart, "");
    if (!prompt || prompt.length > 500) return { error: `DOCX – Câu ${number}: nội dung cần từ 1 đến 500 ký tự.` };
    const options: string[] = [];
    for (const letter of assessmentChoices) {
      const line = lines[i + options.length + 1] ?? "";
      const match = /^([A-D])\s*[.)]\s*(.+)$/iu.exec(line);
      if (match?.[1].toUpperCase() !== letter) {
        return { error: `DOCX – Câu ${number}: thiếu hoặc sai lựa chọn ${letter}. Viết “${letter}. Nội dung” trên một dòng riêng.` };
      }
      if (match[2].length > 500) return { error: `DOCX – Câu ${number}: lựa chọn ${letter} vượt quá 500 ký tự.` };
      options.push(match[2]);
    }
    questions.push({ prompt, options });
  }
  return { questions };
}

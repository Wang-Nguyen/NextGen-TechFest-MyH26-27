import { unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { assessmentChoices, assessmentLetters } from "./admin-import-columns";
import type { AssessmentMcq } from "./assessment-mcq";

export function documentText(bytes: Uint8Array) {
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
  if (!text?.trim()) return { questions: undefined, error: "Không đọc được nội dung DOCX. Hãy lưu lại tệp Word có văn bản rồi thử lại." };
  return parseAssessmentText(text);
}

export function parseAssessmentText(text: string, limit = 20) {
  const lines = text.normalize("NFC").replace(/[\u200B\uFEFF]/g, "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  // Allow one title before the first question, without skipping malformed question blocks.
  if (lines.length > 1 && !questionStart.test(lines[0]) && questionStart.test(lines[1])) lines.shift();
  if (!lines.length) return { error: "Tệp DOCX chưa có câu hỏi." };
  const questions: (AssessmentMcq & { answer?: string })[] = [];
  for (let i = 0; i < lines.length;) {
    const number = questions.length + 1;
    if (number > limit) return { error: `Đề có hơn ${limit} câu. Hãy chia thành các đề từ 1 đến ${limit} câu.` };
    if (!questionStart.test(lines[i])) {
      return { error: `DOCX – Câu ${number}: bắt đầu bằng “Câu hỏi:” hoặc “Câu ${number}:”.` };
    }
    const prompt = lines[i].replace(questionStart, "");
    if (!prompt || prompt.length > 500) return { error: `DOCX – Câu ${number}: nội dung cần từ 1 đến 500 ký tự.` };
    const options: string[] = [];
    for (const letter of assessmentLetters) {
      const line = lines[i + options.length + 1] ?? "";
      const match = /^([A-J])\s*[.)]\s*(.+)$/iu.exec(line);
      if (!match && options.length >= assessmentChoices.length) break;
      if (match?.[1].toUpperCase() !== letter) {
        return { error: `DOCX – Câu ${number}: thiếu hoặc sai lựa chọn ${letter}. Viết “${letter}. Nội dung” trên một dòng riêng.` };
      }
      if (match[2].length > 500) return { error: `DOCX – Câu ${number}: lựa chọn ${letter} vượt quá 500 ký tự.` };
      options.push(match[2]);
    }
    i += 1 + options.length;
    const key = /^Đáp án(?: đúng)?\s*:\s*([A-J])\s*\.?$/iu.exec(lines[i] ?? "");
    if (key && !assessmentLetters.slice(0, options.length).some(letter => letter === key[1].toUpperCase()))
      return { error: `Câu ${number}: đáp án đúng không có trong danh sách.` };
    if (key) i++;
    questions.push({ prompt, options, ...(key && { answer: key[1].toUpperCase() }) });
  }
  if (questions.some(item => item.answer) && questions.some(item => !item.answer))
    return { error: `Câu ${questions.findIndex(item => !item.answer) + 1} thiếu dòng đáp án đúng.` };
  return { questions };
}

export async function assessmentPdfText(bytes: Uint8Array) {
  try {
    const { getDocumentProxy, extractText } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    if (pdf.numPages > 80) return "";
    const { text } = await extractText(pdf);
    return text.join("\n").slice(0, 400_000);
  } catch { return ""; }
}

import { unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { assessmentChoices } from "./admin-import-columns";
import type { AssessmentMcq } from "./assessment-mcq";

export function readAssessmentDocx(bytes: Uint8Array) {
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
  } catch { return; }

  const lines = text.normalize("NFC").split("\n").map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 100 || lines.length % 5) return;
  const questions: (AssessmentMcq & { answer?: string })[] = [];
  for (let i = 0; i < lines.length; i += 5) {
    const prompt = /^Câu hỏi\s*:\s*(.+)$/iu.exec(lines[i])?.[1];
    const options = assessmentChoices.map((letter, index) => {
      const line = lines[i + index + 1];
      return line.startsWith(letter + ".") ? line.slice(2).trim() : "";
    });
    if (!prompt || prompt.length > 500 || options.some(value => !value || value.length > 500)) return;
    questions.push({ prompt, options });
  }
  return questions;
}

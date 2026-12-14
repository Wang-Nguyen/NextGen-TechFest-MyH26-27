import { inflateRawSync } from "node:zlib";
import { readSheet, type SheetData } from "read-excel-file/node";
import { AssessmentError, validateQuestion } from "./assessment-validation";
import type { AssessmentTrack, Question } from "./assessment-model";

export const questionColumns = ["id", "type", "group", "prompt", "weight", "scoring", "options", "answer", "difficulty", "context", "explanation", "image", "multiple"] as const;

const jsonColumns = new Set(["options", "answer", "image"]);

function checkWorkbook(bytes: Buffer) {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const reject = () => { throw new AssessmentError("Tệp Excel không hợp lệ hoặc vượt giới hạn giải nén."); };
  if (end < 0 || end + 22 > bytes.length) return reject();
  const count = bytes.readUInt16LE(end + 10);
  let position = bytes.readUInt32LE(end + 16);
  const directoryStart = position;
  let size = 0;
  if (!count || count > 100) return reject();
  for (let index = 0; index < count; index++) {
    if (position + 46 > end || bytes.readUInt32LE(position) !== 0x02014b50) return reject();
    const method = bytes.readUInt16LE(position + 10);
    const compressed = bytes.readUInt32LE(position + 20);
    const expanded = bytes.readUInt32LE(position + 24);
    const local = bytes.readUInt32LE(position + 42);
    size += expanded;
    if (size > 8 * 1024 * 1024) return reject();
    if (local + 30 > directoryStart || bytes.readUInt32LE(local) !== 0x04034b50 ||
        bytes.readUInt16LE(local + 8) !== method || (bytes.readUInt16LE(local + 6) & 1)) return reject();
    const data = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    if (data + compressed > directoryStart) return reject();
    if (method === 0) {
      if (compressed !== expanded) return reject();
    } else if (method === 8) {
      let actual: number;
      try {
        actual = inflateRawSync(bytes.subarray(data, data + compressed), { maxOutputLength: Math.max(1, expanded) }).byteLength;
      } catch { return reject(); }
      if (actual !== expanded) return reject();
    } else return reject();
    position += 46 + bytes.readUInt16LE(position + 28) + bytes.readUInt16LE(position + 30) + bytes.readUInt16LE(position + 32);
  }
  if (position > end) return reject();
}

export async function readAssessmentWorkbook(file: File, track: AssessmentTrack) {
  if (!/\.xlsx$/i.test(file.name) || file.size > 1024 * 1024 || !file.size) throw new AssessmentError("Chọn tệp XLSX tối đa 1 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  checkWorkbook(bytes);
  let sheet: SheetData;
  try { sheet = await readSheet(bytes, 1); } catch { throw new AssessmentError("Không đọc được dữ liệu trong tệp XLSX."); }
  const [header, ...rows] = sheet;
  if (!header || questionColumns.some((column, index) => header[index] !== column) || rows.length < 1 || rows.length > 150) {
    throw new AssessmentError("Dùng tệp mẫu với tối đa 150 dòng câu hỏi.");
  }
  const errors: string[] = [];
  const questions: Question[] = [];
  rows.forEach((row, index) => {
    try {
      const input = Object.fromEntries(questionColumns.flatMap((column, columnIndex) => {
        const cell = row[columnIndex];
        if (cell === null || cell === undefined || cell === "") return [];
        return [[column, jsonColumns.has(column) ? JSON.parse(String(cell)) : column === "multiple" ? String(cell).toLowerCase() === "true" : cell]];
      }));
      questions.push(validateQuestion(input, track, index + 1));
    } catch (error) {
      errors.push(`Dòng ${index + 2} · ${error instanceof AssessmentError ? error.message : "Cấu trúc lựa chọn, đáp án hoặc ảnh không hợp lệ."}`);
    }
  });
  if (errors.length) throw new AssessmentError(errors.join("\n"));
  return questions;
}

import { inflateRawSync } from "node:zlib";
import { readSheet } from "read-excel-file/node";
import { adminWorkbookMaxBytes } from "./admin-import-columns";

function validateWorkbook(bytes: Buffer) {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const invalid = () => new Error("Tệp XLSX không hợp lệ hoặc vượt giới hạn giải nén.");
  if (end < 0 || end + 22 > bytes.length) throw invalid();
  const count = bytes.readUInt16LE(end + 10);
  let position = bytes.readUInt32LE(end + 16);
  const directory = position;
  let total = 0;
  if (!count || count > 100) throw invalid();
  for (let index = 0; index < count; index++) {
    if (position + 46 > end || bytes.readUInt32LE(position) !== 0x02014b50) throw invalid();
    const method = bytes.readUInt16LE(position + 10);
    const compressed = bytes.readUInt32LE(position + 20);
    const expanded = bytes.readUInt32LE(position + 24);
    const local = bytes.readUInt32LE(position + 42);
    total += expanded;
    if (total > 8 * 1024 * 1024 || local + 30 > directory || bytes.readUInt32LE(local) !== 0x04034b50 ||
      bytes.readUInt16LE(local + 8) !== method || (bytes.readUInt16LE(local + 6) & 1)) throw invalid();
    const data = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    if (data + compressed > directory) throw invalid();
    if (method === 0) {
      if (compressed !== expanded) throw invalid();
    } else if (method === 8) {
      try {
        if (inflateRawSync(bytes.subarray(data, data + compressed), { maxOutputLength: Math.max(1, expanded) }).length !== expanded) throw invalid();
      } catch { throw invalid(); }
    } else throw invalid();
    position += 46 + bytes.readUInt16LE(position + 28) + bytes.readUInt16LE(position + 30) + bytes.readUInt16LE(position + 32);
  }
  if (position !== end) throw invalid();
}

export async function readAdminWorkbook(file: File, columns: readonly string[], maxRows: number) {
  if (!/\.xlsx$/i.test(file.name) || !file.size || file.size > adminWorkbookMaxBytes) {
    throw new Error("Chọn tệp XLSX tối đa 1 MB.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  validateWorkbook(bytes);
  const [header, ...sheet] = await readSheet(bytes, 1).catch(() => { throw new Error("Không đọc được tệp XLSX."); });
  if (!header || header.slice(columns.length).some(cell => cell != null) ||
    columns.some((name, i) => name !== String(header[i] ?? "").trim())) {
    throw new Error("Các cột chưa đúng cấu trúc. Hãy tải và điền file mẫu.");
  }
  const rows = sheet.map((cells, index) => ({ cells, line: index + 2 })).filter(row => row.cells.some(cell => cell != null));
  if (!rows.length || rows.length > maxRows) throw new Error(`Điền từ 1 đến ${maxRows} dòng dữ liệu.`);
  return rows;
}

import { hasAdminAccess, canExportSupport, reportFor, rosterFor, type Viewer } from "./admin-operations";

export const reportTitles = {
  "cap-suat": "Cấp suất tham gia",
  "check-in": "Check-in",
  "danh-gia": "Tiến độ hai bài đánh giá",
  "bai-so": "Bài đánh giá năng lực số",
  "bai-nghe": "Bài đánh giá năng lực nghề nghiệp",
  "ho-so": "Hồ sơ năng lực",
  "ho-tro": "Danh sách cần hỗ trợ",
} as const;

export type ReportKind = keyof typeof reportTitles;
export type ReportDates = { from: string; to: string };
type Aggregate = ReturnType<typeof reportFor>[number];
type Cell = string | number | null;
const identity = ["Điểm", "Ngày", "Trường hoặc đơn vị"];
const ratio = (n: Cell, total: Cell) => total ? `${(Number(n) * 100 / Number(total)).toFixed(1)}%` : "";

export function parseReportDates(from = "", to = ""): ReportDates | undefined {
  const valid = (value: string) => {
    if (!value) return true;
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value + "T");
  };
  if (valid(from) && valid(to) && (!from || !to || from <= to)) return { from, to };
}

export function reportDateParams({ from, to }: ReportDates) {
  const params = new URLSearchParams();
  if (from) params.set("tu", from);
  if (to) params.set("den", to);
  return params;
}

function inReportDates(day: Cell, { from, to }: ReportDates) {
  if (!from && !to) return true;
  return typeof day === "string" && (!from || day >= from) && (!to || day <= to);
}

export function reportData(viewer: Viewer, dates: ReportDates) {
  return reportFor(viewer).filter(row => inReportDates(row.day, dates));
}

const summaryColumns: Record<Exclude<ReportKind, "ho-tro">, { headings: string[]; cells: (row: Aggregate) => Cell[] }> = {
  "cap-suat": { headings: ["Đã cấp suất"], cells: r => [r.registered] },
  "check-in": { headings: ["Đã cấp suất", "Đã check-in", "Chưa check-in", "Tỷ lệ check-in"],
    cells: r => [r.registered, r.checked, Number(r.registered) - Number(r.checked), ratio(r.checked, r.registered)] },
  "danh-gia": { headings: ["Đã check-in", "Đủ hai bài", "Thiếu bài", "Tỷ lệ đủ hai bài"],
    cells: r => [r.checked, r.complete, Number(r.checked) - Number(r.complete), ratio(r.complete, r.checked)] },
  "bai-so": { headings: ["Đã check-in", "Đã hoàn tất", "Chưa hoàn tất", "Bài giấy đã nhập"],
    cells: r => [r.checked, r.digital, Number(r.checked) - Number(r.digital), r.digital_paper] },
  "bai-nghe": { headings: ["Đã check-in", "Đã hoàn tất", "Chưa hoàn tất", "Bài giấy đã nhập"],
    cells: r => [r.checked, r.career, Number(r.checked) - Number(r.career), r.career_paper] },
  "ho-so": { headings: ["Đủ hai bài", "Bản nháp", "Đã phát hành"], cells: r => [r.complete, r.profile_drafts, r.released] },
};

export function reportTable(viewer: Viewer, kind: ReportKind, dates: ReportDates = { from: "", to: "" }, data?: Aggregate[]) {
  if (!hasAdminAccess(viewer)) return;
  if (kind === "ho-tro") {
    if (!canExportSupport(viewer)) return;
    const progress = (value: Cell) => value === "done" ? "Đã hoàn tất" : value === "paper" ? "Chờ nhập phiếu giấy" : "Chưa hoàn tất";
    return { headings: ["Mã tham gia", "Điểm", "Ngày", "Trường hoặc đơn vị", "Bài số", "Bài nghề"],
      records: rosterFor(viewer,true).filter(r => inReportDates(r.day, dates))
        .map(r => [r.code,r.site,r.day,r.school,progress(r.digital),progress(r.career)]) };
  }
  const { headings, cells } = summaryColumns[kind];
  return { headings: [...identity,...headings], records: (data ?? reportData(viewer, dates)).map(r => [r.site,r.day,r.school,...cells(r)]) };
}

import writeXlsxFile, { type SheetData } from "write-excel-file/node";
import { audit } from "@/lib/admin-operations";
import { assessmentDemos } from "@/lib/assessment-demo";
import { assessmentAttempts, assessmentVersion, bankQuestions } from "@/lib/assessment-store";
import { digitalGroups, groupName, interestGroups, skillGroups, type DraftState } from "@/lib/assessment-model";
import type { AssessmentResult } from "@/lib/assessment-score";
import { questionColumns } from "@/lib/assessment-workbook";
import { assessmentAdmin, validAdminId } from "../access";

const limit = 5_000;
const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
const timestamp = (value: unknown) => value == null ? "" : date.format(Number(value));
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const viewer = await assessmentAdmin();
  if (!viewer) return new Response("Không có quyền xuất dữ liệu.", { status: 403, headers });
  const query = new URL(request.url).searchParams;
  const id = query.get("id");
  let filename: string;
  let columns: readonly string[];
  let values: (string | number | boolean | null)[][];
  if (id) {
    const version = validAdminId(id) && assessmentVersion(id,viewer);
    if (!version) return new Response("Không tìm thấy bộ đề.", { status: 404, headers });
    const attempts = assessmentAttempts(id, (query.get("q") ?? "").slice(0, 160), query.get("trangthai") ?? "", limit);
    if (attempts.total > limit) return new Response("Vui lòng thu hẹp bộ lọc trước khi xuất hơn 5.000 lượt.", { status: 422, headers });
    const { track } = version.definition;
    const groups = version.definition.questions[0]?.group === "document" ? [] : Object.keys(track === "digital" ? digitalGroups : { ...interestGroups, ...skillGroups });
    columns = ["Họ tên", "Email", "Bắt đầu", "Hạn nộp", "Nộp bài", "Phát hành", "Trạng thái", "Số câu đã trả lời", "Điểm tổng", "Mức năng lực", "Mã Holland",
      ...groups.map(group => groupName(group, track))];
    values = attempts.rows.map(row => {
      const result = row.result ? JSON.parse(String(row.result)) as AssessmentResult : null;
      const draft = JSON.parse(String(row.draft)) as DraftState;
      return [row.name, String(row.email), timestamp(row.started_at), timestamp(row.deadline_at), timestamp(row.submitted_at), timestamp(row.released_at),
        row.released_at ? "Đã phát hành" : row.submitted_at ? "Chờ phát hành" : Number(row.deadline_at ?? Infinity) <= Date.now() ? "Hết giờ" : "Đang làm",
        Object.keys(draft.answers).length, result?.total ?? null, result?.track === "digital" ? result.level : null,
        result?.track === "career" ? result.holland : null, ...groups.map(group => result?.groups[group] ?? (result?.track === "career" ? result.skills[group] : null) ?? null)];
    });
    filename = `techfest-ket-qua-${id}`;
  } else {
    const track = query.get("loai") === "career" ? "career" : "digital";
    const sample = query.get("mau") === "1";
    const bank = sample ? undefined : bankQuestions(track, (query.get("q") ?? "").slice(0, 160), 1, query.get("kho") === "1", limit,
      (query.get("nhom") ?? "").slice(0, 32), (query.get("muc") ?? "").slice(0, 32),viewer);
    if (bank && bank.total > limit) return new Response("Vui lòng thu hẹp bộ lọc trước khi xuất hơn 5.000 câu.", { status: 422, headers });
    const questions = bank ? bank.items.map(item => item.question) : assessmentDemos.find(demo => demo.track === track)!.questions.slice(0, 1);
    columns = questionColumns;
    values = questions.map(question => questionColumns.map(column => {
      const value = question[column];
      return value === undefined ? null : typeof value === "object" ? JSON.stringify(value) : value;
    }));
    filename = `techfest-${sample ? "mau-cau-hoi" : "ngan-hang"}-${track}`;
  }
  const sheet: SheetData = [
    columns.map(value => ({ type: String, value, fontWeight: "bold", wrap: true })),
    ...values.map(row => row.map(value => {
      if (value === null) return null;
      if (typeof value === "number") return { type: Number, value };
      if (typeof value === "boolean") return { type: Boolean, value };
      return { type: String, value, wrap: true };
    })),
  ];
  const bytes = await writeXlsxFile(sheet, { sheet: "TechFest", stickyRowsCount: 1, columns: columns.map(() => ({ width: 25 })) }).toBuffer();
  audit(viewer, id ? "assessment.results.export" : "assessment.questions.export", id ?? filename);
  return new Response(new Uint8Array(bytes), { headers: {
    ...headers,
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
  } });
}

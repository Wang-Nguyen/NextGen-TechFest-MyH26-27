import { cookies } from "next/headers";
import { adminViewer, audit, can, reportFor } from "@/lib/admin-operations";
import { reportTable, reportTitles, type ReportKind } from "@/lib/admin-reports";
import { adminCookieName } from "@/lib/store";

function cell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^[\s\uFEFF]*[=+\-@]/u.test(text) || /^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer || !can(viewer,"reports")) return new Response("Không có quyền xuất báo cáo.", {status:403});
  const kind = new URL(request.url).searchParams.get("loai");
  if (kind && !Object.hasOwn(reportTitles,kind)) return new Response("Loại báo cáo không hợp lệ.",{status:400});
  const table = kind ? reportTable(viewer,kind as ReportKind) : {
    headings: ["Điểm","Ngày","Trường","Đã cấp suất","Đã check-in","Đủ hai bài","Tỷ lệ (%)","Còn thiếu bài","Hồ sơ đã trả","Bài giấy đã nhập"],
    records: reportFor(viewer).map(r=>[r.site,r.day,r.school,r.registered,r.checked,r.complete,
      r.checked ? (Number(r.complete)*100/Number(r.checked)).toFixed(1) : "",
      Number(r.checked)-Number(r.complete),r.released,r.paper]),
  };
  if (!table) return new Response("Không có quyền xuất danh sách hỗ trợ.",{status:403});
  audit(viewer,"reports.export",kind === "ho-tro" ? "support" : kind || "summary");
  return new Response("\uFEFF" + [table.headings,...table.records].map(row=>row.map(cell).join(",")).join("\r\n"), {headers:{
    "Content-Type":"text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="techfest-${kind || "doi-soat"}.csv"`,
    "Cache-Control":"private, no-store",
  }});
}

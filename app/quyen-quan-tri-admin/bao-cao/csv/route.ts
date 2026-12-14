import { cookies } from "next/headers";
import { strToU8, zipSync } from "fflate";
import { adminViewer, audit, can, canExportSupport } from "@/lib/admin-operations";
import { parseReportDates, reportData, reportTable, reportTitles, type ReportKind } from "@/lib/admin-reports";
import { adminCookieName } from "@/lib/store";

function cell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^[\s\uFEFF]*[=+\-@]/u.test(text) || /^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function csv(table: { headings: readonly unknown[]; records: readonly (readonly unknown[])[] }) {
  return "\uFEFF" + [table.headings,...table.records].map(row=>row.map(cell).join(",")).join("\r\n");
}

export async function GET(request: Request) {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer || !can(viewer,"reports")) return new Response("Không có quyền xuất báo cáo.", {status:403});
  const params = new URL(request.url).searchParams;
  const dates = parseReportDates(params.get("tu") ?? "", params.get("den") ?? "");
  if (!dates) return new Response("Khoảng ngày báo cáo không hợp lệ.",{status:400});
  const batch = params.get("nhom") === "1";
  const kinds = [...new Set(params.getAll("loai").filter(Boolean))];
  if (kinds.some(kind => !Object.hasOwn(reportTitles,kind)) || (batch ? !kinds.length : kinds.length > 1)) {
    return new Response("Loại báo cáo không hợp lệ.",{status:400});
  }
  if (kinds.includes("ho-tro") && !canExportSupport(viewer)) {
    return new Response("Không có quyền xuất danh sách hỗ trợ.",{status:403});
  }
  if (batch) {
    const data = kinds.some(kind => kind !== "ho-tro") ? reportData(viewer, dates) : undefined;
    const files = Object.fromEntries(kinds.map(kind => {
      const table = reportTable(viewer, kind as ReportKind, dates, data)!;
      audit(viewer, "reports.export", kind === "ho-tro" ? "support" : kind);
      return [`techfest-${kind}.csv`, strToU8(csv(table))];
    }));
    return new Response(Uint8Array.from(zipSync(files)), { headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="techfest-bao-cao.zip"',
      "Cache-Control": "private, no-store",
    } });
  }
  const kind = kinds[0] as ReportKind | undefined;
  const table = kind ? reportTable(viewer,kind,dates) : {
    headings: ["Điểm","Ngày","Trường","Đã cấp suất","Đã check-in","Đủ hai bài","Tỷ lệ (%)","Còn thiếu bài","Hồ sơ đã trả","Bài giấy đã nhập"],
    records: reportData(viewer, dates).map(r=>[r.site,r.day,r.school,r.registered,r.checked,r.complete,
      r.checked ? (Number(r.complete)*100/Number(r.checked)).toFixed(1) : "",
      Number(r.checked)-Number(r.complete),r.released,r.paper]),
  };
  if (!table) return new Response("Không có quyền xuất danh sách hỗ trợ.",{status:403});
  audit(viewer,"reports.export",kind === "ho-tro" ? "support" : kind || "summary");
  return new Response(csv(table), {headers:{
    "Content-Type":"text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="techfest-${kind || "doi-soat"}.csv"`,
    "Cache-Control":"private, no-store",
  }});
}

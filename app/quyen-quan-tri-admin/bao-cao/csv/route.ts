import { cookies } from "next/headers";
import { adminViewer, audit, can, canExportSupport, reportFor, rosterFor } from "@/lib/admin-operations";
import { adminCookieName } from "@/lib/store";

function cell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^[\s\uFEFF]*[=+\-@]/u.test(text) || /^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer || !can(viewer,"reports")) return new Response("Không có quyền xuất báo cáo.", {status:403});
  const support = new URL(request.url).searchParams.get("loai") === "ho-tro";
  if (support && !canExportSupport(viewer)) return new Response("Không có quyền xuất danh sách hỗ trợ.", {status:403});
  const progress = (value: unknown) => value === "done" ? "Đã hoàn tất" : value === "paper" ? "Chờ nhập phiếu giấy" : "Chưa hoàn tất";
  const table = support ? [["Mã tham gia","Điểm","Trường","Bài số","Bài nghề"],
    ...rosterFor(viewer,true).map(r=>[r.code,r.site,r.school,progress(r.digital),progress(r.career)])] :
    [["Điểm","Ngày","Trường","Đã cấp suất","Đã check-in","Đủ hai bài","Tỷ lệ (%)","Còn thiếu bài","Hồ sơ đã trả","Bài giấy đã nhập"],
      ...reportFor(viewer).map(r=>[r.site,r.day,r.school,r.registered,r.checked,r.complete,
        r.checked ? (Number(r.complete)*100/Number(r.checked)).toFixed(1) : "",
        Number(r.checked)-Number(r.complete),r.released,r.paper])];
  audit(viewer,"reports.export",support ? "support" : "summary");
  return new Response("\uFEFF" + table.map(row=>row.map(cell).join(",")).join("\r\n"), {headers:{
    "Content-Type":"text/csv; charset=utf-8",
    "Content-Disposition": support ? 'attachment; filename="techfest-ho-tro.csv"' : 'attachment; filename="techfest-doi-soat.csv"',
    "Cache-Control":"private, no-store",
  }});
}

import { cookies } from "next/headers";
import writeXlsxFile, { type SheetData } from "write-excel-file/node";
import { programId } from "@/lib/access-context";
import { adminViewer, audit, programPreview, programRegistrationResponses } from "@/lib/admin-operations";
import { programResponseTable } from "@/lib/program-response-table";
import { adminCookieName } from "@/lib/store";

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) return new Response("Không có quyền xuất phản hồi.", { status: 403 });

  const { kind, id } = await params;
  const registrationModule = kind === "ngay-hoi" ? "events" : kind === "cuoc-thi" ? "contests" : undefined;
  const program = registrationModule && programId(id) && programPreview(viewer, kind, id);
  if (!program || !registrationModule) return new Response("Không tìm thấy chương trình.", { status: 404 });

  const { columns, rows } = programResponseTable(programRegistrationResponses(viewer, registrationModule, id));
  const data: SheetData = [
    columns.map(value => ({ type: String, value, fontWeight: "bold", backgroundColor: "#E8EFF9", textColor: "#1F3458", wrap: true })),
    ...rows.map(row => row.map(cell => {
      if (cell == null) return null;
      if (typeof cell === "number") return { type: Date, value: new Date(cell + 7 * 60 * 60_000), format: "dd/mm/yyyy hh:mm:ss" };
      return { type: String, value: cell, wrap: true, alignVertical: "top" as const };
    })),
  ];
  const widths = [26, 32, 24];
  const workbook = await writeXlsxFile(data, {
    sheet: "Phản hồi đăng ký",
    columns: columns.map((label, index) => ({ width: widths[index] ?? Math.min(42, Math.max(24, label.length)) })),
    stickyRowsCount: 1,
    stickyColumnsCount: 1,
  }, { fontFamily: "Calibri", fontSize: 10 }).toBuffer();
  const filename = String(program.title ?? program.label ?? "").normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replaceAll("đ", "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64) || id;
  audit(viewer, "program-registrations.export", id);
  return new Response(new Uint8Array(workbook), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="techfest-phan-hoi-${filename}.xlsx"`,
    "Cache-Control": "private, no-store",
  } });
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cookies, headers } from "next/headers";
import writeXlsxFile, { type SheetData } from "write-excel-file/node";
import { adminViewer, can, globalOperator } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { assessmentImportColumns } from "@/lib/admin-import-columns";
import { adminCookieName } from "@/lib/store";

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "de-danh-gia" && kind !== "cap-suat") return new Response(null, { status: 404 });
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  const assessment = kind === "de-danh-gia";
  if (!viewer || !isAdminNetworkAllowed(await headers()) || !(assessment ? globalOperator(viewer) : can(viewer, "schools"))) {
    return new Response(null, { status: 403 });
  }
  const columns = assessmentImportColumns;
  const sample = ["Ví dụ: Việc nào giúp bảo mật tài khoản?", "Dùng chung mật khẩu", "Bật xác thực hai bước", "Chia sẻ mã OTP", "Lưu mật khẩu công khai", "B"];
  const data: SheetData = [
    columns.map(value => ({ type: String, value, fontWeight: "bold", backgroundColor: "#E8EFF9", wrap: true })),
    sample.map(value => ({ type: String, value, wrap: true })),
  ];
  const workbook = assessment ? await writeXlsxFile(data, {
    sheet: "Câu hỏi trắc nghiệm",
    stickyRowsCount: 1,
    columns: columns.map((_, index) => ({ width: index === 0 ? 46 : 26 })),
  }).toBuffer() : await readFile(join(process.cwd(), "lib/templates/Mau_cap_suat_techfest.xlsx"));
  return new Response(new Uint8Array(workbook), { headers: {
    "Cache-Control": "private, no-store",
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${assessment ? "techfest-mau-de-danh-gia.xlsx" : "Mau_cap_suat_techfest.xlsx"}"`,
  } });
}

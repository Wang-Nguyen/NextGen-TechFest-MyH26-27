import writeXlsxFile from "write-excel-file/node";
import { experienceViewer } from "../access";
import { headings, listPeople } from "@/lib/experience-list";
import { audit } from "@/lib/admin-operations";
export async function GET(req: Request) {
  const v = await experienceViewer();
  if (!v) return new Response(null, { status: 403 });
  const f = Object.fromEntries(new URL(req.url).searchParams);
  try {
    const { data } = listPeople(v, f, true);
    const bytes = await writeXlsxFile(
      [headings, ...data.map((r) => r.cells)].map((r) => r.map((value) => ({ type: String, value }))),
      {
        stickyRowsCount: 1,
        columns: headings.map(() => ({ width: 23 })),
      },
    ).toBuffer();
    audit(v, "experience.export", f.xp);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Disposition": 'attachment; filename="techfest.xlsx"',
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response(null, { status: 403 });
  }
}

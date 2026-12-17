import { currentParticipant } from "@/lib/participant-access";
import { evidence } from "@/lib/experience";
import { experienceViewer } from "@/app/quyen-quan-tri-admin/trai-nghiem/access";
import { globalOperator } from "@/lib/admin-operations";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const query = new URL(request.url).searchParams;
    const viewer = query.has("staff") ? await experienceViewer() : undefined;
    const email = viewer ? undefined : (await currentParticipant())?.email;
    if (!email && !viewer) return new Response(null, { status: 404 });
    const data = evidence(id, query.has("thumb"), email, viewer);
    const download = viewer && globalOperator(viewer) && query.has("download");
    return new Response(data, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": download ? 'attachment; filename="minh-chung.webp"' : "inline",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

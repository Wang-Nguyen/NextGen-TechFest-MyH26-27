import { onlineAssessmentMedia } from "@/lib/assessment-store";
import { assessmentAdmin, validAdminId } from "@/app/quyen-quan-tri-admin/danh-gia-truc-tuyen/access";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cache = { "Cache-Control": "private, no-store" };
  if (!validAdminId(id)) return new Response(null, { status: 404, headers: cache });
  const bytes = onlineAssessmentMedia(id, false) ?? (await assessmentAdmin() ? onlineAssessmentMedia(id, true) : undefined);
  if (!(bytes instanceof Uint8Array)) return new Response(null, { status: 404, headers: cache });
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", ...cache,
  } });
}

import { articleInlineImage } from "@/lib/admin-operations";
import { articleAttachmentId, articleAttachmentPath } from "@/lib/article-document";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const image = articleAttachmentId(articleAttachmentPath + id) && articleInlineImage(id);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });
}

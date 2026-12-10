import { cookies, headers } from "next/headers";
import { adminViewer, articleInlineImage } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { articleAttachmentId, articleAttachmentPath } from "@/lib/article-document";
import { adminCookieName } from "@/lib/store";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!articleAttachmentId(articleAttachmentPath + id) || !isAdminNetworkAllowed(await headers())) {
    return new Response(null, { status: 404 });
  }
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  const image = viewer && articleInlineImage(id, viewer);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });
}

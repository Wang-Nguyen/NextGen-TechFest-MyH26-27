import { cookies } from "next/headers";
import { adminViewer, previewProgramImage } from "@/lib/admin-operations";
import { adminCookieName } from "@/lib/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("loai");
  const program = searchParams.get("chuong-trinh");
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  const headers = { "Cache-Control": "private, no-store" };
  const image = viewer && kind && program && previewProgramImage(viewer, kind, program, id);
  if (!image) return new Response(null, { status: 404, headers });
  return new Response(Uint8Array.from(image.content), { headers: { ...headers, "Content-Type": image.mime } });
}

import { publishedProgramImage } from "@/lib/admin-operations";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const image = publishedProgramImage(id);
  if (!image) return new Response(null,{ status:404,headers:{ "Cache-Control":"no-store" } });
  return new Response(Uint8Array.from(image.content),{
    headers:{ "Content-Type":image.mime,"X-Content-Type-Options":"nosniff","Cache-Control":"no-store" },
  });
}

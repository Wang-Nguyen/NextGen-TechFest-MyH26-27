import { libraryFileBytes, libraryFileInfo } from "@/lib/admin-operations";
import { fileResponse } from "@/lib/article-file-response";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const file = /^[a-f0-9-]{36}$/.test(id) && libraryFileInfo(id);
  if (!file) return new Response(null, { status: 404 });
  const inline = !new URL(request.url).searchParams.has("download") && /^(image\/|video\/|application\/pdf$)/.test(file.mime);
  return fileResponse(request, file, inline, (start, length) => libraryFileBytes(id, start, length));
}

export const HEAD = GET;

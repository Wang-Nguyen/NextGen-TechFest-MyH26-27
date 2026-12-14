import { articleFileResponse } from "@/lib/article-file-response";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return articleFileResponse(request, (await params).id);
}

export const HEAD = GET;

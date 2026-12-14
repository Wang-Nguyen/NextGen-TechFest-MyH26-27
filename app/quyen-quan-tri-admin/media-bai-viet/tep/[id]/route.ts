import { cookies, headers } from "next/headers";
import { adminViewer } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { articleFileResponse } from "@/lib/article-file-response";
import { adminCookieName } from "@/lib/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdminNetworkAllowed(await headers())) return new Response(null, { status: 404 });
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  return viewer ? articleFileResponse(request, (await params).id, viewer) : new Response(null, { status: 404 });
}

export const HEAD = GET;

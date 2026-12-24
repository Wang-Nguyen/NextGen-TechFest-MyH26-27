import { cookies, headers } from "next/headers";
import { programId } from "@/lib/access-context";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminViewer, assessmentDocumentResponse, protectedResource, globalOperator } from "@/lib/admin-operations";
import { adminCookieName } from "@/lib/store";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = programId((await params).id);
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!id || !viewer || !globalOperator(viewer) || protectedResource(viewer,"banks",id) || !isAdminNetworkAllowed(await headers())) {
    return new Response(null, { status: 404 });
  }
  return assessmentDocumentResponse(id, true);
}

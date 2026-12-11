import { programId } from "@/lib/access-context";
import { assessmentDocumentResponse } from "@/lib/admin-operations";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = programId((await params).id);
  return id ? assessmentDocumentResponse(id) : new Response(null, { status: 404 });
}

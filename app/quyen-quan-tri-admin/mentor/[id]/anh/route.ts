import { protectedResource } from "@/lib/admin-operations";
import { ownMentor } from "@/lib/booking";
import { rows, globalOperator } from "@/lib/admin-operations";
import { operator } from "../../access";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer=await operator(true,true);
  const {id}=await params;
  if (!viewer || protectedResource(viewer,"mentors",id) || (!globalOperator(viewer) && ownMentor(viewer)?.id!==id)) return new Response(null, { status: 403 });
  const [mentor] = rows("SELECT photo FROM ops_mentors WHERE id=?", id);
  if (!mentor) return new Response(null, { status: 404 });
  return new Response(Buffer.from(String(mentor.photo), "base64"), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
  });
}

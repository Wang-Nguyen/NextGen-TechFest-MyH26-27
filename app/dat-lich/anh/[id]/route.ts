import { rows } from "@/lib/admin-operations";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
  const [mentor]=rows("SELECT photo FROM ops_mentors WHERE id=? AND visible=1",(await params).id);
  if(!mentor) return new Response(null,{status:404});
  return new Response(Buffer.from(String(mentor.photo),"base64"),{headers:{"Content-Type":"image/webp","Cache-Control":"no-store"}});
}

import { participantAvatar, profileSession } from "@/lib/participant-profile";

export async function GET() {
  const session = await profileSession();
  const avatar = session && participantAvatar(session.email);
  if (!avatar) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(avatar), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
  });
}

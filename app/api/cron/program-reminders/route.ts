import { sendProgramReminders } from "@/lib/program-reminders";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const result = await sendProgramReminders();
  return Response.json(result, { status: !result.configured || result.failed ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
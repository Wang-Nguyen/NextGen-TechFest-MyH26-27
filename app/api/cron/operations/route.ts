import { syncMentorDays } from "@/lib/booking";
import { generateEventReports } from "@/lib/event-reports";
import { sendBookingMail } from "@/lib/booking-mail";
import { rows } from "@/lib/admin-operations";
import { closeExpiredAttempts } from "@/lib/assessment-store";

export const dynamic="force-dynamic";

export async function GET(request:Request){
  const secret=process.env.CRON_SECRET?.trim();
  if(!secret || request.headers.get("authorization")!=="Bearer "+secret) return new Response(null,{status:401});
  rows("SELECT 1");
  const closed=closeExpiredAttempts();
  const slots=syncMentorDays();
  const reports=generateEventReports();
  const mail=await sendBookingMail();
  return Response.json({closed,slots,reports,mail},{status:mail.failed || !mail.configured ? 503 : 200,headers:{"Cache-Control":"no-store"}});
}

import { db } from "./store";
import { rows } from "./admin-operations";
import { slotTime } from "./booking";
import { getVerificationDelivery, deliverAccountMessage } from "./mail";

const subjects:Record<string,string>={
  book:"Đã đặt lịch tư vấn", move:"Đã đổi lịch tư vấn", cancel:"Đã hủy lịch tư vấn", remind:"Nhắc lịch tư vấn ngày mai"
};

export async function sendBookingMail(now=Date.now()){
  const delivery=getVerificationDelivery();
  if(!delivery) return {configured:false,sent:0,failed:0};
  const pending=rows(`SELECT q.id,q.kind,q.email,s.starts,s.ends,s.venue,m.name FROM ops_booking_mail q
    JOIN ops_mentor_slots s ON s.id=q.slot JOIN ops_mentors m ON m.id=s.mentor
    JOIN registrations a ON a.email=q.email WHERE q.sent IS NULL AND q.due<=? AND (q.claimed IS NULL OR q.claimed<?)
    AND a.verified_at IS NOT NULL AND a.delivery_mode=? AND a.locked_at IS NULL AND a.deleted_at IS NULL
    AND (q.kind='cancel' OR (s.participant=q.email AND s.starts>?)) ORDER BY q.due LIMIT 50`,now,now-900000,delivery.mode,now);
  let sent=0,failed=0;
  for(const row of pending){
    if(!db().prepare("UPDATE ops_booking_mail SET claimed=? WHERE id=? AND sent IS NULL AND (claimed IS NULL OR claimed<?)").run(now,row.id,now-900000).changes) continue;
    const subject="TechFest · "+subjects[String(row.kind)];
    const text=[subject,"Người tư vấn: "+row.name,"Thời gian: "+slotTime(row),"Địa điểm: "+row.venue].join("\n");
    try {
      await deliverAccountMessage(delivery,{from:delivery.from,to:String(row.email),subject,text});
      db().prepare("UPDATE ops_booking_mail SET sent=? WHERE id=?").run(Date.now(),row.id);
      sent++;
    } catch {
      failed++;
      db().prepare("UPDATE ops_booking_mail SET claimed=NULL WHERE id=? AND claimed=?").run(row.id,now);
    }
  }
  return {configured:true,sent,failed};
}

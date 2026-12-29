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
  const requests=rows(`SELECT q.id,q.kind,s.participant AS email,s.starts,s.ends,s.venue,s.activity,s.assigned AS name
    FROM ops_request_mail q JOIN ops_consultation_requests s ON s.id=q.request
    JOIN registrations a ON a.email=s.participant WHERE q.sent IS NULL AND q.due<=? AND (q.claimed IS NULL OR q.claimed<?)
    AND a.verified_at IS NOT NULL AND a.delivery_mode=? AND a.locked_at IS NULL AND a.deleted_at IS NULL
    AND (q.kind='cancel' OR (s.cancelled IS NULL AND s.starts>?)) ORDER BY q.due LIMIT 50`,now,now-900000,delivery.mode,now);
  let sent=0,failed=0;
  for(const row of [...pending,...requests]){
    const table=row.activity ? "ops_request_mail" : "ops_booking_mail";
    if(!db().prepare(`UPDATE ${table} SET claimed=? WHERE id=? AND sent IS NULL AND (claimed IS NULL OR claimed<?)`).run(now,row.id,now-900000).changes) continue;
    const subject="TechFest · "+subjects[String(row.kind)];
    const text=[subject,...(row.activity ? ["Hoạt động: "+row.activity] : []),"Người tư vấn: "+(row.name || "BTC sẽ sắp xếp tại ngày hội"),"Thời gian: "+slotTime(row),"Địa điểm: "+row.venue].join("\n");
    try {
      await deliverAccountMessage(delivery,{from:delivery.from,to:String(row.email),subject,text});
      db().prepare(`UPDATE ${table} SET sent=? WHERE id=?`).run(Date.now(),row.id);
      sent++;
    } catch {
      failed++;
      db().prepare(`UPDATE ${table} SET claimed=NULL WHERE id=? AND claimed=?`).run(row.id,now);
    }
  }
  return {configured:true,sent,failed};
}

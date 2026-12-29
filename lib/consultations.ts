import { randomUUID, createHash } from "node:crypto";
import { audit, hasAdminAccess, publishedSites, rows, type Viewer } from "./admin-operations";
import { bookingTransaction } from "./booking";
import { verificationMode } from "./mail";
import { editorialData, localProgramDateTime, programSchedule } from "./program-editorial";
import { db } from "./store";

export function consultationOptions(now=Date.now()) {
  const counts = new Map(rows(`SELECT site, starts, count(*) AS total FROM ops_consultation_requests
    WHERE cancelled IS NULL AND starts>? GROUP BY site,starts`,now).map(r=>[r.site+"|"+r.starts, Number(r.total)]));
  return publishedSites().flatMap(site=>{
    if (site.ended_at) return [];
    const event = String(site.label);
    const entries = programSchedule(editorialData(site.details).agenda).map(item=>{
      const day = item.day || String(site.day);
      const starts = localProgramDateTime(day+"T"+item.time);
      const venue = item.location || String(site.venue);
      const activity = item.title;
      const remaining = Number(site.capacity) - (counts.get(site.id+"|"+starts) ?? 0);
      const key = createHash("sha256").update(JSON.stringify([site.id,starts,venue,activity])).digest("hex");
      return {key,site:String(site.id),event,day,starts,time:item.time,venue,activity,remaining};
    }).filter(item=>item.starts>now && item.activity && item.venue && item.remaining>0);
    return [...new Map(entries.map(item=>[item.key,item])).values()];
  }).sort((a,b)=>a.starts-b.starts);
}

export type ConsultationOption = ReturnType<typeof consultationOptions>[number];

export function consultationList(email?:string) {
  return rows(`SELECT c.*,r.first_name,r.last_name,r.phone FROM ops_consultation_requests c
    JOIN registrations r ON r.email=c.participant WHERE c.cancelled IS NULL
    ${email ? "AND c.participant=? AND c.starts>?" : ""} ORDER BY c.starts,c.booked`,
    ...(email ? [email,Date.now()] : []));
}

export function requestConsultation(email:string,key:string,previous="",cancel=false) {
  return bookingTransaction(()=>{
    const now=Date.now(), conn=db();
    if(!rows("SELECT 1 FROM registrations WHERE email=? AND verified_at IS NOT NULL AND deleted_at IS NULL AND locked_at IS NULL AND delivery_mode=?",email,verificationMode()).length) return false;
    const old=previous && rows("SELECT * FROM ops_consultation_requests WHERE id=? AND participant=? AND starts>? AND cancelled IS NULL AND done=0",previous,email,now)[0];
    if((previous || cancel) && !old) return false;
    const option=cancel ? undefined : consultationOptions(now).find(item=>item.key===key);
    if(!cancel && !option) return false;
    if(option){
      if(rows("SELECT 1 FROM ops_consultation_requests WHERE participant=? AND cancelled IS NULL AND starts=? AND id<>?",email,option.starts,previous).length ||
        rows("SELECT 1 FROM ops_mentor_slots WHERE participant=? AND starts<=? AND ends>?",email,option.starts,option.starts).length) return false;
      if(old && old.starts===option.starts && old.site===option.site && old.activity===option.activity && old.venue===option.venue) return false;
    }
    const queue=(id:string,kind:string,due:number)=>conn.prepare(
      "INSERT INTO ops_request_mail(id,request,kind,due) VALUES(?,?,?,?)"
    ).run(randomUUID(),id,kind,due);
    if(old){
      conn.prepare("UPDATE ops_consultation_requests SET cancelled=? WHERE id=?").run(now,previous);
      conn.prepare("DELETE FROM ops_request_mail WHERE request=? AND sent IS NULL").run(previous);
      if(cancel) queue(previous,"cancel",now);
    }
    if(option){
      const id=randomUUID();
      conn.prepare(`INSERT INTO ops_consultation_requests(id,site,event_name,activity,venue,starts,ends,participant,booked)
        VALUES(?,?,?,?,?,?,?,?,?)`).run(id,option.site,option.event,option.activity,option.venue,option.starts,option.starts,email,now);
      queue(id,old?"move":"book",now);
      if(option.starts-now>86400000) queue(id,"remind",option.starts-86400000);
    }
    return true;
  });
}

export function assignConsultation(viewer:Viewer,id:string,revision:number,name:string,done:boolean) {
  if(!hasAdminAccess(viewer) || name.length>100 || (done&&!name.trim())) return false;
  return bookingTransaction(()=>{
    const updated=db().prepare(`UPDATE ops_consultation_requests SET assigned=?,done=?,revision=revision+1
      WHERE id=? AND revision=? AND cancelled IS NULL`).run(name.trim(),Number(done),id,revision);
    if(!updated.changes) return false;
    audit(viewer,done?"mentor.done":name.trim()?"mentor.assign":"mentor.unassign",id);
    return true;
  });
}

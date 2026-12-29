import { visibleResource, ownsResource, mentorOwnerSql } from "./admin-operations";
import { permitted } from "./access-policy";
import { randomUUID } from "node:crypto";
import { rows, audit, hasAdminAccess, publishedSites, type Viewer } from "./admin-operations";
import { editorialData, programSchedule, validProgramDay } from "./program-editorial";
import { db } from "./store";
import { verificationMode } from "./mail";

export function bookingTransaction<T>(fn:()=>T) {
  rows("SELECT 1");
  const connection=db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const result=fn();
    connection.exec("COMMIT");
    return result;
  } finally {
    if(connection.isTransaction) connection.exec("ROLLBACK");
  }
}
export function mentorList(viewer?:Viewer){
  if (!viewer) return rows("SELECT id,name,specialty,bio,visible FROM ops_mentors ORDER BY name,id");
  return rows(`SELECT m.id,m.name,m.specialty,m.bio,m.visible,
    CASE WHEN ? IN ('administrator','super') OR ?=${mentorOwnerSql} THEN 1 ELSE 0 END AS editable
    FROM ops_mentors m WHERE ${visibleResource(viewer,"mentors","m.id")} ORDER BY m.name,m.id`,
    viewer.role,viewer.id);
}
export function ownMentor(viewer: Viewer) {
  return rows(`SELECT m.id,m.name,m.specialty,m.bio,m.visible FROM ops_mentors m
    JOIN ops_mentor_owners o ON o.mentor=m.id WHERE o.account=?`, viewer.id)[0];
}
export function consultationDays() {
  const days = new Set<string>();
  for (const site of publishedSites()) {
    if (site.ended_at) continue;
    const info = editorialData(site.details);
    const first = String(site.day);
    const last = info.endDay || first;
    if (validProgramDay(first) && validProgramDay(last)) {
      for (let time = Date.parse(first); time <= Date.parse(last); time += 86400000) {
        days.add(new Date(time).toISOString().slice(0,10));
      }
    }
    for (const item of programSchedule(info.agenda)) {
      if (item.day) days.add(item.day);
    }
  }
  return [...days].filter(day => validProgramDay(day) && Date.parse(day+"T23:59:59+07:00") > Date.now()).sort();
}
export function recurringSlots(mentor:string){
  return rows("SELECT * FROM ops_mentor_patterns WHERE mentor=? ORDER BY begins",mentor);
}

export function syncMentorDays(){
  if(!rows("SELECT 1 FROM ops_mentor_patterns LIMIT 1").length) return 0;
  return bookingTransaction(()=>{
    const days=consultationDays();
    let created=0;
    const conn=db();
    for(const pattern of rows("SELECT * FROM ops_mentor_patterns")){
      const seen=new Set(rows("SELECT day FROM ops_mentor_pattern_days WHERE pattern=?",pattern.id).map(row=>row.day));
      for(const day of days){
        if(seen.has(day)) continue;
        const starts=Date.parse(day+"T"+pattern.begins+":00+07:00");
        const ends=Date.parse(day+"T"+pattern.finishes+":00+07:00");
        if(starts<=Date.now() || rows("SELECT 1 FROM ops_mentor_slots WHERE mentor=? AND starts<? AND ends>?",pattern.mentor,ends,starts).length) continue;
        conn.prepare("INSERT INTO ops_mentor_slots(id,mentor,starts,ends,venue) VALUES(?,?,?,?,?)")
          .run(randomUUID(),pattern.mentor,starts,ends,pattern.venue);
        conn.prepare("INSERT INTO ops_mentor_pattern_days VALUES(?,?)").run(pattern.id,day);
        created++;
      }
    }
    return created;
  });
}

export function mentorSlots(mentorId?:string,viewer?:Viewer){
  const now=Date.now();
  return rows(`SELECT s.*,CASE WHEN s.starts<=? THEN 1 ELSE 0 END AS started,(SELECT state FROM ops_consultations WHERE slot=s.id) AS consultation,m.name,r.first_name,r.last_name,r.phone,
    CASE WHEN s.participant IS NULL AND s.starts>? THEN 1 ELSE 0 END AS is_open FROM ops_mentor_slots s
    JOIN ops_mentors m ON m.id=s.mentor LEFT JOIN registrations r ON r.email=s.participant
    WHERE ${viewer ? visibleResource(viewer,"mentors","m.id") : "1=1"} ${mentorId === undefined ? "" : "AND s.mentor=?"} ORDER BY s.starts,m.name`, now,now, ...(mentorId === undefined ? [] : [mentorId]));
}
export function publicSlots(email:string){
  return rows(`SELECT s.id,s.mentor,s.starts,s.ends,s.venue,(SELECT state FROM ops_consultations WHERE slot=s.id) AS consultation,
    CASE WHEN s.participant=? THEN 1 ELSE 0 END AS mine,
    CASE WHEN s.starts>? THEN 1 ELSE 0 END AS can_cancel
    FROM ops_mentor_slots s JOIN ops_mentors m ON m.id=s.mentor
    WHERE s.ends>? AND ((s.participant IS NULL AND m.visible=1 AND s.starts>?) OR s.participant=?)
    ORDER BY s.starts`,email,Date.now(),Date.now(),Date.now(),email);
}
const clock=new Intl.DateTimeFormat("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function slotTime(slot:ReturnType<typeof rows>[number]){
  const start=Number(slot.starts);
  return new Date(start).toLocaleDateString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})+" · "+clock.format(start)+(Number(slot.ends)>start ? " – "+clock.format(Number(slot.ends)) : "");
}
export function reserve(id:string,email:string,cancel=false,previous=""){
  return bookingTransaction(()=>{
    const now=Date.now(), conn=db();
    const old=cancel?id:previous;
    if(old && !rows("SELECT 1 FROM ops_mentor_slots WHERE id=? AND participant=? AND starts>?",old,email,now).length) return false;
    const queue=(slot:string,kind:string,due:number)=>conn.prepare(
      "INSERT INTO ops_booking_mail(id,slot,email,kind,due) VALUES(?,?,?,?,?)"
    ).run(randomUUID(),slot,email,kind,due);
    if(!cancel){
      const [slot]=rows(`SELECT s.* FROM ops_mentor_slots s JOIN ops_mentors m ON s.mentor=m.id
        WHERE s.id=? AND s.starts>? AND s.participant IS NULL AND m.visible=1`,id,now);
      if(!slot || !rows("SELECT 1 FROM registrations WHERE email=? AND verified_at IS NOT NULL AND deleted_at IS NULL AND locked_at IS NULL AND delivery_mode=?",email,verificationMode()).length) return false;
      if(rows("SELECT 1 FROM ops_mentor_slots WHERE participant=? AND starts<? AND ends>? AND id<>?",email,slot.ends,slot.starts,old).length) return false;
      if(!conn.prepare("UPDATE ops_mentor_slots SET participant=?,booked=? WHERE id=? AND participant IS NULL").run(email,now,id).changes) return false;
      queue(id,old?"move":"book",now);
      const due=Number(slot.starts)-86400000;
      if(due>now) queue(id,"remind",due);
    }
    if(old){
      if(!conn.prepare("UPDATE ops_mentor_slots SET participant=NULL,booked=NULL WHERE id=? AND participant=? AND starts>?").run(old,email,now).changes) throw new Error("Lịch hẹn đã thay đổi.");
      conn.prepare("DELETE FROM ops_consultations WHERE slot=?").run(old);
      conn.prepare("DELETE FROM ops_booking_mail WHERE slot=? AND email=? AND sent IS NULL").run(old,email);
      if(cancel) queue(old,"cancel",now);
    }
    return true;
  });
}
export function manageMentor(viewer:Viewer, form:FormData,photo="",self=false){
  if(self ? !permitted(viewer,"mentor") : !hasAdminAccess(viewer)) return false;

  const input=(key:string)=>String(form.get(key)??"").trim();
  const action=input("action");
  if(self && !["edit","create","remove","confirm","done","stop-repeat"].includes(action)) return false;
  return bookingTransaction(()=>{
    const conn=db();
    const own=self ? ownMentor(viewer) : undefined;
    if(self && (action==="create" ? !!own : !own)) return false;
    const id=action==="create" ? randomUUID() : input("id");
    const parent = action==="stop-repeat" ? rows("SELECT mentor FROM ops_mentor_patterns WHERE id=?",id)[0]?.mentor
      : ["remove","confirm","done"].includes(action) ? rows("SELECT mentor FROM ops_mentor_slots WHERE id=?",id)[0]?.mentor : id;
    if (action!=="create" && (!parent || !ownsResource(viewer,"mentors",String(parent)))) return false;
    if(action==="stop-repeat"){
      const pattern=rows("SELECT mentor FROM ops_mentor_patterns WHERE id=?",id)[0];
      if(!pattern || (self && pattern.mentor!==own?.id)) return false;
      conn.prepare("DELETE FROM ops_mentor_patterns WHERE id=?").run(id);
      audit(viewer,"mentor.stop-repeat",id);
      return true;
    }
    if(action==="confirm" || action==="done"){
      const [slot]=rows("SELECT mentor,starts FROM ops_mentor_slots WHERE id=? AND participant IS NOT NULL",id);
      if(!slot || (self && own?.id!==slot.mentor) || (action==="done" && Number(slot.starts)>Date.now())) return false;
      const changed=conn.prepare(`INSERT INTO ops_consultations(slot,state,updated) VALUES(?,?,?)
        ON CONFLICT(slot) DO UPDATE SET state=excluded.state,updated=excluded.updated WHERE ops_consultations.state<>'done'`)
        .run(id,action==="done"?"done":"confirmed",Date.now()).changes;
      if(changed) audit(viewer,"mentor."+action,id);
      return !!changed;
    }
    if(self && action==="edit" && own?.id!==id) return false;
    if(self && action==="remove" && !rows("SELECT 1 FROM ops_mentor_slots WHERE id=? AND mentor=?",id,own!.id).length) return false;
    const day=input("day"), start=input("start"), end=input("end"), venue=input("venue");
    const all=form.has("allDays");
    const addSlot=action==="slot" || (["create","edit"].includes(action) && Boolean(all||day||start||end||venue));
    const slots: {starts:number;ends:number}[]=[];
    if(addSlot){
      if(!venue||venue.length>300||![start,end].every(time=>/^([01]\d|2[0-3]):[0-5]\d$/.test(time))||end<=start) return false;
      if(action!=="create" && !rows("SELECT id FROM ops_mentors WHERE id=?",id).length) return false;
      if(all && rows("SELECT 1 FROM ops_mentor_patterns WHERE mentor=? AND begins=?",id,start).length) return false;
      for(const date of all ? consultationDays() : [day]){
        if(!validProgramDay(date)) return false;
        const starts=Date.parse(date+"T"+start+":00+07:00"), ends=Date.parse(date+"T"+end+":00+07:00");
        if(starts<=Date.now()) continue;
        if(rows("SELECT 1 FROM ops_mentor_slots WHERE mentor=? AND starts<? AND ends>?",id,ends,starts).length) return false;
        slots.push({starts,ends});
      }
      if(!slots.length) return false;
    }
    if(action==="create"||action==="edit"){
      const name=input("name"), specialty=input("specialty"), bio=input("bio");
      if(!name||!specialty||!bio||name.length>100||specialty.length>150||bio.length>1500) return false;
      if(action==="create"){
        if(!photo) return false;
        conn.prepare("INSERT INTO ops_mentors(id,name,specialty,bio,photo) VALUES(?,?,?,?,?)").run(id,name,specialty,bio,photo);
        if(self) conn.prepare("INSERT INTO ops_mentor_owners(account,mentor) VALUES(?,?)").run(viewer.id,id);
      }else{
        if(!conn.prepare("UPDATE ops_mentors SET name=?,specialty=?,bio=?,photo=COALESCE(?,photo) WHERE id=?").run(name,specialty,bio,photo||null,id).changes) return false;
      }
    }else if(action==="delete"){
      if(rows("SELECT 1 FROM ops_mentor_slots WHERE mentor=? AND participant IS NOT NULL LIMIT 1",id).length) return false;
      conn.prepare("DELETE FROM ops_mentor_slots WHERE mentor=? AND participant IS NULL").run(id);
      if(!conn.prepare("DELETE FROM ops_mentors WHERE id=?").run(id).changes) return false;
    }else if(action==="remove"){
      if(!conn.prepare("DELETE FROM ops_mentor_slots WHERE id=? AND participant IS NULL").run(id).changes) return false;
    }else if(action==="hide"||action==="show"){
      if(!conn.prepare("UPDATE ops_mentors SET visible=? WHERE id=?").run(action==="show"?1:0,id).changes) return false;
    }else if(action!=="slot") return false;
    if(addSlot && all){
      const pattern=randomUUID();
      conn.prepare("INSERT INTO ops_mentor_patterns VALUES(?,?,?,?,?)").run(pattern,id,start,end,venue);
      for(const day of consultationDays()) conn.prepare("INSERT INTO ops_mentor_pattern_days VALUES(?,?)").run(pattern,day);
    }
    for(const {starts,ends} of slots){
      conn.prepare("INSERT INTO ops_mentor_slots(id,mentor,starts,ends,venue) VALUES(?,?,?,?,?)").run(randomUUID(),id,starts,ends,venue);
      if(action==="edit") audit(viewer,"mentor.slot",id);
    }
    audit(viewer,"mentor."+action,id);
    return true;
  });
}

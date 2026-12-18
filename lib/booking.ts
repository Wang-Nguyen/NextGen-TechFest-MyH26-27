import { randomUUID } from "node:crypto";
import { rows, audit, globalOperator, type Viewer } from "./admin-operations";
import { db } from "./store";
import { verificationMode } from "./mail";

function transaction<T>(fn:()=>T) {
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
export function mentorList(){
  return rows("SELECT id,name,specialty,bio,visible FROM ops_mentors ORDER BY name,id");
}
export function mentorSlots(){
  return rows(`SELECT s.*,m.name,r.first_name,r.last_name,r.phone,
    CASE WHEN s.participant IS NULL AND s.starts>? THEN 1 ELSE 0 END AS is_open FROM ops_mentor_slots s
    JOIN ops_mentors m ON m.id=s.mentor LEFT JOIN registrations r ON r.email=s.participant
    ORDER BY s.starts,m.name`, Date.now());
}
export function publicSlots(email:string){
  return rows(`SELECT s.id,s.mentor,s.starts,s.ends,s.venue,
    CASE WHEN s.participant=? THEN 1 ELSE 0 END AS mine,
    CASE WHEN s.starts>? THEN 1 ELSE 0 END AS can_cancel
    FROM ops_mentor_slots s JOIN ops_mentors m ON m.id=s.mentor
    WHERE s.ends>? AND ((s.participant IS NULL AND m.visible=1 AND s.starts>?) OR s.participant=?)
    ORDER BY s.starts`,email,Date.now(),Date.now(),Date.now(),email);
}
const clock=new Intl.DateTimeFormat("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function slotTime(slot:ReturnType<typeof rows>[number]){
  const start=Number(slot.starts);
  return new Date(start).toLocaleDateString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})+" · "+clock.format(start)+" – "+clock.format(Number(slot.ends));
}
export function reserve(id:string,email:string,cancel=false){
  return transaction(()=>{
    const now=Date.now();
    if(cancel) return !!db().prepare("UPDATE ops_mentor_slots SET participant=NULL,booked=NULL WHERE id=? AND participant=? AND starts>?").run(id,email,now).changes;
    const [slot]=rows(`SELECT s.* FROM ops_mentor_slots s JOIN ops_mentors m ON s.mentor=m.id
      WHERE s.id=? AND s.starts>? AND s.participant IS NULL AND m.visible=1`,id,now);
    if(!slot || !rows("SELECT 1 FROM registrations WHERE email=? AND verified_at IS NOT NULL AND deleted_at IS NULL AND locked_at IS NULL AND delivery_mode=?",email,verificationMode()).length) return false;
    if(rows("SELECT 1 FROM ops_mentor_slots WHERE participant=? AND starts<? AND ends>?",email,slot.ends,slot.starts).length) return false;
    return !!db().prepare("UPDATE ops_mentor_slots SET participant=?,booked=? WHERE id=? AND participant IS NULL").run(email,now,id).changes;
  });
}
export function manageMentor(viewer:Viewer, form:FormData,photo=""){
  if(!globalOperator(viewer)) return false;
  const input=(key:string)=>String(form.get(key)??"").trim();
  const action=input("action");
  const id=input("id")||randomUUID();
  return transaction(()=>{
    const conn=db();
    const day=input("day"), start=input("start"), end=input("end"), venue=input("venue");
    const addSlot=action==="slot" || (action==="edit" && Boolean(day||start||end||venue));
    const starts=Date.parse(day+"T"+start+":00+07:00"), ends=Date.parse(day+"T"+end+":00+07:00");
    // Validate the whole submission before writing either the profile or the slot.
    if(addSlot){
      if(!venue||venue.length>300||!(starts>Date.now()&&ends>starts)||!rows("SELECT id FROM ops_mentors WHERE id=?",id).length) return false;
      if(rows("SELECT 1 FROM ops_mentor_slots WHERE mentor=? AND starts<? AND ends>?",id,ends,starts).length) return false;
    }
    if(action==="create"||action==="edit"){
      const name=input("name"), specialty=input("specialty"), bio=input("bio");
      if(!name||!specialty||!bio||name.length>100||specialty.length>150||bio.length>1500) return false;
      if(action==="create"){
        if(!photo) return false;
        conn.prepare("INSERT INTO ops_mentors(id,name,specialty,bio,photo) VALUES(?,?,?,?,?)").run(id,name,specialty,bio,photo);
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
    if(addSlot){
      conn.prepare("INSERT INTO ops_mentor_slots(id,mentor,starts,ends,venue) VALUES(?,?,?,?,?)").run(randomUUID(),id,starts,ends,venue);
      if(action==="edit") audit(viewer,"mentor.slot",id);
    }
    audit(viewer,"mentor."+action,id);
    return true;
  });
}

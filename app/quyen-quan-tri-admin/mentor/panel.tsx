import { CalendarDays, Download, Save, Search, UsersRound } from "lucide-react";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { adminPath } from "@/lib/admin-path";
import { type Viewer, hasAdminAccess } from "@/lib/admin-operations";
import { mentorSlots,slotTime } from "@/lib/booking";
import { consultationList, assignConsultation } from "@/lib/consultations";
import { operator } from "./access";
import "./roster.css";

const base = adminPath+"?m=mentor";
const states = {waiting:"Chờ phân công",assigned:"Đã phân công",done:"Đã tư vấn"};
async function assign(back:string,form:FormData){
  "use server";
  const viewer=await operator();
  if(!viewer) redirect(adminPath);
  const ok=assignConsultation(viewer,String(form.get("id")),Number(form.get("revision")),String(form.get("mentor")??""),form.has("done"));
  revalidatePath("/dat-lich");
  redirect(back+"&result="+(ok?"saved":"failed"));
}

export default function MentorPanel({ filters, viewer }: { viewer: Viewer; filters: Record<string,string> }) {
  if(!hasAdminAccess(viewer)) return null;
  const legacy=mentorSlots(undefined,viewer).filter(s=>s.participant).map(s=>({...s,legacy:1,assigned:s.name,done:Number(s.consultation==="done"),activity:"Tư vấn",event_name:"Lịch cũ",revision:0}));
  const list:ReturnType<typeof consultationList>=[...consultationList().map(s=>({...s,legacy:0})),...legacy];
  list.sort((a,b)=>Number(a.starts)-Number(b.starts));
  const q=(filters.q||"").trim().slice(0,150);
  const status=Object.hasOwn(states,filters.status)?filters.status:"";
  const results=list.map(s=>({s,state:s.done?"done" as const:s.assigned?"assigned" as const:"waiting" as const,
    name:[s.last_name,s.first_name].filter(Boolean).join(" ")}))
    .filter(({s,state,name})=>(!status||status===state)&&[name,s.participant,s.phone,s.assigned,s.event_name,s.activity,s.venue].join(" ").toLowerCase().includes(q.toLowerCase()));
  const pages=Math.max(1,Math.ceil(results.length/25));
  const page=Math.min(pages,Math.max(1,Number.parseInt(filters.trang)||1));
  const url=(n:number)=>base+"&"+new URLSearchParams({q,status,trang:String(n)});
  return <section className="ops-block consultation-roster">
    <header><h2><UsersRound size={20} aria-hidden />Người đặt lịch <span>{results.length}</span></h2>
      <a className="festival-button outlined" href={adminPath+"/mentor/xlsx"}><Download size={16} aria-hidden />Xuất Excel</a>
    </header>
    <form action={adminPath} className="roster-filter">
      <input type="hidden" name="m" value="mentor"/>
      <input type="search" aria-label="Tìm lịch hẹn" name="q" defaultValue={q} placeholder="Họ tên, email, điện thoại, Mentor…" />
      <select name="status" aria-label="Trạng thái" defaultValue={status}>
        <option value="">Tất cả trạng thái</option>
        {Object.entries(states).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
      <button className="festival-button filled"><Search size={16} aria-hidden />Tìm</button>
    </form>
    {filters.result==="saved" && <p role="status">Đã lưu phân công.</p>}
    {filters.result==="failed" && <p role="alert">Hãy kiểm tra lịch mới nhất và tên Mentor trước khi lưu.</p>}
    <div className="roster-grid" role="region" aria-label="Danh sách lịch hẹn" tabIndex={0}>
      <table aria-label="Lịch hẹn Mentor">
        <thead><tr>
          <th scope="col">STT</th>
          <th scope="col">Người đặt</th>
          <th scope="col">Lịch hẹn</th>
          <th scope="col">Trạng thái</th>
          <th scope="col">Mentor phụ trách</th>
        </tr></thead>
        <tbody>
          {!results.length && <tr><td colSpan={5} className="roster-empty"><span><CalendarDays size={24} aria-hidden/>
            {q||status?"Không tìm thấy lịch phù hợp.":"Chưa có lịch hẹn."}
          </span></td></tr>}
          {results.slice((page-1)*25,page*25).map(({s,name,state},index)=><tr key={String(s.id)}>
          <td>{(page-1)*25+index+1}</td>
          <td><strong>{name}</strong><span>{s.participant}</span><span>{s.phone}</span></td>
          <td><strong>{slotTime(s)}</strong><span>{s.event_name} · {s.venue}</span><span>{s.activity}</span></td>
          <td><span className="roster-state" data-state={state}>{states[state]}</span></td>
          <td>{s.legacy ? s.assigned : <form action={assign.bind(null,url(page))} key={String(s.revision)} className="roster-assign">
            <input type="hidden" name="id" value={String(s.id)}/><input type="hidden" name="revision" value={Number(s.revision)}/>
            <input name="mentor" aria-label={"Mentor của "+name} placeholder="Tên Mentor" maxLength={100} defaultValue={String(s.assigned)} />
            <button title="Lưu phân công" aria-label={"Lưu phân công cho "+name} className="festival-button filled"><Save size={17} aria-hidden /></button>
            <label><input type="checkbox" name="done" defaultChecked={!!s.done}/>Đã tư vấn</label>
          </form>}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {pages>1&&<nav>{page>1&&<a href={url(page-1)}>Trang trước</a>} {page}/{pages} {page<pages&&<a href={url(page+1)}>Trang sau</a>}</nav>}
  </section>;
}

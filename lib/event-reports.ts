import { audit, configuredAdmin, notifyAccount, publishedSites, reportFor, rows } from "./admin-operations";
import { editorialData } from "./program-editorial";
import { db } from "./store";

export function generateEventReports(now=Date.now()){
  const done=new Set(rows("SELECT site_id FROM ops_event_reports").map(r=>r.site_id));
  const due=publishedSites().map(site=>{
    const end=editorialData(site.details).endDay || site.day;
    const finished=Number(site.ended_at || Date.parse(end+"T23:59:59+07:00"));
    return {site,finished};
  }).filter(({site,finished})=>!done.has(site.id) && finished<=now);
  if(!due.length) return 0;
  const owner={id:"administrator",name:"Quản trị viên",role:"administrator" as const,scope:null};
  const conn=db();
  conn.exec("BEGIN IMMEDIATE");
  try {
    const data=reportFor(owner);
    const recipients=["administrator",...rows(`SELECT a.id FROM ops_staff a JOIN ops_super_admins p ON p.staff_id=a.id
      WHERE a.active=1 AND a.role='super' AND p.approved_at IS NOT NULL`).map(r=>String(r.id))];
    if(configuredAdmin("super")?.active) recipients.push("bootstrap");
    let count=0;
    for(const {site,finished} of due){
      const totals=data.filter(r=>r.site_id===site.id);
      const sum=(key:string)=>totals.reduce((n,r)=>n+Number(r[key]),0);
      const incidents=rows("SELECT COUNT(*) AS total,COUNT(resolved) AS solved FROM ops_incidents WHERE site_id=?",site.id)[0];
      const checked=sum("checked"),complete=sum("complete");
      const summary={site:site.label,day:site.day,checked,complete,missing:checked-complete,paper:sum("paper"),released:sum("released"),
        incidents:Number(incidents.total),open:Number(incidents.total)-Number(incidents.solved)};
      if(!conn.prepare("INSERT INTO ops_event_reports VALUES(?,?,?,?) ON CONFLICT(site_id) DO NOTHING")
        .run(site.id,now,finished+172800000,JSON.stringify(summary)).changes) continue;
      count++;
      for(const recipient of recipients) notifyAccount(recipient,"Đã lập báo cáo "+site.label+". Còn "+summary.missing+" học sinh cần hỗ trợ. Xem mục Báo cáo.");
      audit({...owner,id:"cron"},"reports.generate",String(site.id));
    }
    conn.exec("COMMIT");
    return count;
  } finally { if(conn.isTransaction) conn.exec("ROLLBACK"); }
}

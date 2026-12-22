import { cookies, headers } from "next/headers";
import { strToU8, zipSync } from "fflate";
import QRCode from "qrcode";
import { adminCookieName } from "@/lib/store";
import { adminViewer, audit, can, groupAccess, rows, scopeFilter, schoolScope, siteScope } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";

export async function GET(request:Request) {
  const viewer=adminViewer((await cookies()).get(adminCookieName)?.value);
  if(!viewer || !can(viewer,"schools") || !isAdminNetworkAllowed(await headers())) return new Response(null,{status:403});
  const group=new URL(request.url).searchParams.get("group");
  if(!group || group.length>64) return new Response(null,{status:400});
  const access=groupAccess(viewer);
  const passes=rows(`SELECT r.code,a.student_id FROM ops_roster r JOIN ops_groups g ON g.id=r.group_id
    JOIN registrations a ON r.email=a.email WHERE g.id=? AND g.status='approved' AND a.deleted_at IS NULL
    AND NOT EXISTS(SELECT 1 FROM ops_removed_sites x WHERE x.site_id=g.site_id)
    AND a.locked_at IS NULL AND a.verified_at IS NOT NULL AND ${scopeFilter("g.school_id","school")}
    AND ${scopeFilter("g.site_id")} AND ${access.sql} ORDER BY r.rowid`,group,schoolScope(viewer),siteScope(viewer),...access.values);
  if(!passes.length) return new Response(null,{status:404});
  const files:Record<string,Uint8Array>={};
  const index=["STT,Mã học sinh,Mã tham gia"];
  for(const [i,row] of passes.entries()){
    const code=String(row.code);
    files[(i+1)+".svg"]=strToU8(await QRCode.toString(code,{type:"svg",margin:4}));
    const safe=(v:unknown)=>'"'+String(v??"").replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"';
    index.push([i+1,safe(row.student_id),safe(code)].join(","));
  }
  files["danh-sach.csv"]=strToU8("\uFEFF"+index.join("\r\n"));
  audit(viewer,"schools.export-qr",group);
  return new Response(new Uint8Array(zipSync(files,{level:1})),{headers:{
    "Content-Type":"application/zip","Content-Disposition":"attachment; filename=ma-qr-doan.zip","Cache-Control":"private, no-store"
  }});
}

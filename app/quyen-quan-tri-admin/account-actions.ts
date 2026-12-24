"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { linkedPhone } from "@/lib/admin-phone";
import sharp from "sharp";
import { adminPath } from "@/lib/admin-path";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminViewer, audit, rows } from "@/lib/admin-operations";
import { adminCookieName, db } from "@/lib/store";
import { changeStaffSecurity } from "@/lib/staff-security";

async function session(){
  if(!isAdminNetworkAllowed(await headers())) redirect(adminPath);
  return (await cookies()).get(adminCookieName)?.value;
}

async function me(){
  const viewer=adminViewer(await session());
  if(!viewer) redirect(adminPath);
  return viewer;
}

export async function accountSummary(){
  const {id}=await me();
  const contact=rows("SELECT email,phone,avatar FROM ops_contacts WHERE account=?",id)[0];
  return {
    email:String(contact?.email??""),phone:String(contact?.phone??""),avatar:String(contact?.avatar??""),
    recovery:id==="bootstrap" ? null : linkedPhone(id).slice(-4),
    staff:!!rows("SELECT id FROM ops_staff WHERE id=?",id).length,
    unread:Number(rows("SELECT COUNT(*) AS total FROM ops_notifications WHERE recipient=? AND seen=0",id)[0].total)
  };
}

export async function inbox(mark?:string){
  const {id}=await me();
  if(mark==="all") db().prepare("UPDATE ops_notifications SET seen=1 WHERE recipient=? AND seen=0").run(id);
  else if(mark) db().prepare("UPDATE ops_notifications SET seen=1 WHERE recipient=? AND id=?").run(id,mark);
  return rows("SELECT id,message,created,seen FROM ops_notifications WHERE recipient=? ORDER BY seen,created DESC,id LIMIT 50",id)
    .map(row=>({id:String(row.id),message:String(row.message),created:Number(row.created),seen:!!Number(row.seen)}));
}

export async function saveContact(_:string,form:FormData){
  const viewer=await me();
  const email=String(form.get("email")??"").trim();
  const phone=String(form.get("phone")??"").trim();
  if(email && (email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return "Email không hợp lệ.";
  if(phone && !/^\+?[\d ()-]{6,24}$/.test(phone)) return "Điện thoại không hợp lệ.";
  const file=form.get("avatar");
  let avatar:string|null=form.has("remove")?"":null;
  if(file instanceof File && file.size){
    try {
      if(file.size>700000) return "Ảnh tối đa 700 KB.";
      const source=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:16000000});
      if(!["jpeg","png","webp"].includes((await source.metadata()).format)) return "Chọn ảnh JPG, PNG hoặc WebP.";
      avatar="data:image/webp;base64,"+(await source.rotate().resize(160,160).webp().toBuffer()).toString("base64");
    } catch { return "Không đọc được ảnh."; }
  }
  if((await me()).id!==viewer.id) redirect(adminPath);
  db().prepare(`INSERT INTO ops_contacts(account,email,phone,avatar) VALUES(?,?,?,?)
    ON CONFLICT(account) DO UPDATE SET email=excluded.email,phone=excluded.phone,
    avatar=COALESCE(?,ops_contacts.avatar)`).run(viewer.id,email,phone,avatar??"",avatar);
  audit(viewer,"profile.edit",viewer.id);
  revalidatePath(adminPath);
  return "Đã lưu hồ sơ.";
}

export async function securityAction(_:string,form:FormData){
  const result=await changeStaffSecurity(await session(),form);
  if(result.error) return result.error;
  if(result.backup) return "Lưu riêng mã dùng một lần này ngay. Mã cũ đã hết hiệu lực. "+result.backup;
  redirect(adminPath+"?security=updated");
}

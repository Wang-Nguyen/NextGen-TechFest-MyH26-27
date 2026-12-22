import { revalidatePath } from "next/cache";
import { rows } from "@/lib/admin-operations";
import { profileSession } from "@/lib/participant-profile";
import { db } from "@/lib/store";

const policy="techfest-2027-photo-v1";
async function changePermission(form:FormData){
  "use server";
  const session=await profileSession();
  if(!session) return;
  rows("SELECT 1");
  db().prepare(`INSERT INTO ops_image_permissions(email,granted,policy,updated) VALUES(?,?,?,?)
    ON CONFLICT(email) DO UPDATE SET granted=excluded.granted,policy=excluded.policy,updated=excluded.updated`)
    .run(session.email,form.get("permission")==="yes"?1:0,policy,Date.now());
  revalidatePath("/tai-khoan");
}

export default function ImagePermission({email}:{email:string}){
  const current=rows("SELECT granted FROM ops_image_permissions WHERE email=? AND policy=?",email,policy)[0];
  return <section className="profile-program-group">
    <h3>Quyền sử dụng hình ảnh</h3>
    <p>Ban tổ chức chỉ được sử dụng hình ảnh của bạn để truyền thông về TechFest 2027 khi có sự đồng ý. Lựa chọn này không ảnh hưởng đến suất tham gia.</p>
    <form action={changePermission}>
      <label><input name="permission" value="yes" type="checkbox" defaultChecked={!!current?.granted}/> Tôi đồng ý cho phép sử dụng hình ảnh của mình.</label>
      <p>Trạng thái hiện tại: {current?.granted?"Đã đồng ý":"Chưa cấp quyền"}</p>
      <button className="button secondary">Lưu lựa chọn</button>
    </form>
  </section>;
}

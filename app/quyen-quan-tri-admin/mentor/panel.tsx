import { Download, Plus } from "lucide-react";
import Image from "next/image";
import { adminPath } from "@/lib/admin-path";
import { mentorList, mentorSlots, slotTime } from "@/lib/booking";
import { todayInVietnam } from "@/lib/registration";
import { save } from "./actions";
import "./mentor.css";

function Profile({mentor:m}:{mentor?:ReturnType<typeof mentorList>[number]}){
  return <form action={save} className="mentor-fields">
    {m&&<input type="hidden" name="id" value={String(m.id)}/>}
    <label>Họ tên<input required name="name" maxLength={100} defaultValue={String(m?.name??"")}/></label>
    <label>Chuyên môn<input required name="specialty" maxLength={150} defaultValue={String(m?.specialty??"")}/></label>
    <label>{m?"Thay ảnh":"Ảnh chân dung"} (tối đa 5 MB)<input type="file" name="photo" required={!m} accept="image/jpeg,image/webp,image/png"/></label>
    <label className="wide">Giới thiệu<textarea name="bio" required maxLength={1500} defaultValue={String(m?.bio??"")}/></label>
    <button className="admin-primary" name="action" value={m?"edit":"create"}>{m?"Lưu thay đổi":"Tạo Mentor"}</button>
  </form>;
}
export default function MentorPanel({filters}:{filters:Record<string,string>}){
  const mentors=mentorList(),slots=mentorSlots(),booked=slots.filter(s=>s.participant);
  return <div className="mentor-admin">
    {filters.result&&<p role="status">{filters.result==="ok"?"Đã lưu thay đổi.":filters.result==="photo"?"Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.":"Chưa lưu được. Kiểm tra thông tin, giờ bắt đầu, giờ kết thúc và các lịch đã có."}</p>}
    <section><h2>Danh sách Mentor</h2>
      <details open={!mentors.length}><summary><Plus size={17}/> Tạo Mentor</summary><Profile/></details>
      {mentors.map(m=><details key={m.id}>
        <summary>{m.name} · {m.specialty} · {m.visible?"Đang hiển thị":"Đã ẩn"}</summary>
        {m.visible&&<Image className="mentor-admin-photo" src={`/dat-lich/anh/${encodeURIComponent(String(m.id))}`} alt={`Ảnh Mentor ${m.name}`} width={88} height={88} unoptimized/>}
        <Profile mentor={m}/>
        <form action={save}><input type="hidden" name="id" value={String(m.id)}/><button name="action" value={m.visible?"hide":"show"}>{m.visible?"Ẩn hồ sơ và giờ trống":"Hiện hồ sơ"}</button></form>
        <h3>Thêm khung giờ tư vấn (giờ Việt Nam)</h3>
        <form action={save} className="mentor-fields">
          <input type="hidden" name="id" value={String(m.id)}/>
          <label>Ngày<input type="date" name="day" required min={todayInVietnam()}/></label>
          <label>Bắt đầu<input type="time" name="start" required/></label>
          <label>Kết thúc<input type="time" name="end" required/></label>
          <label>Địa điểm<input name="venue" required maxLength={300}/></label>
          <button name="action" value="slot" className="admin-primary">Thêm khung giờ</button>
        </form>
        {slots.filter(s=>s.mentor===m.id).map(s=><form action={save} key={s.id} className="mentor-line">
          <span>{slotTime(s)} · {s.venue}</span><input type="hidden" name="id" value={String(s.id)}/>
          {s.participant?<strong>Đã đặt</strong>:<button name="action" value="remove">Xóa giờ trống</button>}
        </form>)}
      </details>)}
    </section>
    <section><div className="mentor-line"><h2>Người đặt lịch Mentor ({booked.length})</h2>
      <a className="admin-primary" href={adminPath+"/mentor/xlsx"}><Download size={16}/> Xuất Excel</a></div>
      {!booked.length?<p>Chưa có người đặt lịch.</p>:<div className="mentor-scroll"><table>
        <thead><tr>{["Thời gian","Mentor","Người đặt","Email","Điện thoại","Địa điểm"].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{booked.map(s=><tr key={s.id}><td>{slotTime(s)}</td><td>{s.name}</td><td>{s.last_name} {s.first_name}</td><td>{s.participant}</td><td>{s.phone}</td><td>{s.venue}</td></tr>)}</tbody>
      </table></div>}
    </section>
  </div>;
}

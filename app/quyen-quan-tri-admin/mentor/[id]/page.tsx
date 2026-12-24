import AdminBackLink from "../../admin-back-link";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, CalendarPlus, MapPin, Pencil, UserRound } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { mentorList, mentorSlots, slotTime } from "@/lib/booking";
import { adminModuleLinks, moduleTitles } from "../../panels";
import { isAdministrator, roles } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import AdminWorkspace from "../../admin-workspace";
import { MentorProfileForm, MentorScheduleManager, MentorStatusForm } from "../management";
import { operator } from "../access";

export const metadata: Metadata = { title: "Quản lý Mentor" };

export default async function ManageMentorPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ result?: string; view?: string }>;
}) {
  const { id } = await params;
  const viewer = await operator(false,true);
  if (!viewer) redirect(`${adminPath}?m=mentor`);
  const mentor = mentorList(viewer).find(item => String(item.id) === id);
  if (!mentor) notFound();
  const { result, view } = await searchParams;
  const readOnly = view === "1" || !mentor.editable;
  const slots = readOnly ? mentorSlots().filter(slot => slot.mentor === id) : [];
  const notice = result === "ok" ? "Đã lưu thay đổi." :
    result === "photo" ? "Ảnh cần là JPG, PNG hoặc WebP và không vượt quá 5 MB." :
      result ? "Chưa lưu được. Kiểm tra thông tin, khung giờ và các lịch đã có." : "";
  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles.mentor} current="mentor"
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="mentor-route" data-color="violet">
      <header className="mentor-route-heading">
        <AdminBackLink href={`${adminPath}?m=mentor`} destination="danh sách Mentor" />
        <div className="mentor-route-title">
          {readOnly ? <Image className="mentor-avatar" src={`${adminPath}/mentor/${encodeURIComponent(id)}/anh`}
            alt="" width={84} height={84} unoptimized/> : <span className="mentor-route-icon"><UserRound size={22}/></span>}
          <div><div className="mentor-name"><h1>{mentor.name}</h1>
            <span className="admin-status" data-active={!!mentor.visible}>{mentor.visible ? "Công khai" : "Đang ẩn"}</span>
          </div><p>{mentor.specialty}</p></div>
          {!!mentor.editable && (readOnly ? <Link className="admin-primary" href={`${adminPath}/mentor/${encodeURIComponent(id)}`}><Pencil size={16}/>Sửa hồ sơ</Link> :
            <MentorStatusForm mentor={mentor}/>)}
        </div>
      </header>
      {notice && <p className={`mentor-notice${result === "ok" ? "" : " is-error"}`} role="status">{notice}</p>}
      <div className={readOnly ? "mentor-summary" : "mentor-edit"}>
      <section className="mentor-section">
        <div className="mentor-section-heading"><h2><UserRound size={19}/>{readOnly ? "Giới thiệu" : "Sửa hồ sơ Mentor"}</h2></div>
        {readOnly ? <p className="mentor-read-bio">{mentor.bio}</p> : <MentorProfileForm mentor={mentor}/>}
      </section>
      {readOnly ? <section className="mentor-section">
        <div className="mentor-section-heading">
          <h2><CalendarDays size={19}/>Khung giờ tư vấn</h2>
          {!!mentor.editable && <Link className="festival-button outlined admin-button-compact" href={`${adminPath}/mentor/${encodeURIComponent(id)}#them-gio`}>
            <CalendarPlus size={16}/>Thêm giờ
          </Link>}
        </div>
        {slots.length ? <div className="mentor-slot-list">{slots.map(slot => <div key={slot.id} className="mentor-slot-row">
          <div className="mentor-slot-time"><strong>{slotTime(slot)}</strong><span><MapPin size={14}/>{slot.venue}</span></div>
          <span className="admin-status" data-active={!!slot.is_open}>{slot.participant ? "Đã đặt" : slot.is_open ? "Còn trống" : "Đã qua"}</span>
        </div>)}</div> : <p className="mentor-section-empty"><CalendarDays size={20}/>Chưa có khung giờ tư vấn.</p>}
      </section> : <MentorScheduleManager mentorId={String(mentor.id)}/>}
      </div>
    </div>
  </AdminWorkspace>;
}

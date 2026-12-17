import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { mentorList } from "@/lib/booking";
import { adminModuleLinks, moduleTitles } from "../../panels";
import { isAdministrator, roles } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import AdminWorkspace from "../../admin-workspace";
import { MentorProfileForm, MentorScheduleManager, MentorStatusForm } from "../management";
import { operator } from "../access";

export const metadata: Metadata = { title: "Quản lý Mentor" };

export default async function ManageMentorPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { id } = await params;
  const viewer = await operator();
  if (!viewer) redirect(`${adminPath}?m=mentor`);
  const mentor = mentorList().find(item => String(item.id) === id);
  if (!mentor) notFound();
  const { result } = await searchParams;
  const notice = result === "ok" ? "Đã lưu thay đổi." :
    result === "photo" ? "Ảnh cần là JPG, PNG hoặc WebP và không vượt quá 5 MB." :
      result ? "Chưa lưu được. Kiểm tra thông tin, khung giờ và các lịch đã có." : "";
  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles.mentor} current="mentor"
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="mentor-route" data-color="violet">
      <header className="mentor-route-heading">
        <Link className="ops-program-back" href={`${adminPath}?m=mentor`}><ArrowLeft size={17} aria-hidden="true"/>Danh sách Mentor</Link>
        <div className="mentor-route-title">
          <span className="mentor-route-icon"><CalendarDays size={22} aria-hidden="true"/></span>
          <div><h1>{mentor.name}</h1><p>{mentor.specialty} · {mentor.visible ? "Đang hiển thị công khai" : "Đang ẩn"}</p></div>
          <MentorStatusForm mentor={mentor}/>
        </div>
      </header>
      {notice && <p className="mentor-notice" role="status">{notice}</p>}
      <section className="mentor-section">
        <div className="mentor-section-heading"><div><h2>Hồ sơ Mentor</h2><p>Cập nhật thông tin người tham gia nhìn thấy trên trang đặt lịch.</p></div></div>
        <div className="mentor-profile-layout">
          <Image className="mentor-profile-photo" src={`/dat-lich/anh/${encodeURIComponent(String(mentor.id))}`}
            alt={`Ảnh Mentor ${mentor.name}`} width={144} height={144} unoptimized/>
          <MentorProfileForm mentor={mentor}/>
        </div>
      </section>
      <MentorScheduleManager mentorId={String(mentor.id)}/>
    </div>
  </AdminWorkspace>;
}

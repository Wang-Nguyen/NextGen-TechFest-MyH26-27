import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, UserRound } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { adminModuleLinks, moduleTitles } from "../../panels";
import { isAdministrator, roles } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import AdminWorkspace from "../../admin-workspace";
import { MentorProfileForm } from "../management";
import { operator } from "../access";

export const metadata: Metadata = { title: "Thêm Mentor" };

export default async function CreateMentorPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const viewer = await operator();
  if (!viewer) redirect(`${adminPath}?m=mentor`);
  const { result } = await searchParams;
  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles.mentor} current="mentor"
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="mentor-route" data-color="violet">
      <header className="mentor-route-heading">
        <Link className="ops-program-back" href={`${adminPath}?m=mentor`}><ArrowLeft size={17} aria-hidden="true"/>Danh sách Mentor</Link>
        <div className="mentor-route-title"><span className="mentor-route-icon"><UserRound size={22} aria-hidden="true"/></span>
          <div><h1>Tạo hồ sơ Mentor</h1><p>Thêm thông tin chuyên môn và ảnh đại diện trước khi mở lịch tư vấn.</p></div>
        </div>
      </header>
      {result && <p className="mentor-notice" role="status">{result === "photo" ? "Ảnh cần là JPG, PNG hoặc WebP và không vượt quá 5 MB." : "Chưa tạo được hồ sơ. Hãy kiểm tra các trường bắt buộc."}</p>}
      <section className="mentor-section">
        <div className="mentor-section-heading"><div><h2>Thông tin cơ bản</h2><p>Các mục có dấu bắt buộc phải được điền.</p></div></div>
        <MentorProfileForm/>
      </section>
    </div>
  </AdminWorkspace>;
}

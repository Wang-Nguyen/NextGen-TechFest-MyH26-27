import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdministrator, roles } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { adminPath } from "@/lib/admin-path";
import AdminWorkspace from "../admin-workspace";
import { adminModuleLinks } from "../panels";
import { assessmentAdmin, onlineAdminPath } from "./access";
import "./online-admin.css";

export default async function OnlineAdminLayout({ children }: { children: ReactNode }) {
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  return <AdminWorkspace current="tests" title="Đánh giá năng lực" links={adminModuleLinks(viewer)}
    name={viewer.name} role={roles[viewer.role]} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="assessment-admin" data-color="violet">
      <nav className="assessment-admin-links" aria-label="Quản lý đánh giá">
        <Link href={onlineAdminPath}>Bộ đề trực tuyến</Link>
        <Link href={`${onlineAdminPath}/ngan-hang`}>Ngân hàng câu hỏi</Link>
        <Link href={`${adminPath}?m=tests`}>Bộ đề tài liệu và ghi nhận tại điểm</Link>
      </nav>
      {children}
    </div>
  </AdminWorkspace>;
}

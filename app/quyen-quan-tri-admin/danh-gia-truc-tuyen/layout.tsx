import type { ReactNode } from "react";
import AssessmentNavigation from "./navigation";
import { notFound } from "next/navigation";
import { isAdministrator, roles } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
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
      <AssessmentNavigation base={onlineAdminPath} />
      {children}
    </div>
  </AdminWorkspace>;
}

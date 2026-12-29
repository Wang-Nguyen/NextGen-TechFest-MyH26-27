import type { ReactNode } from "react";
import AssessmentNavigation from "./navigation";
import { notFound } from "next/navigation";
import { isSuperAdmin, viewerRoleLabel } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import AdminWorkspace from "../admin-workspace";
import { adminModuleLinks } from "../panels";
import { assessmentAdmin } from "./access";
import "./online-admin.css";

export default async function OnlineAdminLayout({ children }: { children: ReactNode }) {
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  return <AdminWorkspace current="tests" title="Đánh giá năng lực" links={adminModuleLinks(viewer)}
    name={viewer.name} role={viewerRoleLabel(viewer)} mailPreview={isSuperAdmin(viewer) && isMailPreview()}>
    <div className="assessment-admin" data-color="violet">
      <AssessmentNavigation />
      {children}
    </div>
  </AdminWorkspace>;
}

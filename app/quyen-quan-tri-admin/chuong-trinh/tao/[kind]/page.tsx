import AdminBackLink from "../../../admin-back-link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminPath } from "@/lib/admin-path";
import { adminViewer, can, globalOperator, isSuperAdmin, viewerRoleLabel } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import AdminWorkspace from "../../../admin-workspace";
import { adminNavigation, programCreation } from "../../../admin-navigation";
import { adminModuleLinks, moduleTitles, ProgramCreationForm } from "../../../panels";

export const metadata: Metadata = { title: "Tạo chương trình" };

export default async function ProgramCreationPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind: slug } = await params;
  const kind = slug === "ngay-hoi" ? "events" : slug === "cuoc-thi" ? "contests" : undefined;
  if (!kind) notFound();

  const listPath = `${adminPath}?m=${kind}`;
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(listPath);
  if (!can(viewer, kind) || !globalOperator(viewer)) notFound();

  return <AdminWorkspace name={viewer.name} role={viewerRoleLabel(viewer)} title={moduleTitles[kind]} current={kind}
    links={adminModuleLinks(viewer)} mailPreview={isSuperAdmin(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={adminNavigation[kind].color}>
      <div className="admin-page-intro ops-module-intro">
        <AdminBackLink href={listPath} destination={kind === "events" ? "danh sách ngày hội" : "danh sách hạng mục thi"} />
        <h1>{programCreation[kind].label}</h1>
      </div>
      <ProgramCreationForm v={viewer} kind={kind} />
    </div>
  </AdminWorkspace>;
}

import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { adminViewer, can, globalOperator, isAdministrator, roles, type Module } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import AdminWorkspace from "../../../admin-workspace";
import { adminNavigation, programCreation } from "../../../admin-navigation";
import { moduleTitles, ProgramCreationForm } from "../../../panels";

export const metadata: Metadata = { title: "Tạo chương trình" };

export default async function ProgramCreationPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind: slug } = await params;
  const kind = slug === "ngay-hoi" ? "events" : slug === "cuoc-thi" ? "contests" : undefined;
  if (!kind) notFound();

  const listPath = `${adminPath}?m=${kind}`;
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(listPath);
  if (!can(viewer, kind) || !globalOperator(viewer)) notFound();

  const links = (Object.keys(moduleTitles) as Module[]).filter(module => can(viewer, module))
    .map(module => ({ key: module, label: moduleTitles[module] }));

  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles[kind]} current={kind}
    links={links} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={adminNavigation[kind].color}>
      <div className="admin-page-intro ops-module-intro">
        <Link className="ops-program-back" href={listPath}><ArrowLeft size={17} aria-hidden="true" />
          {kind === "events" ? "Danh sách ngày hội" : "Danh sách hạng mục thi"}
        </Link>
        <h1>{programCreation[kind].label}</h1>
      </div>
      <ProgramCreationForm v={viewer} kind={kind} />
    </div>
  </AdminWorkspace>;
}

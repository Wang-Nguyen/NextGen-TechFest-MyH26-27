import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { programId } from "@/lib/access-context";
import { adminViewer, can, isAdministrator, roles, type Module } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import AdminWorkspace from "../../../admin-workspace";
import { adminNavigation } from "../../../admin-navigation";
import { managedProgram, moduleTitles } from "../../../panels";

export const metadata: Metadata = { title: "Quản lý chương trình" };

export default async function ProgramManagementPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const route = await params;
  const kind = route.kind === "ngay-hoi" ? "events" : route.kind === "cuoc-thi" ? "contests" : undefined;
  const id = programId(route.id);
  if (!kind || !id) notFound();

  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(`${adminPath}?m=${kind}`);
  const program = managedProgram(viewer, kind, id);
  if (!program) notFound();
  const links = (Object.keys(moduleTitles) as Module[]).filter(module => can(viewer, module))
    .map(module => ({ key: module, label: moduleTitles[module] }));
  const color = adminNavigation[kind].color;

  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles[kind]} current={kind}
    links={links} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={color}>
      <div className="admin-page-intro ops-module-intro">
        <Link className="ops-program-back" href={`${adminPath}?m=${kind}`}><ArrowLeft size={17} aria-hidden="true" />
          {kind === "events" ? "Danh sách ngày hội" : "Danh sách hạng mục thi"}
        </Link>
        <h1>{program.title}</h1>
      </div>
      {program.content}
    </div>
  </AdminWorkspace>;
}

import AdminBackLink from "../../../admin-back-link";
import { workPrograms } from "@/lib/admin-operations";
import { workPath } from "../../../work-path";
import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ClipboardCheck, ListChecks, UsersRound } from "lucide-react";
import { programId } from "@/lib/access-context";
import { adminViewer, canManageProgramAttendance, canReadProgramResponses, isSuperAdmin, viewerRoleLabel } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import AdminWorkspace from "../../../admin-workspace";
import { adminNavigation } from "../../../admin-navigation";
import { adminModuleLinks, managedProgram, moduleTitles, programManagementPath } from "../../../panels";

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
  const color = adminNavigation[kind].color;

  return <AdminWorkspace name={viewer.name} role={viewerRoleLabel(viewer)} title={moduleTitles[kind]} current={kind}
    links={adminModuleLinks(viewer)} mailPreview={isSuperAdmin(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={color}>
      <div className="admin-page-intro ops-module-intro">
        <AdminBackLink href={`${adminPath}?m=${kind}`} destination={kind === "events" ? "danh sách ngày hội" : "danh sách hạng mục thi"} />
        <div className="ops-program-detail-heading">
          <h1>{program.title}</h1>
          <div className="ops-program-head-actions">
            {workPrograms(viewer).some(p => p.kind === kind && p.id === id) &&
              <Link className="festival-button outlined" href={workPath(kind,id)}>
                <ListChecks size={18} aria-hidden="true" /> Công việc
              </Link>}
            {canReadProgramResponses(viewer, kind, id) &&
              <Link className="festival-button outlined" aria-label="Danh sách đăng ký" title="Danh sách đăng ký" prefetch={false} href={programManagementPath(kind, id) + "/phan-hoi"}>
                <UsersRound size={17} aria-hidden="true" /> Đăng ký
              </Link>}
            {canManageProgramAttendance(viewer, kind, id) &&
              <Link className="festival-button outlined" prefetch={false} href={programManagementPath(kind, id) + "/diem-danh"}>
                <ClipboardCheck size={17} aria-hidden="true" /> Điểm danh
              </Link>}
          </div>
        </div>
      </div>
      {program.content}
    </div>
  </AdminWorkspace>;
}

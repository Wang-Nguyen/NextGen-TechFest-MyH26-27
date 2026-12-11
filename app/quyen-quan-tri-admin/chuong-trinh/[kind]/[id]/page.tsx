import { adminPath } from "@/lib/admin-path";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ClipboardCheck, UsersRound } from "lucide-react";
import { programId } from "@/lib/access-context";
import { adminViewer, canManageProgramAttendance, canReadProgramResponses, isAdministrator, roles } from "@/lib/admin-operations";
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

  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles[kind]} current={kind}
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={color}>
      <div className="admin-page-intro ops-module-intro">
        <Link className="ops-program-back" href={`${adminPath}?m=${kind}`}><ArrowLeft size={17} aria-hidden="true" />
          {kind === "events" ? "Danh sách ngày hội" : "Danh sách hạng mục thi"}
        </Link>
        <div className="ops-program-detail-heading">
          <h1>{program.title}</h1>
          <div className="ops-program-head-actions">
            {canReadProgramResponses(viewer, kind, id) &&
              <Link className="festival-button outlined" prefetch={false} href={programManagementPath(kind, id) + "/phan-hoi"}>
                <UsersRound size={17} aria-hidden="true" /> Danh sách đăng ký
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

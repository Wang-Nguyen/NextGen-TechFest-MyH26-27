import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { programId } from "@/lib/access-context";
import { adminPath } from "@/lib/admin-path";
import { adminViewer, isSuperAdmin, isAdministrator, viewerRoleLabel, workPrograms } from "@/lib/admin-operations";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import AdminWorkspace from "../../../../admin-workspace";
import AdminBackLink from "../../../../admin-back-link";
import { adminModuleLinks, moduleTitles, programManagementPath } from "../../../../panels";
import { adminNavigation } from "../../../../admin-navigation";
import ProgramWork from "../../../../program-work";
import { workKinds, type WorkKind } from "../../../../work-path";

export const metadata = { title: "Công việc" };

export default async function WorkPage({ params }: { params: Promise<{kind:string; id:string}> }) {
  const route = await params;
  const kind = (Object.keys(workKinds) as WorkKind[]).find(key => workKinds[key] === route.kind);
  const id = programId(route.id);
  if (!kind || !id) notFound();
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(adminPath);
  const current = workPrograms(viewer).find(p => p.kind === kind && p.id === id);
  if (!current) notFound();
  const back = kind !== "tests" && isAdministrator(viewer) ? programManagementPath(kind,id) : `${adminPath}?m=${kind}`;
  return <AdminWorkspace name={viewer.name} role={viewerRoleLabel(viewer)} title={"Công việc · " + moduleTitles[kind]}
    current={kind} links={adminModuleLinks(viewer)} mailPreview={isSuperAdmin(viewer) && isMailPreview()}>
    <div id="cong-viec" className="ops-program-detail" data-color={adminNavigation[kind].color}>
      <div className="admin-page-intro ops-module-intro">
        <AdminBackLink href={back} destination={moduleTitles[kind]} />
        <h1>{current.title}</h1>
      </div>
      <ProgramWork viewer={viewer} current={current} />
    </div>
  </AdminWorkspace>;
}

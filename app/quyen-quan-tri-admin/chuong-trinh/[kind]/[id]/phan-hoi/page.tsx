import { ArrowLeft } from "lucide-react";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { programId } from "@/lib/access-context";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminViewer, isAdministrator, programPreview, roles } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { isMailPreview } from "@/lib/mail";
import { editorialData } from "@/lib/program-editorial";
import { adminCookieName } from "@/lib/store";
import { adminNavigation } from "../../../../admin-navigation";
import AdminWorkspace from "../../../../admin-workspace";
import { adminModuleLinks, moduleTitles, programManagementPath, ProgramResponses } from "../../../../panels";

export const metadata = { title: "Danh sách đăng ký chương trình" };

export default async function ProgramResponsesPage({ params, searchParams }: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ trang?: string | string[] }>;
}) {
  const route = await params;
  const kind = route.kind === "ngay-hoi" ? "events" : route.kind === "cuoc-thi" ? "contests" : undefined;
  const id = programId(route.id);
  if (!kind || !id || !isAdminNetworkAllowed(await headers())) notFound();
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(`${adminPath}?m=${kind}`);
  const program = programPreview(viewer, route.kind, id);
  if (!program) notFound();
  const { trang } = await searchParams;
  const requestedPage = typeof trang === "string" ? Number(trang) : 1;
  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles[kind]} current={kind}
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={adminNavigation[kind].color}>
      <div className="admin-page-intro ops-module-intro">
        <Link className="ops-program-back" href={programManagementPath(kind, id)}>
          <ArrowLeft size={17} aria-hidden="true" /> Chi tiết chương trình
        </Link>
        <h1>{program.label ?? program.title}</h1>
      </div>
      <ProgramResponses viewer={viewer} kind={kind} id={id}
        internal={editorialData(program.details).registrationMode === "internal"} requestedPage={requestedPage} />
    </div>
  </AdminWorkspace>;
}

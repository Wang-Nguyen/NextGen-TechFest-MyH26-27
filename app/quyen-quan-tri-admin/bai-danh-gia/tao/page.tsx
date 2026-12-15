import { ArrowLeft } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { adminViewer, globalOperator, isAdministrator, roles } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import { adminNavigation, documentAssessmentCreation } from "../../admin-navigation";
import AdminWorkspace from "../../admin-workspace";
import { adminModuleLinks, AssessmentCreationForm, moduleTitles } from "../../panels";

export const metadata = { title: documentAssessmentCreation.label };

const listPath = `${adminPath}?m=tests`;

export default async function AssessmentCreationPage() {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(listPath);
  if (!globalOperator(viewer)) notFound();

  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles.tests} current="tests"
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="ops-program-detail" data-color={adminNavigation.tests.color}>
      <div className="admin-page-intro ops-module-intro">
        <Link className="ops-program-back" href={listPath}>
          <ArrowLeft size={17} aria-hidden="true" /> Danh sách bài đánh giá
        </Link>
        <h1>{documentAssessmentCreation.label}</h1>
      </div>
      <AssessmentCreationForm viewer={viewer} />
    </div>
  </AdminWorkspace>;
}

import AdminBackLink from "../../admin-back-link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminViewer, globalOperator, isSuperAdmin, viewerRoleLabel } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import { adminNavigation, documentAssessmentCreation } from "../../admin-navigation";
import AdminWorkspace from "../../admin-workspace";
import { adminModuleLinks, AssessmentCreationForm, moduleTitles } from "../../panels";
import AssessmentNavigation from "../../danh-gia-truc-tuyen/navigation";
import "../../danh-gia-truc-tuyen/online-admin.css";

export const metadata = { title: documentAssessmentCreation.label };

const listPath = `${adminPath}?m=tests`;

export default async function AssessmentCreationPage() {
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  if (!viewer) redirect(listPath);
  if (!globalOperator(viewer)) notFound();

  return <AdminWorkspace name={viewer.name} role={viewerRoleLabel(viewer)} title={moduleTitles.tests} current="tests"
    links={adminModuleLinks(viewer)} mailPreview={isSuperAdmin(viewer) && isMailPreview()}>
    <div className="assessment-admin" data-color={adminNavigation.tests.color}>
      <AssessmentNavigation />
      <div className="assessment-page-heading">
        <div>
          <AdminBackLink href={listPath} destination="danh sách bài đánh giá" />
          <h1 className="definition-title">{documentAssessmentCreation.label}</h1>
        </div>
      </div>
      <AssessmentCreationForm viewer={viewer} />
    </div>
  </AdminWorkspace>;
}

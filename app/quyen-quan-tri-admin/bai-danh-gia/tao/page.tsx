import { ArrowLeft, ArrowRight, Monitor } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { adminViewer, globalOperator, isAdministrator, roles } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { isMailPreview } from "@/lib/mail";
import { adminCookieName } from "@/lib/store";
import { adminNavigation, assessmentCreation, documentAssessmentCreation } from "../../admin-navigation";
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

  return <AdminWorkspace name={viewer.name} role={roles[viewer.role]} title={moduleTitles.tests} current="tests"
    links={adminModuleLinks(viewer)} mailPreview={isAdministrator(viewer) && isMailPreview()}>
    <div className="assessment-admin" data-color={adminNavigation.tests.color}>
      <AssessmentNavigation />
      <div className="assessment-page-heading">
        <div>
          <Link className="ops-program-back" href={listPath}>
            <ArrowLeft size={17} aria-hidden="true" /> Danh sách bài đánh giá
          </Link>
          <h1 className="definition-title">{documentAssessmentCreation.label}</h1>
        </div>
        <Link className="assessment-online-link" href={assessmentCreation.href}>
          <Monitor size={17} aria-hidden="true" />
          Tạo bộ đề trực tuyến
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <AssessmentCreationForm viewer={viewer} />
    </div>
  </AdminWorkspace>;
}

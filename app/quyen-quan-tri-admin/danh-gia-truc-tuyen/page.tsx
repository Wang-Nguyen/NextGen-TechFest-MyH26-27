import { Files, ListChecks, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { assessmentVersions } from "@/lib/assessment-store";
import { assessmentAdmin, onlineAdminPath } from "./access";
import AdminAssessmentForm from "./admin-form";
import VersionList from "./version-list";
import { hasAdminAccess } from "@/lib/admin-operations";
import { documentAssessmentCreation } from "../admin-navigation";

export default async function OnlineAssessmentAdmin() {
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  const versions = assessmentVersions().map(row => ({
    id: String(row.id), title: String(row.title), version: Number(row.version),
    published: row.published_at != null, hidden: Boolean(Number(row.hidden)),
    track: row.track === "digital" ? "Năng lực số" : "Nghề nghiệp", state: String(row.state),
  }));
  const demo = <AdminAssessmentForm operation="demo" label="Tạo hai bộ đề mẫu"
    confirmation="Tạo hai bản nháp Năng lực số và Nghề nghiệp để thẩm định trước khi công bố?" />;
  return <>
    <header className="version-heading">
      <h1 className="definition-title">Bộ đề đánh giá trực tuyến</h1>
      <div className="assessment-admin-links">
        <Link className="festival-button outlined admin-button-refined" href={`${onlineAdminPath}/ngan-hang`}>
          <ListChecks size={17} aria-hidden />Ngân hàng câu hỏi
        </Link>
        <Link className="festival-button filled admin-button-refined" href={documentAssessmentCreation.href}>
          <Plus size={17} aria-hidden />Tạo bộ đề
        </Link>
      </div>
    </header>
    {versions.length ? <section className="ops-block version-panel" aria-label="Bộ đề và phiên bản">
      <VersionList versions={versions} base={onlineAdminPath} canDelete={hasAdminAccess(viewer)} />
      {demo}
    </section> : <section className="ops-block version-empty">
      <span className="version-icon"><Files size={30} strokeWidth={1.7} aria-hidden /></span>
      <h2>Chưa có bộ đề trực tuyến</h2>
      <p>Chọn “Tạo bộ đề” để tải tài liệu lên hoặc soạn câu hỏi trắc nghiệm. Bạn cũng có thể tạo hai bản nháp mẫu cho Năng lực số và Nghề nghiệp.</p>
      {demo}
    </section>}
  </>;
}

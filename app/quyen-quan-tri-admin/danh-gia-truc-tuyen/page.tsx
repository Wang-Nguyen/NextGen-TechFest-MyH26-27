import Link from "next/link";
import { notFound } from "next/navigation";
import { assessmentVersions } from "@/lib/assessment-store";
import { assessmentAdmin, onlineAdminPath } from "./access";
import AdminAssessmentForm from "./admin-form";

const states: Record<string, string> = { draft: "Bản nháp", published: "Đang mở", closed: "Đã đóng", archived: "Lưu trữ" };

export default async function OnlineAssessmentAdmin() {
  if (!await assessmentAdmin()) notFound();
  const versions = assessmentVersions();
  return <>
    <div className="admin-page-intro ops-module-intro">
      <h1>Bộ đề đánh giá trực tuyến</h1>
      <Link className="festival-button filled" href={`${onlineAdminPath}/tao`}>Tạo bộ đề</Link>
    </div>
    <section className="ops-block">
      <h2>Bộ đề và phiên bản</h2>
      {versions.length ? <ul className="assessment-admin-list">{versions.map(row => <li key={String(row.id)}>
        <Link href={`${onlineAdminPath}/${row.id}`}>{row.title}</Link>
        <span>{row.track === "digital" ? "Năng lực số" : "Nghề nghiệp"} · Phiên bản {row.version} · {states[String(row.state)]}</span>
      </li>)}</ul> : <p className="ops-empty">Chưa có bộ đề trực tuyến.</p>}
      <AdminAssessmentForm operation="demo" label="Tạo hai bộ đề mẫu" confirmation="Tạo hai bản nháp để chuyên gia thẩm định trước khi công bố?" />
    </section>
  </>;
}

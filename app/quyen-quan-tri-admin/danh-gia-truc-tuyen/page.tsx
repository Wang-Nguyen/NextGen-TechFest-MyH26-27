import { ProgramUnitField } from "../program-work";
import { Files, ListChecks, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { assessmentVersions } from "@/lib/assessment-store";
import { assessmentAdmin, onlineAdminPath } from "./access";
import { assessmentDemos } from "@/lib/assessment-demo";
import RowDetailsDialog from "../row-details-dialog";
import AdminAssessmentForm from "./admin-form";
import VersionList from "./version-list";
import { visibleResource, assessmentBankStatus, hasAdminAccess, rows } from "@/lib/admin-operations";
import { documentAssessmentCreation } from "../admin-navigation";

export default async function OnlineAssessmentAdmin() {
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  const versions = assessmentVersions(viewer).map(row => ({
    reviewOnly: !["super","administrator"].includes(viewer.role) && row.author!==viewer.id,
    id: String(row.id), title: String(row.title), version: Number(row.version),
    published: row.published_at != null, hidden: Boolean(Number(row.hidden)),
    track: row.track === "digital" ? "Năng lực số" : "Nghề nghiệp", state: String(row.state),
  }));
  const documents = rows(`SELECT b.author, b.id, b.title, b.version, b.track, b.published_at, ${assessmentBankStatus} AS status
    FROM ops_banks b WHERE ${visibleResource(viewer,"banks","b.id")} ORDER BY b.rowid DESC`).map(row => ({
    id: String(row.id), title: String(row.title), version: Number(row.version), document: true, reviewOnly: !["super","administrator"].includes(viewer.role) && row.author!==viewer.id,
    published: row.published_at != null, hidden: false, track: row.track === "digital" ? "Năng lực số" : "Nghề nghiệp",
    state: row.published_at ? "public" : String(row.status),
  }));
  const bank = [...documents, ...versions];
  return <>
    <header className="version-heading">
      <h1 className="definition-title">Ngân hàng bộ đề</h1>
      <div className="assessment-admin-links">
        <Link className="festival-button outlined admin-button-refined" href={`${onlineAdminPath}/ngan-hang`}>
          <ListChecks size={17} aria-hidden />Ngân hàng câu hỏi
        </Link>
        <RowDetailsDialog title="Tạo bộ đề mẫu" label="Tạo bộ đề mẫu" showText icon={<Plus size={17} aria-hidden />}>
          <AdminAssessmentForm operation="sample" label="Lưu">
            <label className="ops-field">Chọn bộ đề mẫu
              <select name="track" required>
                {assessmentDemos.map(sample => <option key={sample.track} value={sample.track}>
                  {sample.track === "digital" ? "Năng lực số" : "Nghề nghiệp nền tảng"} · {sample.questions.length} câu
                </option>)}
              </select>
            </label>
            <label className="ops-field">Tên bộ đề
              <input name="title" maxLength={160} placeholder="Để trống để dùng tên mẫu" />
            </label>

            <ProgramUnitField viewer={viewer}/>
          </AdminAssessmentForm>
        </RowDetailsDialog>
        <Link className="festival-button filled admin-button-refined" href={documentAssessmentCreation.href}>
          <Plus size={17} aria-hidden />Tạo bộ đề tài liệu
        </Link>
      </div>
    </header>
    {bank.length ? <section className="ops-block version-panel" aria-label="Bộ đề và phiên bản">
      <VersionList versions={bank} base={onlineAdminPath} canDelete={hasAdminAccess(viewer)} />
    </section> : <section className="ops-block version-empty">
      <span className="version-icon"><Files size={30} strokeWidth={1.7} aria-hidden /></span>
      <h2>Chưa có bộ đề</h2>

    </section>}
  </>;
}

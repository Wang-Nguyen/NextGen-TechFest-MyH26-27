import AdminBackLink from "../../admin-back-link";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardCheck, Download, Plus } from "lucide-react";
import { adminPath } from "@/lib/admin-path";
import { visibleResource, assessmentBankStatus, hasAdminAccess, rows } from "@/lib/admin-operations";
import { readAssessmentMcq } from "@/lib/assessment-mcq";
import { assessmentAdmin, onlineAdminPath } from "../access";
import OperationForm from "../../operation-form";
import { Trash2 } from "lucide-react";

export default async function DocumentBank() {
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  const documents = rows(`SELECT b.author,b.id,b.title,b.track,b.version,b.questions,b.published_at,
    CASE WHEN b.document IS NULL THEN 0 ELSE 1 END AS pdf, k.bank_id, ${assessmentBankStatus} AS status
    FROM ops_banks b LEFT JOIN ops_bank_answer_keys k ON k.bank_id=b.id WHERE ${visibleResource(viewer,"banks","b.id")} ORDER BY b.rowid DESC`);
  return <>
    <header className="version-heading">
      <div className="assessment-page-heading">
        <AdminBackLink href={onlineAdminPath} destination="ngân hàng bộ đề" />
        <h1 className="definition-title">Ngân hàng câu hỏi</h1>
      </div>
      <Link href={`${adminPath}/bai-danh-gia/tao`} className="festival-button filled admin-button-refined"><Plus size={16} aria-hidden />Tạo đề tài liệu</Link>
    </header>
    <section className="ops-block bank-panel">
      <div className="bank-heading"><h2>Bộ đề từ tài liệu <span>{documents.length}</span></h2></div>

      {documents.length ? <div className="table-scroll"><table className="review-table">
        <thead><tr><th>STT</th><th>Tên bộ đề</th><th>Loại bài</th><th>Nội dung</th><th>Đáp án</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>{documents.map((item, index) => {
          const count = readAssessmentMcq(String(item.questions))?.length;
          const href = `${onlineAdminPath}/ngan-hang/${item.id}`;
          return <tr key={item.id}>
            <td>{index + 1}</td>
            <td><Link href={href} className="review-name">{item.title}<small>Phiên bản {item.version}</small></Link></td>
            <td>{item.track === "digital" ? "Năng lực số" : "Nghề nghiệp"}</td>
            <td>{count ? `${count} câu` : Number(item.pdf) ? "PDF" : "Văn bản"}</td>
            <td>{item.bank_id ? "Đã có" : "Cần bổ sung"}</td>
            <td><span className="version-state" data-state={item.status === "approved" ? "published" : "draft"}>
              {item.published_at ? "Đang công bố" : item.status === "approved" ? "Đã duyệt" : "Chờ duyệt"}</span></td>
            <td><div className="review-icons">
              {Boolean(Number(item.pdf)) && <a href={`${adminPath}/bai-danh-gia/${item.id}/tai-ve`} aria-label="Tải PDF" title="Tải PDF"><Download size={18} aria-hidden /></a>}
              <Link href={href} title="Xem đề và thiết lập tự chấm" aria-label="Xem đề và thiết lập tự chấm"><ClipboardCheck size={18} aria-hidden /></Link>
              {hasAdminAccess(viewer) && (["super","administrator"].includes(viewer.role) || item.author===viewer.id) && <OperationForm iconOnly operation="bank-delete" module="tests" record={String(item.id)} label="Xóa đề tài liệu"
                buttonIcon={<Trash2 size={18} aria-hidden />} buttonTone="danger"
                confirmation={{ actionLabel: "Xóa đề", message: `Xóa vĩnh viễn “${item.title}” cùng tài liệu và đáp án? Các bản trực tuyến đã tạo vẫn được giữ.` }} />}
            </div></td>
          </tr>;
        })}</tbody>
      </table></div> : <p className="definition-empty">Chưa có đề tài liệu.</p>}
    </section>
  </>;
}

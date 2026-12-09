import { ArrowLeft, Trophy } from "lucide-react";
import Link from "next/link";
import { publicResults } from "@/lib/admin-operations";
import { InteriorHero, SectionTitle } from "../../festival-ui";

export const metadata={title:"Kết quả cuộc thi"};
export const dynamic="force-dynamic";

export default function Results() {
  const results=publicResults();
  return <main className="festival-page" data-theme="contest">
    <InteriorHero category="Kết quả cuộc thi" title="Kết quả cuộc thi"
      description="Tra cứu kết quả theo mã hồ sơ. Xếp hạng còn tạm thời khi hạng mục đang nhận bài hoặc còn kết quả chưa công bố.">
      <Link href="/cuoc-thi" className="festival-button outlined"><ArrowLeft size={17} aria-hidden="true" /> Xem các hạng mục dự thi</Link>
    </InteriorHero>
    <section className="section container" aria-label="Kết quả đã công bố">{results.length ? <div className="tile table-surface results-table">
      <div className="table-scroll" role="region" tabIndex={0} aria-label="Bảng kết quả đã công bố"><table>
        <thead><tr>{["Hạng mục","Xếp hạng","Mã hồ sơ","Điểm","Chung kết"].map(name=><th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{results.map(r=><tr key={r.alias}><td>{r.title}</td><td>{r.rank}{r.provisional ? " (tạm thời)" : ""}</td><td>{r.alias}</td><td>{r.result}</td><td>{r.finalist ? "Được chọn" : "—"}</td></tr>)}</tbody>
      </table></div></div> : <div className="tile results-empty">
        <span className="icon-box"><Trophy size={21} aria-hidden="true" /></span>
        <SectionTitle title="Chưa có kết quả" text="Kết quả sẽ xuất hiện sau khi Ban tổ chức công bố." />
      </div>}</section>
  </main>;
}

import { publicResults } from "@/lib/admin-operations";
import { InteriorHero } from "../../festival-ui";

export const metadata={title:"Kết quả cuộc thi"};
export const dynamic="force-dynamic";

export default function Results() {
  const results=publicResults();
  return <main><InteriorHero category="Kết quả cuộc thi" title="Kết quả cuộc thi" description="Chỉ các kết quả đã được duyệt và công bố mới xuất hiện. Kết quả công khai dùng mã hồ sơ." />
    <section className="section container">{results.length ? <div className="surface table-surface">
      <div className="table-scroll" role="region" tabIndex={0} aria-label="Bảng kết quả đã công bố"><table>
        <thead><tr>{["Hạng mục","Xếp hạng","Mã hồ sơ","Điểm","Chung kết"].map(name=><th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{results.map(r=><tr key={r.alias}><td>{r.title}</td><td>{r.rank}</td><td>{r.alias}</td><td>{r.result}</td><td>{r.finalist ? "Được chọn" : "—"}</td></tr>)}</tbody>
      </table></div></div> : <p>Chưa có kết quả được công bố.</p>}</section>
  </main>;
}

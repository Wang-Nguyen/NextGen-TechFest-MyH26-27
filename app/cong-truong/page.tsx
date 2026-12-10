import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { InteriorHero, SectionTitle } from "../festival-ui";

export const metadata = { title: "Trường THPT" };

const tasks = [
  ["Chuẩn bị đăng ký đoàn", "Thống nhất người đại diện của trường và chọn điểm tham gia phù hợp."],
  ["Phối hợp phân nhóm", "Chuẩn bị danh sách lớp và phương án luân chuyển qua ba cụm trải nghiệm theo lịch được công bố."],
  ["Đối soát tiến độ", "Theo dõi số học sinh đã check-in và hoàn thành từng bài đánh giá qua kênh dành cho trường khi được cấp quyền."],
] as const;

export default function Schools() {
  return <main className="festival-page" data-theme="school">
    <InteriorHero category="Trường THPT" title="Dành cho giáo viên và nhà trường" description="Chuẩn bị đăng ký đoàn, phân nhóm học sinh và đối soát tiến độ hai bài đánh giá tại ngày hội." image="team" hideImageOnMobile>
      <Link href="#quy-trinh-truong" className="festival-button filled">Xem quy trình <ArrowDown size={17} aria-hidden="true" /></Link>
    </InteriorHero>
    <section className="section container" id="quy-trinh-truong"><SectionTitle title="Quy trình phối hợp với nhà trường" />
      <ol className="journey">{tasks.map(([name, text], index) => <li key={name}>
        <span className="step-number" aria-hidden="true">{index + 1}</span><h3>{name}</h3><p>{text}</p>
      </li>)}</ol>
      <div className="section-actions"><Link className="text-link" href="/ngay-hoi#lich">
        Xem lịch và điểm tổ chức <ArrowUpRight size={17} aria-hidden="true" />
      </Link></div>
    </section>
  </main>;
}

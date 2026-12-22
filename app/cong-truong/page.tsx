import { publicSeo } from "@/lib/public-seo";
import { ArrowDown, ClipboardList, School, UsersRound } from "lucide-react";
import Link from "next/link";
import PageNews from "../page-news";
import { pageNews } from "@/lib/admin-operations";
import { schoolSection } from "@/lib/festival";
import { InteriorHero, SectionTitle } from "../festival-ui";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: schoolSection.label, ...publicSeo("/cong-truong",schoolSection.label) }; }

const tasks = [
  [School, "Chuẩn bị đăng ký đoàn", "Thống nhất người đại diện của trường và chọn điểm tham gia phù hợp."],
  [UsersRound, "Phối hợp phân nhóm", "Chuẩn bị danh sách lớp và phương án luân chuyển qua ba cụm trải nghiệm theo lịch được công bố."],
  [ClipboardList, "Đối soát tiến độ", "Theo dõi số học sinh đã check-in và hoàn thành từng bài đánh giá qua kênh dành cho trường khi được cấp quyền."],
] as const;

export default function Schools() {
  return <main className="festival-page" data-theme="school">
    <InteriorHero category={schoolSection.label} title="Dành cho giáo viên và nhà trường" description="Chuẩn bị đăng ký đoàn, phân nhóm học sinh và đối soát tiến độ hai bài đánh giá tại ngày hội." image="team">
      <Link href="#quy-trinh-truong" className="festival-button filled">Xem quy trình <ArrowDown size={17} aria-hidden="true" /></Link>
    </InteriorHero>
    <PageNews news={pageNews(schoolSection.href)} />
    <section className="section container" id="quy-trinh-truong"><SectionTitle title="Quy trình phối hợp với nhà trường" />
      <div className="card-grid three school-tasks">{tasks.map(([Icon, name, text]) => <article key={name} className="tile"><span className="icon-box"><Icon aria-hidden="true" /></span><h3>{name}</h3><p>{text}</p></article>)}</div>
    </section>
  </main>;
}

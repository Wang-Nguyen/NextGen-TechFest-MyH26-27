import { ArrowDown, ArrowUpRight, LockKeyhole } from "lucide-react";
import { AssessmentCards, InteriorHero, SectionTitle } from "../festival-ui";
import Link from "next/link";
import { publishedAssessments } from "@/lib/admin-operations";

export const metadata = { title: "Đánh giá năng lực" };
export const dynamic = "force-dynamic";

export default function Assessments() {
  return <main className="festival-page" data-theme="assessment">
    <InteriorHero category="Đánh giá năng lực" title="Khám phá năng lực của chính bạn" description="Tìm hiểu năng lực số và sở thích nghề nghiệp qua hai bài đánh giá. Học sinh đã check-in có thể nhận hồ sơ kết quả riêng tư." image="ai">
      <Link href="#bai-danh-gia" className="festival-button filled">Xem các bài đánh giá <ArrowDown size={17} aria-hidden="true" /></Link>
    </InteriorHero>
    <section id="bai-danh-gia" className="section container"><SectionTitle title="Hai bài đánh giá, một hồ sơ năng lực" text="Ban tổ chức hướng dẫn thực hiện các bài đánh giá tại điểm ngày hội. Kết quả được cập nhật trong hồ sơ cá nhân sau khi phát hành." /><AssessmentCards published={publishedAssessments()} /></section>
    <section className="section tint"><div className="container">
      <div className="festival-callout">
        <span className="icon-box"><LockKeyhole size={22} aria-hidden="true" /></span>
        <SectionTitle title="Tiến độ và kết quả cá nhân" text="Hai bài đánh giá có trạng thái riêng. Phiếu giấy sẽ được tính sau khi nhập dữ liệu. Bạn có thể xem kết quả trong hồ sơ cá nhân khi được cấp quyền." />
        <Link href="/tai-khoan" className="festival-button outlined">Đến hồ sơ cá nhân <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
    </div></section>
  </main>;
}

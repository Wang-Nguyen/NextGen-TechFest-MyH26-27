import Experiences from "../trai-nghiem/catalog";
import { currentParticipant } from "@/lib/participant-access";
import { publicSeo } from "@/lib/public-seo";
import { ArrowDown, UserRound } from "lucide-react";
import { AssessmentCards } from "../festival-ui";
import Image from "next/image";
import { JourneyHeader, JourneyFaq } from "../journey";
import Link from "next/link";
import { publishedAssessments } from "@/lib/admin-operations";
import { onlineAssessmentCatalog } from "@/lib/assessment-store";

export function generateMetadata() { return { title: "Đánh giá năng lực", ...publicSeo("/danh-gia","Đánh giá năng lực") }; }
export const dynamic = "force-dynamic";

const benefits = [
  ["Hiểu rõ điểm mạnh", "Nhận ra những kỹ năng bạn đã làm tốt."],
  ["Khám phá kỹ năng", "Xác định kỹ năng số cần luyện tập thêm."],
  ["Gợi ý nghề nghiệp", "Đối chiếu sở thích với các nhóm nghề."],
  ["Định hướng tương lai", "Chọn hoạt động phù hợp để trải nghiệm."],
];

export default async function Assessments() {
  const published = publishedAssessments();
  const online = onlineAssessmentCatalog();
  return <main className="festival-page assessment-landing" data-theme="assessment">
    <div className="journey-sky">
      <JourneyHeader label="Đánh giá năng lực" title="Hiểu mình hơn – Đi xa hơn"
        description="Khám phá năng lực số và định hướng nghề nghiệp qua các bài đánh giá của TechFest.">
        <Link href="#bai-danh-gia" className="festival-button filled">Chọn bài <ArrowDown size={17} aria-hidden /></Link>
        <Link href="/tai-khoan#hanh-trinh-danh-gia" className="festival-button outlined"><UserRound size={17} aria-hidden />Hồ sơ</Link>
      </JourneyHeader>
      <section id="bai-danh-gia" className="container journey-tests" aria-label="Các bài đánh giá">
        <AssessmentCards published={published} online={online} showSearch={published.length + online.length > 0}
          heading={<h2 className="journey-list-title">Các bài đánh giá</h2>} />
      </section>
    </div>
    <Experiences assessments user={await currentParticipant()} />
    <section className="container journey-benefits">
      <h2>Bạn nhận được gì?</h2>
      <div>{benefits.map(([title,text],i) => <article key={title}>
        <Image src={`/techfest/journey/benefit${i}.webp`} alt="" width={100} height={100} unoptimized />
        <h3>{title}</h3><p>{text}</p>
      </article>)}</div>
    </section>
    <section className="container journey-steps">
      <h2>Hướng dẫn thực hiện</h2>
      <ol>
        <li><h3>Chọn bài đánh giá</h3><p>Chọn chủ đề bạn quan tâm.</p></li>
        <li><h3>Hoàn thành bài</h3><p>Làm theo hướng dẫn và nộp bài.</p></li>
        <li><h3>Xem kết quả</h3><p>Mở hồ sơ cá nhân sau khi Ban tổ chức công bố kết quả.</p></li>
      </ol>
    </section>
    <JourneyFaq />
  </main>;
}

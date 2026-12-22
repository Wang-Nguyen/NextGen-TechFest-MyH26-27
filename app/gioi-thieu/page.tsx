import { publicSeo } from "@/lib/public-seo";
import PageNews from "../page-news";
import { pageNews } from "@/lib/admin-operations";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { InteriorHero, SectionTitle, ZoneCards } from "../festival-ui";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: "Giới thiệu", ...publicSeo("/gioi-thieu","Giới thiệu") }; }

export default function About() {
  return <main className="festival-page">
    <InteriorHero category="Giới thiệu" title="Ngày hội công nghệ số và năng lực AI"
      description="NEXTGEN TECHFEST 2027 là chương trình trải nghiệm, thi tài và khám phá hướng nghề dành cho học sinh THPT."
      cover={{ src: "/techfest/techfest-stage-workshop.webp", alt: "Học sinh cùng thực hành tại khu trải nghiệm công nghệ" }}>
      <Link href="/ngay-hoi" className="festival-button filled">Khám phá ngày hội <ArrowRight size={18} aria-hidden="true" /></Link>
    </InteriorHero>
    <PageNews news={pageNews("/gioi-thieu")} />
    <section className="section container">
      <SectionTitle title="Học qua trải nghiệm thực hành" text="Học sinh thử các nhiệm vụ công nghệ, làm hai bài đánh giá cá nhân và tìm hiểu các hướng nghề cùng mentor." />
      <ZoneCards />
    </section>
    <section className="section tint"><div className="container">
      <div className="festival-callout">
        <SectionTitle title="Lịch và địa điểm" text="Theo dõi lịch tổ chức và thông tin của từng điểm do Ban tổ chức công bố." />
        <Link href="/ngay-hoi#lich" className="festival-button outlined">Xem lịch ngày hội <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
    </div></section>
  </main>;
}

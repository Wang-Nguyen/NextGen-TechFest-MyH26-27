import { publicSeo } from "@/lib/public-seo";
import PageNews from "../page-news";
import { pageNews } from "@/lib/admin-operations";
import { ArrowDown } from "lucide-react";
import Link from "next/link";
import { journey } from "@/lib/festival";
import { FaqList, InteriorHero, PageSections, ResourceLinks, SectionTitle } from "../festival-ui";
import "./guide.css";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: "Hướng dẫn", ...publicSeo("/huong-dan","Hướng dẫn") }; }

export default function Guide() {
  return <main className="festival-page" data-theme="guide">
    <InteriorHero category="Hướng dẫn" title="Chuẩn bị tham gia TechFest" description="Tìm cách đăng ký, kiểm tra lịch và làm quen với các hoạt động trước ngày hội." image="drone">
      <Link href="#cac-buoc" className="festival-button filled">Xem các bước tham gia <ArrowDown size={17} aria-hidden="true" /></Link>
    </InteriorHero>
    <PageNews news={pageNews("/huong-dan")} />
    <PageSections sections={[["cac-buoc", "Các bước tham gia"], ["tai-lieu", "Tài liệu"], ["faq", "Hỏi đáp"]]} />
    <section className="section container guide-steps" id="cac-buoc">
      <SectionTitle title="Năm bước dành cho học sinh" />
      <ol className="guide-journey" role="list">
        {journey.map(([title, detail], index) => <li key={title}>
          <span className="guide-step-number" aria-hidden="true">{index + 1}</span>
          <div>
            <h3>{title}</h3>
            <p>{detail}</p>
          </div>
        </li>)}
      </ol>
    </section>
    <section className="section container guide-resources" id="tai-lieu">
      <SectionTitle title="Tài liệu chuẩn bị" />
      <ResourceLinks />
    </section>
    <section id="faq" className="section tint"><div className="container festival-split"><SectionTitle title="Câu hỏi thường gặp" /><FaqList /></div></section>
  </main>;
}

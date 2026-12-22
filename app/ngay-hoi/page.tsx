import { publicSeo } from "@/lib/public-seo";
import { ArrowDown } from "lucide-react";
import Experiences from "../trai-nghiem/catalog";
import PageNews from "../page-news";
import { pageNews, publishedSites, registeredProgramIds } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { EventProgramList } from "../program-directories";
import { FaqList, InteriorHero, PageSections, SectionTitle } from "../festival-ui";

export function generateMetadata() { return { title: "Ngày hội", ...publicSeo("/ngay-hoi","Ngày hội") }; }
export const dynamic = "force-dynamic";

export default async function FestivalPage() {
  const published = publishedSites();
  const user=await currentParticipant();
  const registered = registeredProgramIds("events",user?.email);
  return <main className="festival-page" data-theme="event">
    <InteriorHero category="Ngày hội" title="Ngày hội công nghệ TechFest" description="Xem thời gian, địa điểm, chương trình và hướng dẫn đăng ký tại các điểm đã được Ban tổ chức công bố." image="event">
      <a className="festival-button filled" href="#lich">Tìm ngày hội gần bạn <ArrowDown size={17} aria-hidden="true" /></a>
    </InteriorHero>
    <PageNews news={pageNews("/ngay-hoi")} />
    <PageSections sections={[["lich", "Lịch và địa điểm"], ["trai-nghiem", "Trải nghiệm"], ["hoi-dap", "Hỏi đáp"]]} />
    <section id="lich" className="section container" aria-label="Lịch ngày hội" tabIndex={-1}>
      <EventProgramList heading={<SectionTitle title="Lịch ngày hội" />} sites={published} registered={registered} />
    </section>
    <div id="trai-nghiem"><Experiences user={user}/></div>
    <section className="section tint" id="hoi-dap"><div className="container faq-section"><SectionTitle title="Câu hỏi khi tham gia ngày hội" /><FaqList /></div></section>
  </main>;
}

import { ArrowDown } from "lucide-react";
import { publishedSites, registeredProgramIds } from "@/lib/admin-operations";
import { festivalEntryPath } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { editorialData, eventRegistrationDeadline } from "@/lib/program-editorial";
import { ProgramCard, programDate } from "../program-public";
import { FaqList, InteriorHero, PageSections, SectionTitle, ZoneCards } from "../festival-ui";

export const metadata = { title: "Ngày hội" };
export const dynamic = "force-dynamic";

export default async function FestivalPage() {
  const published = publishedSites();
  const registered = registeredProgramIds("events", (await currentParticipant())?.email);
  return <main className="festival-page" data-theme="event">
    <InteriorHero category="Ngày hội" title="Ngày hội công nghệ TechFest" description="Xem thời gian, địa điểm, chương trình và hướng dẫn đăng ký tại các điểm đã được Ban tổ chức công bố." image="event">
      <a className="festival-button filled" href="#lich">Tìm ngày hội gần bạn <ArrowDown size={17} aria-hidden="true" /></a>
    </InteriorHero>
    <PageSections sections={[["lich", "Lịch và địa điểm"], ["trai-nghiem", "Trải nghiệm"], ["hoi-dap", "Hỏi đáp"]]} />
    <section id="lich" className="section container" aria-label="Lịch ngày hội" tabIndex={-1}>
      <SectionTitle title="Lịch ngày hội" />
      {published.length ? <div className="card-grid program-card-grid">{published.map(site=>{
        const info = editorialData(site.details);
        const day = String(site.day);
        const dates = info.endDay && info.endDay !== day ? `${programDate(day)} – ${programDate(info.endDay)}` : programDate(day);
        return <ProgramCard key={site.id} href={`/ngay-hoi/${site.id}`} image="event"
          title={String(site.label)} time={dates} venue={String(site.venue)} info={info} ended={Boolean(site.ended_at)}
          registrationCount={Number(site.registration_count)} capacity={Number(site.capacity)} registered={registered.has(String(site.id))}
          registrationHref={festivalEntryPath(String(site.id))} registrationDeadline={eventRegistrationDeadline(day, info.endDay)} />;
      })}</div> : <p className="tile">Chưa có ngày hội nào được công bố. Lịch và địa điểm sẽ xuất hiện tại đây sau khi Ban tổ chức xác nhận.</p>}
    </section>
    <section className="section container" id="trai-nghiem"><SectionTitle title="Ba cụm trải nghiệm" /><ZoneCards /></section>
    <section className="section tint" id="hoi-dap"><div className="container faq-section"><SectionTitle title="Câu hỏi khi tham gia ngày hội" /><FaqList /></div></section>
  </main>;
}

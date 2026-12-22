import { publicSeo } from "@/lib/public-seo";
import { campaignActive, defaults } from "@/lib/site-options";
import { siteSettings } from "@/lib/admin-operations";
import { articleLibraryImagePath } from "@/lib/article-document";
import NewsRows from "./news-rows";
import Experiences from "./trai-nghiem/catalog";
import PageNews from "./page-news";
import { categoryPage } from "@/lib/page-categories";
import { NewsCategories } from "./site-news";
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, Compass, School, Trophy } from "lucide-react";
import Link from "next/link";
import { articleCategories, pageNews, publishedAssessments, publishedContent, publishedSites, publishedTracks, registeredProgramIds } from "@/lib/admin-operations";
import { articleExcerpt } from "@/lib/article-document";
import { articlePublicPath } from "@/lib/article-editorial";
import { guides, schoolSection, zones } from "@/lib/festival";
import { currentParticipant } from "@/lib/participant-access";
import { AssessmentCards, FaqList, SectionTitle } from "./festival-ui";
import { ContestProgramList, EventProgramList } from "./program-directories";
import HomeBanner from "./home-banner";
import "./festival-home.css";

export function generateMetadata() { return publicSeo("/","NextGen TechFest 2027"); }
export const dynamic = "force-dynamic";

const announcementDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const participation = [
  {
    icon: CalendarDays, theme: "day", title: "Ngày hội", audience: "Dành cho học sinh THPT",
    details: ["Khám phá ba cụm trải nghiệm công nghệ", "Thực hành AI, Robotics và sáng tạo số", "Làm hai bài đánh giá năng lực"],
    href: "/ngay-hoi#lich", action: "Xem lịch ngày hội",
  },
  {
    icon: Trophy, theme: "contest", title: "Cuộc thi", audience: "Cá nhân hoặc theo đội",
    details: ["Chọn hạng mục phù hợp với sở thích", "Xem thể lệ, tiêu chí chấm và hạn nộp", "Chuẩn bị hồ sơ theo yêu cầu từng hạng mục"],
    href: "/cuoc-thi", action: "Chọn hạng mục thi",
  },
  {
    icon: School, theme: "school", title: "Đoàn trường", audience: "Dành cho giáo viên và đại diện trường",
    details: ["Xem hướng dẫn đăng ký đoàn", "Chuẩn bị danh sách và phương án phân nhóm", "Tìm hiểu quy trình check-in và đối soát"],
    href: schoolSection.href, action: "Đến trang Trường học",
  },
] as const;

export default async function Home() {
  const {options}=siteSettings();
  const campaign=campaignActive(options)?options:defaults;
  const events = publishedSites();
  const contests = publishedTracks();
  const assessments = publishedAssessments();
  const participant = await currentParticipant();
  const figures = [
    [events.length, "Ngày hội đã công bố"],
    [contests.length, "Hạng mục đã công bố"],
    [zones.length, "Cụm trải nghiệm"],
    [assessments.length, "Bài đánh giá năng lực"],
  ] as const;
  const news = pageNews("/");
  const pinned = new Set(news?.items.map(item => item.id));
  const announcements = publishedContent({ home: true }).filter(item => !pinned.has(item.id)).slice(0, 3);
  const categories = announcements.length ? [] : articleCategories().filter(category => !categoryPage(category.name)).slice(0, 6);
  const resources = announcements.length ? announcements.map(notice => ({
    href: articlePublicPath(notice.id, notice.slug),
    label: (Number(notice.featured) ? "Nổi bật · " : "") + announcementDate.format(Number(notice.published_at)),
    title: notice.title,
    description: String(notice.excerpt || articleExcerpt(String(notice.body ?? ""))),
  })) : guides.map(guide => ({
    href: guide.href, label: guide.category, title: guide.title, description: guide.description,
  }));

  return <main className="festival-home">
    <section className="home-stage" aria-labelledby="techfest-title">
      <div className="container home-stage-inner">
        <div className="home-stage-copy" data-parallax-copy>
          <p className="home-stage-label">Ngày hội trải nghiệm công nghệ</p>
          <h1 id="techfest-title"><span>NEXTGEN</span>{" "}<span>TECHFEST <b>2027</b></span></h1>
          <p className="home-stage-description">{campaign.intro}</p>
          <div className="action-row">
            <Link href={campaign.destination} className="festival-button stage-primary">{campaign.cta} <ArrowUpRight size={18} aria-hidden="true" /></Link>
            <Link href="/cuoc-thi" className="festival-button stage-secondary">Khám phá cuộc thi <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </div>
        <HomeBanner key={campaign.banner} custom={campaign.banner?{src:articleLibraryImagePath+campaign.banner,alt:campaign.alt}:undefined}/>
      </div>
    </section>

    {campaign.video && <section className="container home-broadcast">
      <h2>{campaign.streamTitle}</h2>
      <details><summary>Xem video trên YouTube</summary>
        <iframe loading="lazy" title={campaign.streamTitle} src={"https://www.youtube-nocookie.com/embed/"+campaign.video} allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>
      </details>
    </section>}
    <nav className="home-section-nav" aria-label="Nội dung trên trang chủ"><div className="container">
      <a href="#tham-gia">Cách tham gia <ArrowDown size={15} aria-hidden="true" /></a>
      <a href="#trai-nghiem">Trải nghiệm <ArrowDown size={15} aria-hidden="true" /></a>
      <a href="#lich-techfest">Lịch ngày hội <ArrowDown size={15} aria-hidden="true" /></a>
      <a href="#hang-muc-noi-bat">Cuộc thi <ArrowDown size={15} aria-hidden="true" /></a>
    </div></nav>

    <div className="home-facts">
      <dl className="container">{figures.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>

    <section id="tham-gia" className="section home-participation">
      <div className="container">
        <SectionTitle title="Chọn cách tham gia TechFest" />
        <div className="home-entry-grid">{participation.map(({ icon: Icon, theme, title, audience, details, href, action }) =>
          <article className="home-entry" data-theme={theme} key={title}>
            <div className="home-entry-heading">
              <Icon size={24} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{audience}</p>
            </div>
            <ul className="home-entry-details" role="list">
              {details.map(item => <li key={item}><Check size={17} aria-hidden="true" /><span>{item}</span></li>)}
            </ul>
            <Link href={href} className="festival-button home-entry-action">{action} <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </article>)}</div>
      </div>
    </section>

    <section id="trai-nghiem" className="section home-experiences">
      <div className="container">
        <div className="home-section-head">
          <SectionTitle label="Trải nghiệm công nghệ" title="Ba cụm trải nghiệm tại TechFest" />
          <Link className="home-section-link" href="/ngay-hoi#lich">Chương trình ngày hội <ArrowUpRight size={18} aria-hidden="true" /></Link>
        </div>
        <div className="experience-map">
          <div className="experience-hub" aria-hidden="true"><span>NEXTGEN<strong>TECHFEST</strong></span></div>
          <ol className="experience-branches" role="list">
            {zones.map(zone => <li className={`experience-branch experience-branch-${zone.letter.toLowerCase()}`} key={zone.letter}>
              <div className="experience-branch-copy">
                <p className="experience-branch-label">Cụm {zone.letter}<span>{zone.subtitle}</span></p>
                <h3>{zone.title}</h3>
                <p className="experience-branch-description">{zone.description}</p>
              </div>
            </li>)}
          </ol>
        </div>
      </div>
    </section>

    <PageNews news={news} />
    <Experiences user={participant} compact />

    <section id="lich-techfest" className="section home-calendar">
      <div className="container">
        <EventProgramList sites={events} registered={registeredProgramIds("events", participant?.email)} showSearch={false} heading={<>
          <SectionTitle title="Lịch ngày hội" />
          <Link className="home-section-link" href="/ngay-hoi#lich">Xem toàn bộ lịch ngày hội <ArrowUpRight size={18} aria-hidden="true" /></Link>
        </>} />
      </div>
    </section>

    <section id="hang-muc-noi-bat" className="section home-contests">
      <div className="container">
        <ContestProgramList tracks={contests} registered={registeredProgramIds("contests", participant?.email)} showSearch={false} heading={<>
          <SectionTitle title="Hạng mục dự thi" />
          <Link className="home-section-link" href="/cuoc-thi">Tất cả hạng mục <ArrowUpRight size={18} aria-hidden="true" /></Link>
        </>} />
      </div>
    </section>

    <section className="section home-assessment"><div className="container">
      <AssessmentCards published={assessments} showSearch={false} heading={<>
        <SectionTitle title="Đánh giá năng lực" />
        <Link className="home-section-link" href="/danh-gia">Tìm hiểu đánh giá <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </>} />
    </div></section>

    <section className="section container home-resources" id="tin-tuc">
      <div className="home-section-head">
        <SectionTitle label={announcements.length ? "Thông báo chính thức" : "Tài liệu tham gia"} title={announcements.length ? "Tin tức" : "Tin tức và tài liệu"} />
        <Link className="home-section-link" href="/tin-tuc">Tin tức và tài liệu <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </div>
      {!announcements.length && <NewsCategories categories={categories} />}
      <div className="home-resources-grid">
        <div className="home-resource-list"><NewsRows items={resources} /></div>
        <aside className="home-audience" aria-label="Dành cho nhà trường">
          <h3>Đồng hành cùng học sinh</h3>
          <Link href="/cong-truong"><School size={22} aria-hidden="true" /><span>Hướng dẫn cho nhà trường</span><ArrowUpRight size={17} aria-hidden="true" /></Link>
        </aside>
      </div>
    </section>

    <section className="section home-faq"><div className="container">
      <div className="home-section-head"><SectionTitle label="Hỗ trợ" title="Câu hỏi thường gặp" /><Link className="home-section-link" href="/huong-dan">Xem hướng dẫn <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
      <FaqList />
    </div></section>

    <section className="home-join"><div className="container">
      <div><h2>Tham gia NEXTGEN TECHFEST 2027</h2><p>Chọn cách bạn muốn tham gia chương trình.</p></div>
      <div className="action-row"><Link className="festival-button filled" href="/ngay-hoi#lich"><Compass size={18} aria-hidden="true" /> Xem lịch ngày hội</Link>
        <Link className="festival-button outlined" href="/dang-ky-du-thi"><Trophy size={18} aria-hidden="true" /> Đăng ký dự thi</Link></div>
    </div></section>
  </main>;
}

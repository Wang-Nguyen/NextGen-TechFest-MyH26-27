import { publicSeo } from "@/lib/public-seo";
import { campaignActive, defaults } from "@/lib/site-options";
import { siteSettings } from "@/lib/admin-operations";
import { articleLibraryImagePath } from "@/lib/article-document";
import Image from "next/image";
import NewsRows from "./news-rows";
import Experiences from "./trai-nghiem/catalog";
import PageNews from "./page-news";
import { categoryPage } from "@/lib/page-categories";
import { NewsCategories } from "./site-news";
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Compass, School, Trophy, UsersRound } from "lucide-react";
import Link from "next/link";
import { articleCategories, pageNews, publishedAssessments, publishedContent, publishedSites, publishedTracks, registeredProgramIds } from "@/lib/admin-operations";
import { articleExcerpt } from "@/lib/article-document";
import { articlePublicPath } from "@/lib/article-editorial";
import { guides, journey, schoolSection, zones } from "@/lib/festival";
import { currentParticipant } from "@/lib/participant-access";
import { AssessmentCards, FaqList, SectionTitle } from "./festival-ui";
import { ContestProgramList, EventProgramList } from "./program-directories";
import HomeBanner from "./home-banner";
import { Steps } from "./home-interactive";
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
    [events.length, "Ngày hội vòng loại"],
    [contests.length, "Hạng mục đã công bố"],
    [String(zones.length).padStart(2, "0"), "Cụm trải nghiệm"],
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
          <h1 id="techfest-title">
            <span className="home-stage-visually-hidden">NEXTGEN TECHFEST 2027</span>
            <Image className="home-stage-title" src="/techfest/home/title.webp" alt="" width={1080} height={577} priority />
          </h1>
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

    <div className="home-facts">
      <dl className="container">{figures.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>

    <section id="trai-nghiem" className="section home-experiences">
      <div className="container">
        <SectionTitle label="Khám phá TechFest" title="Ba cụm trải nghiệm" />
        <div className="home-zone-grid">
          {zones.map((zone, index) => <article className={`home-zone home-zone-${zone.letter.toLowerCase()}`} key={zone.letter}>
            <Image src={`/techfest/prototype/${zone.image}.webp`} alt="" width={720} height={410} />
            <div className="home-zone-copy">
              <p className="home-zone-label">Cụm {zone.letter}</p>
              <h3>{["AI & Năng lực số", "Robotics & Drone ảo", "Game & Đồ họa số"][index]}</h3>
              <p>{[
                "Thử viết câu lệnh cho AI và kiểm chứng thông tin tại Prompt Lab.",
                "Lập trình robot giao hàng và điều khiển drone ảo trong nhiệm vụ cứu hộ.",
                "Thiết kế poster, vẽ tranh số và tự tạo trò chơi đầu tiên của bạn.",
              ][index]}</p>
              <Link href="/ngay-hoi#trai-nghiem">Khám phá <ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
          </article>)}
        </div>
      </div>
    </section>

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

    <Experiences user={participant} compact />

    <section id="lich-techfest" className="section home-calendar">
      <div className="container">
        <EventProgramList sites={events} registered={registeredProgramIds("events", participant?.email)} showSearch={false} heading={<>
          <SectionTitle title="Lịch ngày hội" />
          <Link className="home-section-link" href="/ngay-hoi#lich">Xem toàn bộ lịch ngày hội <ArrowUpRight size={18} aria-hidden="true" /></Link>
        </>} />
      </div>
    </section>

    <section className="section home-assessment"><div className="container">
      <AssessmentCards published={assessments} showSearch={false} heading={<>
        <SectionTitle title="Đánh giá năng lực" text="Khám phá cách bạn sử dụng công nghệ và tìm hướng đi phù hợp với sở thích của mình." />
        <Link className="home-section-link" href="/danh-gia">Tìm hiểu đánh giá <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </>} />
    </div></section>

    <section id="hang-muc-noi-bat" className="section home-contests">
      <div className="container">
        <ContestProgramList tracks={contests} registered={registeredProgramIds("contests", participant?.email)} showSearch={false} heading={<>
          <SectionTitle title="Hạng mục dự thi" text="Bạn thích sáng tạo cùng AI hay lập trình robot trên đường đua? Chọn thử thách phù hợp với sở thích của bạn." />
          <Link className="home-section-link" href="/cuoc-thi">Tất cả hạng mục <ArrowUpRight size={18} aria-hidden="true" /></Link>
        </>} />
      </div>
    </section>

    <section className="section home-steps"><div className="container"><Steps steps={journey} /></div></section>

    <section className="section home-audience">
      <div className="container">
        <SectionTitle label="Cùng đồng hành" title="Nhà trường và phụ huynh" />
        <div className="home-audience-grid">
          <article><School size={26} aria-hidden="true" /><div><h3>Dành cho nhà trường</h3><p>Chuẩn bị danh sách và lên kế hoạch tham gia theo đoàn.</p><Link href={schoolSection.href}>Cổng trường <ArrowUpRight size={16} aria-hidden="true" /></Link></div></article>
          <article><UsersRound size={26} aria-hidden="true" /><div><h3>Dành cho phụ huynh</h3><p>Cùng con chọn hoạt động và theo dõi lịch ngày hội.</p><Link href="/huong-dan">Hướng dẫn phụ huynh <ArrowUpRight size={16} aria-hidden="true" /></Link></div></article>
        </div>
      </div>
    </section>

    <section className="home-news-area" aria-label="Tin tức và thông báo">
      <PageNews news={news} />
      <section className="section container home-resources" id="tin-tuc">
        <div className="home-section-head">
          <SectionTitle label={announcements.length ? "Thông báo chính thức" : "Tài liệu tham gia"} title={announcements.length ? "Thông tin mới" : "Tin tức và tài liệu"} />
          <Link className="home-section-link" href="/tin-tuc">Tin tức và tài liệu <ArrowUpRight size={18} aria-hidden="true" /></Link>
        </div>
        {!announcements.length && <NewsCategories categories={categories} />}
        <div className="home-resources-grid">
          <div className="home-resource-list"><NewsRows items={resources} /></div>
        </div>
      </section>
    </section>

    <section className="section home-faq"><div className="container">
      <div className="home-section-head"><SectionTitle label="Hỗ trợ" title="Câu hỏi thường gặp" /><Link className="home-section-link" href="/huong-dan">Xem hướng dẫn <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
      <FaqList />
    </div></section>

    <section className="home-join"><div className="container">
      <div><h2>Sẵn sàng khám phá khả năng của bạn?</h2><p>Thử công nghệ. Chạm năng lực. Kiến tạo tương lai.</p></div>
      <div className="action-row"><Link className="festival-button filled" href="/ngay-hoi#lich"><Compass size={18} aria-hidden="true" /> Xem lịch ngày hội</Link>
        <Link className="festival-button outlined" href="/dang-ky-du-thi"><Trophy size={18} aria-hidden="true" /> Đăng ký dự thi</Link></div>
    </div></section>
  </main>;
}

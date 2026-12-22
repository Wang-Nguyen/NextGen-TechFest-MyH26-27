import { publicSeo } from "@/lib/public-seo";
import { campaignActive, defaults } from "@/lib/site-options";
import { siteSettings } from "@/lib/admin-operations";
import { articleLibraryImagePath } from "@/lib/article-document";
import Image from "next/image";
import Experiences from "./trai-nghiem/catalog";
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Compass, School, Trophy } from "lucide-react";
import Link from "next/link";
import { pageNews, publishedAssessments, publishedContent, publishedSites, publishedTracks, registeredProgramIds } from "@/lib/admin-operations";
import { articleExcerpt } from "@/lib/article-document";
import { articlePublicPath } from "@/lib/article-editorial";
import { journey, schoolSection, zones } from "@/lib/festival";
import { currentParticipant } from "@/lib/participant-access";
import { AssessmentCards, FaqList, SectionTitle } from "./festival-ui";
import { ContestProgramList, EventProgramList } from "./program-directories";
import HomeBanner from "./home-banner";
import { onlineAssessmentCatalog } from "@/lib/assessment-store";
import { Steps } from "./home-interactive";
import "./festival-home.css";
import "./home-frame.css";

export function generateMetadata() { return publicSeo("/","NextGen TechFest 2027"); }
export const dynamic = "force-dynamic";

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
  const announcements = publishedContent({ home: true }).filter(item => !pinned.has(item.id)).slice(0, 6);
  const homeStories = [...(news?.items ?? []), ...announcements].slice(0, 6).map(item => ({
    href: articlePublicPath(item.id, item.slug),
    cover: item.cover_alt ? "/media-bai-viet/" + item.id : undefined,
    title: String(item.title ?? ""),
    description: String(item.excerpt || articleExcerpt(String(item.body ?? ""))),
  }));

  return <main id="home-top" className="festival-home">
    <section className="home-stage" aria-labelledby="techfest-title">
      <div className="container home-stage-inner">
        <div className="home-stage-copy" data-parallax-copy>
          <p className="home-stage-label">Ngày hội trải nghiệm công nghệ</p>
          <h1 id="techfest-title">
            <span className="home-stage-visually-hidden">NEXTGEN TECHFEST 2027</span>
            <Image className="home-stage-title" src="/techfest/home/title.svg" alt="" width={542} height={295} priority />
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
        <SectionTitle title="Ba cụm trải nghiệm" />
        <div className="home-zone-grid">
          <div className="home-zone-orbit" aria-hidden="true">
            <span>NEXTGEN<strong>TECHFEST</strong></span>
            {[["brain", "cpu"], ["scan", "bot"], ["gamepad", "mouse"]].map(pair =>
              <div key={pair[0]} className="orbit-track">
                {pair.map(name => <Image key={name} src={`/techfest/home/orbit-${name}.svg`} alt="" width={64} height={64} unoptimized />)}
              </div>)}
          </div>
          {zones.map((zone, index) => <article className={`home-zone home-zone-${zone.letter.toLowerCase()}`} key={zone.letter}>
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
        <EventProgramList sites={events} registered={registeredProgramIds("events", participant?.email)}
          showSearch={false} homeVariant limit={4} heading={<SectionTitle title="Lịch ngày hội" />} />
        <Link className="festival-button home-directory-cta" href="/ngay-hoi#lich">Xem tất cả</Link>
      </div>
    </section>

    <div className="frame-assessments"><section className="section home-assessment"><div className="container">
      <AssessmentCards home online={onlineAssessmentCatalog()} published={assessments} showSearch={false} heading={
        <SectionTitle title="Đánh giá năng lực" text="Khám phá cách bạn sử dụng công nghệ và tìm hướng đi phù hợp với sở thích của mình." />
      } />
    </div></section>

    <section id="hang-muc-noi-bat" className="section home-contests">
      <div className="container">
        <ContestProgramList tracks={contests} registered={registeredProgramIds("contests", participant?.email)} showSearch={false}
          heading={<SectionTitle title="Hạng mục dự thi" text="Bạn thích sáng tạo cùng AI hay lập trình robot trên đường đua? Chọn thử thách phù hợp với sở thích của bạn." />} />
      </div>
    </section>

    </div>
    <section className="section home-steps"><div className="container"><Steps steps={journey} /></div></section>

    <section className="section home-audience">
      <div className="container">
        <SectionTitle title="Nhà trường và phụ huynh" />
        <div className="home-audience-grid">
          <article><div><h3>Dành cho nhà trường</h3><p>Chuẩn bị danh sách và lên kế hoạch tham gia theo đoàn.</p><Link href={schoolSection.href}>Cổng trường <ArrowUpRight size={16} aria-hidden="true" /></Link></div></article>
          <article><div><h3>Dành cho phụ huynh</h3><p>Cùng con chọn hoạt động và theo dõi lịch ngày hội.</p><Link href="/huong-dan">Hướng dẫn phụ huynh <ArrowUpRight size={16} aria-hidden="true" /></Link></div></article>
        </div>
      </div>
    </section>

    <div className="home-news-faq">
      <section className="home-news-area" id="tin-tuc" aria-label="Tin tức">
        <div className="container">
          <div className="home-section-head">
            <SectionTitle title="Tin tức" />
          </div>
          {homeStories.length ? <div className="home-news-grid">
            {homeStories.map((story, index) => <article className="home-news-card" key={story.href}>
              <Link href={story.href} aria-label={story.title}>
                <Image unoptimized={!!story.cover} src={story.cover || `/techfest/home/news${index}.webp`} alt="" width={640} height={360} />
                <div><h3>{story.title}</h3><p>{story.description}</p></div>
              </Link>
            </article>)}
          </div> : <p className="home-news-empty">Chưa có tin tức được công bố.</p>}
          <Link className="festival-button home-directory-cta" href="/tin-tuc">Xem thêm</Link>
        </div>
      </section>

      <section id="hoi-dap" className="section home-faq"><div className="container">
        <SectionTitle title="Câu hỏi thường gặp" />
        <FaqList firstOpen />
      </div></section>
    </div>

    <section className="home-join">
      <div className="join-art" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      <div className="container">
      <div><span className="frame-badge">✕　NEXTGEN TECHFEST 2027</span><h2>Sẵn sàng khám phá khả năng của bạn?</h2><p>Thử công nghệ. Chạm năng lực. Kiến tạo tương lai.</p></div>
      <div className="action-row"><Link className="festival-button filled" href="/dang-ky-ngay-hoi"><Compass size={18} aria-hidden="true" /> Đăng ký ngày hội</Link></div>
    </div></section>
  </main>;
}

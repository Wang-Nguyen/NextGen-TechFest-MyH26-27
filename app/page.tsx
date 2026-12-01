import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, Compass, School, Trophy } from "lucide-react";
import Link from "next/link";
import { publishedContent, publishedSites, publishedTracks } from "@/lib/admin-operations";
import { assessments, guides, prototypeImages, zones } from "@/lib/festival";
import { editorialData } from "@/lib/program-editorial";
import { AssessmentCards, FaqList, PrototypeImage, SectionTitle } from "./festival-ui";
import { programDate, programDateTime } from "./program-public";
import HomeBanner from "./home-banner";
import HomeContestShowcase from "./home-contest-showcase";
import "./festival-home.css";

export const dynamic = "force-dynamic";

const announcementDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const localDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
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
    icon: School, theme: "school", title: "Đoàn trường", audience: "Dành cho giáo viên và đầu mối trường",
    details: ["Xem hướng dẫn đăng ký đoàn", "Chuẩn bị danh sách và phương án phân nhóm", "Tìm hiểu quy trình check-in và đối soát"],
    href: "/cong-truong", action: "Đến cổng trường THPT",
  },
] as const;

function eventDate(site: ReturnType<typeof publishedSites>[number]) {
  const { endDay } = editorialData(site.details);
  const start = programDate(String(site.day));
  return endDay && endDay !== site.day ? `${start} – ${programDate(endDay)}` : start;
}

export default function Home() {
  const events = publishedSites();
  const contests = publishedTracks();
  const figures = [
    [events.length, "Ngày hội đã công bố"],
    [contests.length, "Hạng mục đã công bố"],
    [zones.length, "Cụm trải nghiệm"],
    [assessments.length, "Bài đánh giá năng lực"],
  ] as const;
  const contestShowcase = contests.slice(0, 3).map(item => {
    const info = editorialData(item.details);
    return {
      title: String(item.title),
      description: info.summary,
      meta: [`Hạn nộp ${programDateTime.format(Number(item.deadline))}`, info.venue, item.ended_at && "Đã kết thúc"].filter(Boolean).join(" · "),
      href: `/cuoc-thi/${item.id}`,
      image: info.coverUrl || "/techfest/prototype/event.webp",
      imageAlt: info.coverUrl ? info.coverAlt : prototypeImages.event,
    };
  });
  const announcements = publishedContent().slice(0, 3);
  const resources = announcements.length ? announcements.map(notice => ({
    href: `/tin-tuc#thong-bao-${notice.id}`,
    label: announcementDate.format(Number(notice.published_at)),
    title: notice.title,
    description: notice.body,
  })) : guides.map(guide => ({
    href: guide.href, label: guide.category, title: guide.title, description: guide.description,
  }));
  const today = localDay.format(Date.now());
  const featuredDays = events.slice(0, 3);
  const nextEvent = events.filter(site => !site.ended_at && String(editorialData(site.details).endDay || site.day) >= today)
    .sort((left, right) => String(left.day).localeCompare(String(right.day)))[0];

  return <main className="festival-home">
    <section className="home-stage" aria-labelledby="techfest-title">
      <div className="container home-stage-inner">
        <div className="home-stage-copy" data-parallax-copy>
          <p className="home-stage-label">Ngày hội công nghệ dành cho học sinh THPT</p>
          <h1 id="techfest-title"><span>NEXTGEN</span>{" "}<span>TECHFEST <b>2027</b></span></h1>
          <p className="home-stage-description">Trực tiếp trải nghiệm AI, Robotics và sáng tạo số. Thi đấu cùng bạn bè và khám phá năng lực của chính mình.</p>
          <div className="action-row">
            <Link href="/ngay-hoi#lich" className="festival-button stage-primary">Xem lịch ngày hội <ArrowUpRight size={18} aria-hidden="true" /></Link>
            <Link href="/cuoc-thi" className="festival-button stage-secondary">Khám phá cuộc thi <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </div>
        <HomeBanner />
      </div>
      <div className="container home-stage-bottom">
        <Link href={nextEvent ? `/ngay-hoi/${nextEvent.id}` : "/ngay-hoi#lich"} className="home-featured-date">
          <CalendarDays size={23} aria-hidden="true" /><span>
            <small>{nextEvent ? "Ngày hội sắp tới" : "Lịch ngày hội"}</small>
            <strong>{nextEvent ? nextEvent.label : "Xem thông tin đã công bố"}</strong>
            {nextEvent && <span>{eventDate(nextEvent)}</span>}
          </span><ArrowUpRight size={19} aria-hidden="true" />
        </Link>
      </div>
    </section>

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

    <section id="lich-techfest" className="section home-calendar">
      <div className="container">
        <div className="home-section-head">
          <SectionTitle label="Lịch ngày hội" title="Tìm điểm tổ chức gần bạn" text={featuredDays.length ? "Xem thời gian, địa điểm và hướng dẫn tại từng điểm đã công bố." : undefined} />
          <Link className="home-section-link" href="/ngay-hoi#lich">Xem toàn bộ lịch ngày hội <ArrowUpRight size={18} aria-hidden="true" /></Link>
        </div>
        {featuredDays.length ? <div className="home-calendar-grid">
          <PrototypeImage name="event" caption="Ảnh minh họa ngày hội" className="home-calendar-photo" sizes="(max-width: 820px) 100vw, 620px" />
          <ul className="home-date-list">{featuredDays.map(site =>
            <li key={site.id}><Link href={`/ngay-hoi/${site.id}`}>
              <CalendarDays size={21} aria-hidden="true" /><span><strong>{site.label}</strong><small>{eventDate(site)}</small><small>{site.venue}</small>{site.ended_at && <small>Đã kết thúc</small>}</span><ArrowUpRight size={18} aria-hidden="true" />
            </Link></li>
          )}</ul>
        </div> : <p className="tile">Chưa có ngày hội nào được công bố.</p>}
      </div>
    </section>

    <section id="hang-muc-noi-bat" className="section home-contests">
      <div className="container">
        {contestShowcase.length ? <HomeContestShowcase entries={contestShowcase} /> : <>
          <SectionTitle title="Hạng mục dự thi" />
          <p className="tile">Chưa có hạng mục nào được công bố.</p>
        </>}
      </div>
    </section>

    <section className="section home-assessment"><div className="container home-assessment-grid">
      <div>
        <SectionTitle label="Đánh giá năng lực" title="Hiểu mình qua hai bài đánh giá" text="Tìm hiểu năng lực số và sở thích nghề nghiệp. Kết quả được cập nhật trong hồ sơ cá nhân sau khi phát hành." />
        <Link className="home-section-link" href="/danh-gia">Tìm hiểu đánh giá <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </div>
      <AssessmentCards />
    </div></section>

    <section className="section container home-resources">
      <div className="home-section-head">
        <SectionTitle label={announcements.length ? "Thông báo chính thức" : "Tài liệu tham gia"} title={announcements.length ? "Cập nhật từ Ban tổ chức" : "Chuẩn bị trước ngày hội"} />
        <Link className="home-section-link" href="/tin-tuc">Tin tức và tài liệu <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </div>
      <div className="home-resources-grid">
        <div className="home-resource-list">{resources.map(resource =>
          <article className="home-resource" key={resource.href}>
            <Link href={resource.href}>
              <div>
                <p className="home-resource-label">{resource.label}</p>
                <h3>{resource.title}</h3>
                <p className="home-notice-excerpt">{resource.description}</p>
              </div>
              <ArrowUpRight size={20} aria-hidden="true" />
            </Link>
          </article>)}</div>
        <aside className="home-audience" aria-label="Dành cho nhà trường">
          <h3>Đồng hành cùng học sinh</h3>
          <Link href="/cong-truong"><School size={22} aria-hidden="true" /><span>Hướng dẫn cho nhà trường</span><ArrowUpRight size={17} aria-hidden="true" /></Link>
        </aside>
      </div>
    </section>

    <section className="section home-faq"><div className="container home-faq-grid">
      <div><SectionTitle label="Hỗ trợ" title="Câu hỏi thường gặp" /><Link className="home-section-link" href="/huong-dan">Xem hướng dẫn <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
      <FaqList />
    </div></section>

    <section className="home-join"><div className="container">
      <div><h2>Tham gia NEXTGEN TECHFEST 2027</h2><p>Chọn cách bạn muốn tham gia chương trình.</p></div>
      <div className="action-row"><Link className="festival-button filled" href="/ngay-hoi#lich"><Compass size={18} aria-hidden="true" /> Xem lịch ngày hội</Link>
        <Link className="festival-button outlined" href="/dang-ky-du-thi"><Trophy size={18} aria-hidden="true" /> Đăng ký dự thi</Link></div>
    </div></section>
  </main>;
}

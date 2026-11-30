import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { publishedContent } from "@/lib/admin-operations";
import { InteriorHero, ResourceLinks, SectionTitle } from "../festival-ui";

export const metadata = { title: "Tin tức và tài liệu" };
export const dynamic = "force-dynamic";
const announcementDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });

export default function News() {
  const announcements = publishedContent();
  return <main className="festival-page" data-theme="news">
    <InteriorHero category="Tin tức" title="Tin tức và tài liệu TechFest" description="Theo dõi thông báo chính thức và tra cứu tài liệu về ngày hội, các hạng mục thi và hai bài đánh giá." image="maker">
      <Link href="#thong-bao" className="festival-button filled">Xem thông báo <ArrowDown size={17} aria-hidden="true" /></Link>
      <Link href="#tai-lieu" className="festival-button outlined">Tra cứu tài liệu</Link>
    </InteriorHero>
    <section className="section container festival-split" id="thong-bao">
      <SectionTitle title="Thông báo từ Ban tổ chức" />
      {announcements.length ? <div className="announcement-list">{announcements.map(item => {
        const published = new Date(Number(item.published_at));
        return <article className="tile" id={`thong-bao-${item.id}`} key={item.id}>
          <time dateTime={published.toISOString()}>{announcementDate.format(published)}</time>
          <h3>{item.title}</h3><p>{item.body}</p>
        </article>;
      })}</div> : <div className="tile announcement-empty"><p>Chưa có thông báo chính thức. Bạn có thể xem tài liệu chuẩn bị bên dưới.</p></div>}
    </section>
    <section className="section tint" id="tai-lieu"><div className="container">
      <div className="festival-section-heading">
        <SectionTitle title="Tài liệu chuẩn bị" />
        <Link href="/huong-dan" className="text-link">Xem hướng dẫn tham gia <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      <ResourceLinks />
    </div></section>
  </main>;
}

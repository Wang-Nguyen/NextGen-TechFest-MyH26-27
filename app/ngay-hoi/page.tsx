import Image from "next/image";
import Link from "next/link";
import { publicSeo } from "@/lib/public-seo";
import { pageNews, publishedSites, registeredProgramIds } from "@/lib/admin-operations";
import { currentParticipant, participantProfileComplete } from "@/lib/participant-access";
import { editorialData, eventRegistrationDeadline, programRegistrationStatus, registrationQuestions } from "@/lib/program-editorial";
import ProgramRegistrationForm from "../program-registration-form";
import { registerForProgram } from "../program-registration-action";
import { festivalEntryPath } from "@/lib/access-context";
import { programDate } from "../program-public";
import Experiences from "../trai-nghiem/catalog";
import PageNews from "../page-news";
import { FaqList, SectionTitle } from "../festival-ui";
import { ExperienceZones, RegistrationBanner } from "../festival-sections";
import { EventDirectory, EventSignup } from "./events";
import "../festival-home.css";
import "../home-frame.css";
import "./events.css";

export function generateMetadata() { return { title: "Ngày hội", ...publicSeo("/ngay-hoi","Ngày hội") }; }
export const dynamic = "force-dynamic";

const morning = [
  ["07:00", "Check-in", "Xác nhận thông tin và nhận hướng dẫn phân nhóm."],
  ["07:45", "Khai mạc", "Làm quen với các hoạt động và quy định an toàn."],
  ["08:20", "Trải nghiệm tại ba cụm", "Thực hành theo nhóm tại các trạm công nghệ."],
  ["10:20", "Giao lưu", "Chia sẻ sản phẩm và trao đổi cùng các đội bạn."],
  ["10:50", "Gặp gỡ cố vấn", "Hỏi đáp về kỹ năng, ngành học và nghề nghiệp."],
  ["11:20", "Tổng kết", "Nhìn lại hoạt động và nhận hướng dẫn xem hồ sơ."],
];

async function loadEventDirectory() {
  const user = await currentParticipant();
  const registered = registeredProgramIds("events", user?.email);
  const now = Date.now();
  const forms: Record<string, React.ReactNode> = {};
  const events = publishedSites().map(site => {
    const id = String(site.id);
    const day = String(site.day);
    const info = editorialData(site.details);
    const deadline = eventRegistrationDeadline(day, info.endDay);
    const count = Number(site.registration_count);
    const capacity = Number(site.capacity);
    const status = programRegistrationStatus(info, deadline, now);
    const ended = Boolean(site.ended_at) || deadline <= now;
    const state = registered.has(id) ? "Đã đăng ký" : ended ? "Đã kết thúc"
      : status === "closed" ? "Đã đóng" : status === "scheduled" ? "Sắp mở"
      : status === "unavailable" ? "Chưa mở" : count >= capacity ? "Đã đủ chỗ" : "Đang mở";
    if (state === "Đang mở" && info.registrationMode === "internal" && user && participantProfileComplete(user)) {
      forms[id] = <ProgramRegistrationForm key={id} questions={registrationQuestions(info.registrationQuestions)}
        action={registerForProgram.bind(null, "events", id, info.registrationQuestions, undefined)}
        participant={{ name: `${user.lastName} ${user.firstName}`, email: user.email, studentId: user.studentId }} />;
    }
    return {
      id, title: String(site.label), venue: String(site.venue), day, state, ended,
      dates: programDate(day) + (info.endDay && info.endDay !== day ? " – " + programDate(info.endDay) : ""),
      summary: info.summary, count, capacity, href: `/ngay-hoi/${id}`, entry: festivalEntryPath(id),
    };
  });

  return { user, events, forms };
}

export default async function FestivalPage() {
  const { user, events, forms } = await loadEventDirectory();
  return <main className="festival-home events">
    <section className="events-hero interior-hero" data-page-intro>
      <Image src="/techfest/events/calendar.webp" alt="" width={854} height={480} preload unoptimized />
      <nav aria-label="Đường dẫn"><Link href="/">Trang chủ</Link> 〉 <span aria-current="page">Ngày hội</span></nav>
      <div>
        <h1>10 điểm trải nghiệm trên toàn miền Nam</h1>
        <p>Tìm điểm phù hợp để trải nghiệm AI, Robotics và sáng tạo số cùng bạn bè.</p>
      </div>
    </section>
    <PageNews news={pageNews("/ngay-hoi")} />
    <EventDirectory events={events} />
    <section className="events-morning">
      <div>
        <h2>Một buổi sáng<br /> tại TechFest</h2>
        <p>Từ 07:00 đến 11:20, bạn sẽ có hai giờ thực hành tại các cụm và thời gian trao đổi trực tiếp với cố vấn.</p>
      </div>
      <ol aria-label="Lịch trình dự kiến">{morning.map(([time,title,text]) =>
        <li key={time}><time>{time}</time><div><strong>{title}</strong>{text}</div></li>)}</ol>
    </section>
    <ExperienceZones local />
    <Experiences user={user} />
    <EventSignup events={events.filter(e => e.state === "Đang mở")} forms={forms} />
    <section id="hoi-dap" className="section home-faq">
      <div className="container"><SectionTitle title="Câu hỏi thường gặp" /><FaqList firstOpen /></div>
    </section>
    <RegistrationBanner href="#dang-ky" />
  </main>;
}

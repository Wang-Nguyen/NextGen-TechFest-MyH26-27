import { publicSeo } from "@/lib/public-seo";
import { pageNews } from "@/lib/admin-operations";
import { CalendarCheck, Users, Layers, Trophy, ClipboardCheck, Timer } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import PageNews from "../page-news";
import { ExperienceZones, RegistrationBanner } from "../festival-sections";
import "../festival-home.css";
import "../home-frame.css";
import "./about.css";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: "Giới thiệu", ...publicSeo("/gioi-thieu","Giới thiệu") }; }

const benefits = [
  ["Tiếp cận công nghệ", "Thử dùng AI, lập trình robot và điều khiển drone mô phỏng."],
  ["Khám phá năng lực", "Nhận diện điểm mạnh qua hai bài đánh giá trong 20 phút."],
  ["Khơi nguồn sáng tạo", "Cùng bạn bè biến ý tưởng thành sản phẩm dự thi."],
  ["Định hướng tương lai", "Kết nối sở thích với ngành học và nghề nghiệp phù hợp."],
];

const stats = [
  ["10", "Ngày hội dự kiến", CalendarCheck],
  ["1.500+", "Học sinh mỗi điểm", Users],
  ["3", "Cụm trải nghiệm", Layers],
  ["6", "Hạng mục dự thi", Trophy],
  ["2", "Bài đánh giá", ClipboardCheck],
  ["20 PHÚT", "Cho cả hai bài", Timer],
] as const;

const columns = [
  ["ecobook","vhu","gv","hunix"],
  ["hunghau","hoet","comoon"],
  ["vantuong","school","it","hunghau"],
];

function logo(name: string, index: number) {
  return <Image key={index} unoptimized src={`/techfest/about/${name}.webp`} width={138} height={110} alt="" />;
}

function Partners() {
  return <section className="about-partners">
    <div>
      <strong>●　NEXTGEN TECHFEST 2027</strong>
      <h2>Đơn vị đồng hành cùng TechFest</h2>
      <p>Các trường và doanh nghiệp cùng mang đến cho học sinh cơ hội thử sức với AI, lập trình robot và thiết kế trò chơi.</p>
      <div className="about-logos" aria-label="Hùng Hậu, Đại học Văn Hiến, Hunix, Ecobook, Trung tâm Tin học">
        {["hunghau","vhu","hunix","ecobook","it"].map(logo)}
      </div>
      <div className="about-summary">
        {stats.map(([value,label,Icon]) => <div key={label}>
          <b><Icon size={38}/>{value}</b>{label}
        </div>)}
      </div>
    </div>
    <div className="about-wall" aria-hidden="true">
      {columns.map(names => <div key={names[0]}>{names.concat(names).map(logo)}</div>)}
    </div>
  </section>;
}

export default function About() {
  return <main className="festival-home about">
    <section className="about-hero" data-page-intro>
      <Image src="/techfest/about/hero.webp" alt="" width={1440} height={590} preload unoptimized />
      <nav aria-label="Đường dẫn"><Link href="/">Trang chủ</Link> 〉 <span aria-current="page">Giới thiệu</span></nav>
      <div>
        <h1>Khám phá NextGen TechFest 2027</h1>
        <p>Không gian trải nghiệm công nghệ, khám phá năng lực và định hướng tương lai dành cho học sinh THPT.</p>
      </div>
    </section>
    <div className="about-body">
      <svg className="about-wave" viewBox="0 0 1440 680" aria-hidden="true">
        <g fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 14">
          {Array.from({ length: 42 }, (_, i) =>
            <ellipse key={i} cx="740" cy="390" rx={680 + i} ry={220 + i * 2}
              transform={`rotate(${i * .55 - 12} 740 390)`} />)}
        </g>
      </svg>
      <section className="about-intro">
        <Image src="/techfest/about/students.webp" alt="Nhóm học sinh cùng thực hành trên máy tính" width={628} height={431} unoptimized />
        <div>
          <h2>Về chúng tôi</h2>
          <h3>NEXTGEN TECHFEST 2027 đưa công nghệ đến gần hơn với học sinh qua những thử thách thực hành.</h3>
          <p>Từ việc thử viết câu lệnh cho AI đến lập trình robot và thiết kế trò chơi, bạn có thể khám phá điều mình thích, nhận diện thế mạnh và hình dung rõ hơn về những hướng nghề nghiệp phù hợp.</p>
        </div>
      </section>
      <div className="about-stats">
        {stats.slice(0,5).map(([value,label],i) => <div key={label}><b>{value.padStart(2,"0")}</b>
          {i === 1 ? "Học sinh dự kiến mỗi điểm" : i === 4 ? "Bài đánh giá năng lực" : label}
        </div>)}
      </div>
      <section className="about-benefits">
        <div>
          <h2>Bạn nhận được gì tại TechFest?</h2>
          <p>Từ lần đầu thử công nghệ mới đến khi tự tạo ra sản phẩm, mỗi hoạt động giúp bạn hiểu thêm về chính mình.</p>
          <Link className="festival-button filled" href="/dang-ky-ngay-hoi">Đăng ký ngày hội</Link>
        </div>
        <ol>{benefits.map(([title,text],i) => <li key={title}>
          <b>0{i+1}</b><div><h3>{title}</h3>{text}</div>
        </li>)}</ol>
      </section>
    </div>
    <ExperienceZones />
    <Partners />
    <PageNews news={pageNews("/gioi-thieu")} />
    <RegistrationBanner />
  </main>;
}

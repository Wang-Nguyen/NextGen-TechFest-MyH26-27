import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Compass } from "lucide-react";
import { zones } from "@/lib/festival";
import { SectionTitle } from "./festival-ui";

export function ExperienceZones({ local = false }: { local?: boolean }) {
  return <section id="trai-nghiem" className="section home-experiences">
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
              <Link href={local ? `/trai-nghiem#cum-${zone.letter}` : "/ngay-hoi#trai-nghiem"}>Khám phá <ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
          </article>)}
        </div>
      </div>
    </section>;
}

export function RegistrationBanner({ href = "/dang-ky-ngay-hoi" }: { href?: string }) {
  return <section className="home-join">
      <div className="join-art" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      <div className="container">
      <div><span className="frame-badge">✕　NEXTGEN TECHFEST 2027</span><h2>Sẵn sàng khám phá khả năng của bạn?</h2><p>Thử công nghệ. Chạm năng lực. Kiến tạo tương lai.</p></div>
      <div className="action-row"><Link className="festival-button filled" href={href}><Compass size={18} aria-hidden="true" /> Đăng ký ngày hội</Link></div>
    </div></section>;
}

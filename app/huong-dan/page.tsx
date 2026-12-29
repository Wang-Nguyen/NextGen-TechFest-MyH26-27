import { publicSeo } from "@/lib/public-seo";
import { ArrowDown } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { journey } from "@/lib/festival";
import { JourneyFaq } from "../journey";
import { InteriorHero, ResourceLinks, SectionTitle } from "../festival-ui";
import "./guide.css";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: "Hướng dẫn", ...publicSeo("/huong-dan","Hướng dẫn") }; }

export default function Guide() {
  return <main className="festival-page" data-theme="guide">
    <InteriorHero fullWidth category="Hướng dẫn" title="Chuẩn bị tham gia TechFest" description="Tìm cách đăng ký, kiểm tra lịch và làm quen với các hoạt động trước ngày hội." image="drone">
      <Link href="#cac-buoc" className="festival-button filled">Các bước <ArrowDown size={17} aria-hidden="true" /></Link>
      <Link href="#tai-lieu" className="festival-button outlined">Tài liệu</Link>
      <Link href="#faq" className="festival-button outlined">Hỏi đáp</Link>
    </InteriorHero>
    <section className="section container guide-steps" id="cac-buoc">
      <SectionTitle title="Năm bước dành cho học sinh" />
      <ol className="guide-journey" role="list">
        {journey.map(([title, detail], index) => <li key={title}>
          <div className="guide-photo" aria-hidden="true">
            <Image src={`/techfest/home/step${index}.webp`} alt="" fill sizes="(max-width: 959px) 110px, (max-width: 1600px) 17vw, 270px" />
            <span className="guide-step-number">0{index + 1}</span>
          </div>
          <div>
            <h3>{title}</h3>
            <p>{detail}</p>
          </div>
        </li>)}
      </ol>
    </section>
    <section className="section container guide-resources" id="tai-lieu">
      <SectionTitle title="Tài liệu chuẩn bị" />
      <ResourceLinks />
    </section>
    <JourneyFaq />
  </main>;
}

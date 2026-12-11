import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { InteriorHero, SectionTitle } from "../festival-ui";
import { publishedTracks, registeredProgramIds } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { ContestProgramList } from "../program-directories";

export const metadata = { title: "Cuộc thi" };
export const dynamic = "force-dynamic";
export default async function Competitions() {
  const published=publishedTracks();
  const registered = registeredProgramIds("contests", (await currentParticipant())?.email);
  return <main className="festival-page" data-theme="contest">
    <InteriorHero category="Cuộc thi" title="Các hạng mục dự thi" description="Xem thể lệ, điều kiện dự thi và hạn nộp của các hạng mục do Ban tổ chức công bố." image="robot">
      <Link href="#hang-muc" className="festival-button filled">Khám phá hạng mục <ArrowDown size={17} aria-hidden="true" /></Link>
      <Link href="/dang-ky-du-thi" className="festival-button outlined">Đăng ký dự thi <ArrowUpRight size={17} aria-hidden="true" /></Link>
    </InteriorHero>
    <section className="section container" id="hang-muc">
      <div className="festival-section-heading">
        <SectionTitle title="Hạng mục đã công bố" />
        <Link href="/cuoc-thi/ket-qua" className="text-link">Kết quả đã công bố <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      <ContestProgramList tracks={published} registered={registered} />
    </section>
  </main>;
}

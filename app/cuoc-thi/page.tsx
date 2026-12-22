import { publicSeo } from "@/lib/public-seo";
import { ArrowDown, ArrowUpRight, Trophy } from "lucide-react";
import Link from "next/link";
import { InteriorHero, SectionTitle } from "../festival-ui";
import PageNews from "../page-news";
import { pageNews, publishedTracks, registeredProgramIds } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { ContestProgramList } from "../program-directories";

export function generateMetadata() { return { title: "Cuộc thi", ...publicSeo("/cuoc-thi","Cuộc thi") }; }
export const dynamic = "force-dynamic";
export default async function Competitions() {
  const published=publishedTracks();
  const registered = registeredProgramIds("contests", (await currentParticipant())?.email);
  return <main className="festival-page" data-theme="contest">
    <InteriorHero category="Cuộc thi" title="Các hạng mục dự thi" description="Xem thể lệ, điều kiện dự thi và hạn nộp của các hạng mục do Ban tổ chức công bố." image="robot">
      <Link href="#hang-muc" className="festival-button filled">Khám phá hạng mục <ArrowDown size={17} aria-hidden="true" /></Link>
      <Link href="/dang-ky-du-thi" className="festival-button outlined">Đăng ký dự thi <ArrowUpRight size={17} aria-hidden="true" /></Link>
      <Link href="/cuoc-thi/ket-qua" className="festival-button outlined">Bảng xếp hạng <Trophy size={17} aria-hidden="true" /></Link>
    </InteriorHero>
    <PageNews news={pageNews("/cuoc-thi")} />
    <section className="section container" id="hang-muc" aria-label="Hạng mục đã công bố" tabIndex={-1}>
      <ContestProgramList tracks={published} registered={registered} heading={<SectionTitle title="Hạng mục đã công bố" />} />
    </section>
  </main>;
}

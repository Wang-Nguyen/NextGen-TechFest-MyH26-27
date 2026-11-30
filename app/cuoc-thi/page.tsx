import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { InteriorHero, SectionTitle } from "../festival-ui";
import { publishedTracks, registeredProgramIds } from "@/lib/admin-operations";
import { contestEntryPath } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { editorialData, programRegistrationStatus } from "@/lib/program-editorial";
import { ProgramCard, programDateTime, programDay } from "../program-public";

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
      {published.length ? <div className="card-grid program-card-grid">{published.map(track=>{
        const info = editorialData(track.details);
        const deadline = Number(track.deadline);
        const open = programRegistrationStatus(info, deadline) === "open";
        return <ProgramCard key={track.id} href={`/cuoc-thi/${track.id}`} title={String(track.title)} image="robot" day={programDay.format(deadline)}
          time={`Hạn nộp ${programDateTime.format(deadline)}`} venue={info.venue} info={info} ended={Boolean(track.ended_at)}
          registrationCount={Number(track.registration_count)} registered={registered.has(String(track.id))}
          registrationHref={open ? contestEntryPath(String(track.id)) : undefined} />;
      })}</div> : <p className="tile">Chưa có hạng mục nào được công bố. Thể lệ và lịch thi sẽ xuất hiện tại đây sau khi Ban tổ chức xác nhận.</p>}
    </section>
  </main>;
}

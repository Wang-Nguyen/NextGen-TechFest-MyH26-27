import Link from "next/link";
import { notFound } from "next/navigation";
import { publishedTracks, registeredProgramIds } from "@/lib/admin-operations";
import { contestEntryPath, programId } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { editorialData, programRegistrationStatus } from "@/lib/program-editorial";
import { InteriorHero, SectionTitle } from "../festival-ui";
import ProgramEntry from "../program-entry";
import { ProgramCard, programDateTime, programDay } from "../program-public";

export const metadata = { title: "Đăng ký dự thi" };
export const dynamic = "force-dynamic";

export default async function CompetitionEntry({ searchParams }: { searchParams: Promise<{ "hang-muc"?: unknown }> }) {
  const id = programId((await searchParams)["hang-muc"]);
  if (id) {
    const [track] = publishedTracks(id);
    if (!track) notFound();
    const info = editorialData(track.details);
    return <ProgramEntry kind="contests" id={id} title={String(track.title)} info={info} deadline={Number(track.deadline)} ended={Boolean(track.ended_at)} />;
  }
  const open = publishedTracks().map(track => ({ track, info: editorialData(track.details) }))
    .filter(({ track, info }) => !track.ended_at && programRegistrationStatus(info, Number(track.deadline)) === "open");
  const registered = registeredProgramIds("contests", (await currentParticipant())?.email);
  return <main className="festival-page" data-theme="contest">
    <InteriorHero category="Đăng ký dự thi" title="Đăng ký dự thi"
      description="Chọn hạng mục đang nhận đăng ký. Bạn cần đăng nhập bằng tài khoản TechFest đã xác nhận email để mở biểu mẫu." image="robot">
      <Link href="/cuoc-thi" className="festival-button outlined">Xem các hạng mục đã công bố</Link>
    </InteriorHero>
    <section className="section container">
      <SectionTitle title="Hạng mục đang nhận đăng ký" />
      {open.length ? <div className="card-grid program-card-grid">{open.map(({ track, info }) => {
        const href = contestEntryPath(String(track.id));
        const deadline = Number(track.deadline);
        return <ProgramCard key={track.id} href={href} registrationHref={href} registrationDeadline={deadline} title={String(track.title)} image="robot" day={programDay.format(deadline)}
          time={`Hạn nộp ${programDateTime.format(deadline)}`} venue={info.venue} info={info} registrationCount={Number(track.registration_count)}
          registered={registered.has(String(track.id))} />;
      })}</div> :
        <p className="tile">Hiện chưa có hạng mục nào mở đăng ký.</p>}
    </section>
  </main>;
}

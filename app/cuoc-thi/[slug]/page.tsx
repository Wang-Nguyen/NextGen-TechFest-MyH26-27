import { notFound } from "next/navigation";
import { hasProgramRegistration, isProgramQrEnabled, publishedTracks } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { ContestProgram } from "../../program-details";
import ProgramQrScanner from "../../program-qr-scanner";

export const dynamic = "force-dynamic";

export default async function TrackPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [published] = publishedTracks(slug);
  if (!published) notFound();
  const participant = await currentParticipant();
  const registered = Boolean(participant && hasProgramRegistration("contests", slug, participant.email));
  return <main className="festival-page festival-program-detail" data-theme="contest">
    <ContestProgram record={published} registered={registered}
      attendance={!published.ended_at && <ProgramQrScanner kind="contests" id={slug} enabled={isProgramQrEnabled("contests", slug)} />} />
  </main>;
}

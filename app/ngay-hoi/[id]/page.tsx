import { notFound } from "next/navigation";
import { hasProgramRegistration, isProgramQrEnabled, publishedSites } from "@/lib/admin-operations";
import { festivalEntryPath } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { EventProgram } from "../../program-details";
import ProgramQrScanner from "../../program-qr-scanner";

export const dynamic = "force-dynamic";

export default async function EventDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [site] = publishedSites(id);
  if (!site) notFound();
  const participant = await currentParticipant();
  const registered = Boolean(participant && hasProgramRegistration("events", id, participant.email));
  return <main className="festival-page festival-program-detail" data-theme="event">
    <EventProgram record={site} entryHref={festivalEntryPath(id)} registered={registered}
      attendance={!site.ended_at && <ProgramQrScanner kind="events" id={id} enabled={isProgramQrEnabled("events", id)} />} />
  </main>;
}

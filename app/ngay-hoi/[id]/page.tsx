import { notFound } from "next/navigation";
import { programRegistrationCode, publishedSites } from "@/lib/admin-operations";
import { festivalEntryPath } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { EventProgram } from "../../program-details";
import ProgramRegistrationQr from "../../program-registration-qr";

export const dynamic = "force-dynamic";

export default async function EventDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [site] = publishedSites(id);
  if (!site) notFound();
  const participant = await currentParticipant();
  const code = participant && programRegistrationCode("events", id, participant.email);
  return <main className="festival-page festival-program-detail" data-theme="event">
    <EventProgram record={site} entryHref={festivalEntryPath(id)} registered={Boolean(code)}
      attendance={code && <ProgramRegistrationQr code={code} title={String(site.label)} />} />
  </main>;
}

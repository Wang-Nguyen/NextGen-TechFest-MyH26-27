import { notFound } from "next/navigation";
import { programRegistrationCode, publishedTracks } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { ContestProgram } from "../../program-details";
import ProgramRegistrationQr from "../../program-registration-qr";

export const dynamic = "force-dynamic";

export default async function TrackPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [published] = publishedTracks(slug);
  if (!published) notFound();
  const participant = await currentParticipant();
  const code = participant && programRegistrationCode("contests", slug, participant.email);
  return <main className="festival-page festival-program-detail" data-theme="contest">
    <ContestProgram record={published} registered={Boolean(code)}
      attendance={code && <ProgramRegistrationQr code={code} title={String(published.title)} />} />
  </main>;
}

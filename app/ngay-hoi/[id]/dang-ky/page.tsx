import { notFound } from "next/navigation";
import { publishedSites } from "@/lib/admin-operations";
import { programId } from "@/lib/access-context";
import { editorialData, eventRegistrationDeadline } from "@/lib/program-editorial";
import ProgramEntry from "../../../program-entry";

export const metadata = { title: "Đăng ký ngày hội" };

export default async function FestivalRegistrationPage({ params }: { params: Promise<{ id: string }> }) {
  const id = programId((await params).id);
  if (!id) notFound();
  const [site] = publishedSites(id);
  if (!site) notFound();
  const info = editorialData(site.details);
  if (!site.ended_at && info.registrationMode !== "internal" && !info.registrationUrl) notFound();
  return <ProgramEntry kind="events" event={site} id={id} title={String(site.label)} info={info} ended={Boolean(site.ended_at)}
    deadline={eventRegistrationDeadline(String(site.day), info.endDay)} />;
}

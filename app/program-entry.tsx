import Link from "next/link";
import { programRegistrationCode } from "@/lib/admin-operations";
import { accessContextParams, type AccessContext } from "@/lib/access-context";
import { currentParticipant, participantProfileComplete } from "@/lib/participant-access";
import { programRegistrationStatus, registrationQuestions, type ProgramKind } from "@/lib/program-editorial";
import { contestTeamRegistration } from "@/lib/team-registration";
import { InteriorHero } from "./festival-ui";
import { EventInformation, ProgramRegistration } from "./program-details";
import { registerForProgram } from "./program-registration-action";
import ProgramRegistrationForm from "./program-registration-form";
import ProgramRegistrationQr from "./program-registration-qr";
import RegistrationAccess, { registrationAccessMessage } from "./registration-access";

export default async function ProgramEntry({ kind, id, title, info, deadline, ended, event }: {
  event?: Parameters<typeof EventInformation>[0]["record"];
  kind: ProgramKind; id: string; title: string; info: Record<string, string>; deadline: number; ended: boolean;
}) {
  const contest = kind === "contests";
  const participant = await currentParticipant();
  const open = !ended && programRegistrationStatus(info, deadline) === "open";
  const internal = info.registrationMode === "internal";
  const code = participant && programRegistrationCode(kind, id, participant.email);
  const registered = Boolean(code);
  const needsSignIn = open && !participant;
  const needsProfile = internal && open && participant && !registered && !participantProfileComplete(participant);
  const showForm = internal && open && participant && !registered && !needsProfile;
  const context: AccessContext = contest ? { destination: "du-thi", track: id } : { destination: "ngay-hoi", site: id };
  const team = contest ? contestTeamRegistration(info) : undefined;
  const theme = contest ? "contest" : "event";
  return <main className={event ? "festival-page festival-program-detail event-entry" : "festival-page"} data-theme={theme}>
    <InteriorHero category={contest ? "Đăng ký dự thi" : "Đăng ký ngày hội"} title={title}
      cover={event && info.coverUrl ? { src: info.coverUrl, alt: info.coverAlt || "" } : undefined}
      image={contest ? "robot" : "event"} description={needsSignIn ? registrationAccessMessage : info.summary || ""}>
      {needsSignIn ? <RegistrationAccess context={context} /> : needsProfile ?
        <Link href={`/tai-khoan/chinh-sua?${accessContextParams(context)}`} className="festival-button filled">Hoàn thiện hồ sơ</Link> :
        <ProgramRegistration info={info} fallbackDeadline={deadline} entryHref={showForm ? "#bieu-mau" : undefined}
          ended={ended} registered={registered} />}
      {contest && <Link href={`/cuoc-thi/${id}`} className="festival-button outlined">Xem thể lệ hạng mục</Link>}
    </InteriorHero>
    {code && <ProgramRegistrationQr code={code} title={title} confirmation />}
    {event && <EventInformation record={event} showSummary={needsSignIn} />}
    {showForm && <ProgramRegistrationForm questions={registrationQuestions(info.registrationQuestions)}
      action={registerForProgram.bind(null, kind, id, info.registrationQuestions, team)}
      participant={{ name: `${participant.lastName} ${participant.firstName}`, email: participant.email, studentId: participant.studentId }}
      team={team} />}
  </main>;
}

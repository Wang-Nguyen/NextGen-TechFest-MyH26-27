import Link from "next/link";
import { programRegistrationCode } from "@/lib/admin-operations";
import { accessContextParams, type AccessContext } from "@/lib/access-context";
import { currentParticipant, participantProfileComplete } from "@/lib/participant-access";
import { programRegistrationStatus, registrationQuestions, type ProgramKind } from "@/lib/program-editorial";
import { contestTeamRegistration } from "@/lib/team-registration";
import { InteriorHero } from "./festival-ui";
import { ProgramRegistration } from "./program-details";
import { registerForProgram } from "./program-registration-action";
import ProgramRegistrationForm from "./program-registration-form";
import ProgramRegistrationQr from "./program-registration-qr";
import RegistrationAccess, { registrationAccessMessage } from "./registration-access";

export default async function ProgramEntry({ kind, id, title, info, deadline, ended }: {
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
  const detailHref = contest ? `/cuoc-thi/${id}` : `/ngay-hoi/${id}`;
  return <main className="festival-page" data-theme={theme}>
    <InteriorHero category={contest ? "Đăng ký dự thi" : "Đăng ký ngày hội"} title={title}
      image={contest ? "robot" : "event"} description={needsSignIn ? registrationAccessMessage : info.summary || ""}>
      {needsSignIn ? <RegistrationAccess context={context} /> : needsProfile ?
        <Link href={`/tai-khoan/chinh-sua?${accessContextParams(context)}`} className="festival-button filled">Hoàn thiện hồ sơ</Link> :
        <ProgramRegistration info={info} fallbackDeadline={deadline} entryHref={showForm ? "#bieu-mau" : undefined}
          ended={ended} registered={registered} />}
      <Link href={detailHref} className="festival-button outlined">{contest ? "Xem thể lệ hạng mục" : "Xem thông tin ngày hội"}</Link>
    </InteriorHero>
    {code && <ProgramRegistrationQr code={code} title={title} confirmation />}
    {showForm && <ProgramRegistrationForm questions={registrationQuestions(info.registrationQuestions)}
      action={registerForProgram.bind(null, kind, id, info.registrationQuestions, team)}
      participant={{ name: `${participant.lastName} ${participant.firstName}`, email: participant.email, studentId: participant.studentId }}
      team={team} />}
  </main>;
}

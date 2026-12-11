import { redirect } from "next/navigation";
import { accessAuthPath } from "@/lib/access-context";
import { sharedAttendanceEarlyMessage } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { sharedAttendanceTarget } from "@/lib/program-attendance-code";
import { submitSharedAttendance } from "../../shared-attendance-action";
import SharedAttendanceResult from "../../shared-attendance-result";

export const metadata = { title: "Điểm danh chương trình TechFest" };

export default async function AttendancePage({ params }: { params: Promise<{ direction: string; token: string }> }) {
  const { direction, token } = await params;
  const target = sharedAttendanceTarget(direction, token);
  const earlyMessage = target && sharedAttendanceEarlyMessage(target);
  if (target && !earlyMessage && !(await currentParticipant())) {
    redirect(accessAuthPath("/dang-nhap", { destination: "diem-danh", ...target }));
  }
  return <main className="festival-page" aria-label="Điểm danh chương trình TechFest">
    <SharedAttendanceResult direction={direction === "check-out" ? "check-out" : "check-in"}
      initialMessage={earlyMessage}
      action={target && !earlyMessage ? submitSharedAttendance.bind(null, target.direction, target.token) : undefined} />
  </main>;
}

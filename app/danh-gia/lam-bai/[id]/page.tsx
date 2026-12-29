import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentParticipant } from "@/lib/participant-access";
import { onlineAssessmentAttempt } from "@/lib/assessment-store";
import AssessmentRunner from "../../assessment-runner";
import AssessmentResult from "../../assessment-result";
import "../../online-assessment.css";
import "../../../journey.css";
import { BadgeCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AssessmentAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const participant = await currentParticipant();
  if (!participant) redirect("/dang-nhap");
  const attempt = onlineAssessmentAttempt(id, participant.email);
  if (!attempt) notFound();
  if ("questions" in attempt && attempt.questions && attempt.draft) {
    return <AssessmentRunner key={id} attempt={attempt} questions={attempt.questions} initial={attempt.draft} />;
  }
  const result = "result" in attempt ? attempt.result : undefined;
  return <main className="festival-page assessment-finish" data-theme="assessment">
    <header className="journey-sky assessment-complete">
      <BadgeCheck size={88} aria-hidden />
      <h1>Bạn đã hoàn thành bài đánh giá!</h1>
      <Link className="festival-button outlined" href="/tai-khoan#hanh-trinh-danh-gia">Hồ sơ</Link>
    </header>
    <section className="section container">
      <div className="tile">
        <h2>{attempt.title}</h2>
        <p>{attempt.submittedAt === attempt.deadline ? "Đã nộp khi hết thời gian." : ""}
          {" "}Đã trả lời {attempt.answered}/{attempt.count} câu.</p>
        {attempt.submittedAt && <p>Thời điểm nộp <time dateTime={new Date(attempt.submittedAt).toISOString()}>
          {new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(attempt.submittedAt)}
        </time></p>}
        {!result && <p role="status">Kết quả đang chờ Ban tổ chức phát hành.</p>}
      </div>
      {result && <AssessmentResult value={result} recommendations={attempt.recommendations} activityLinks={attempt.activityLinks} />}
    </section>
  </main>;
}

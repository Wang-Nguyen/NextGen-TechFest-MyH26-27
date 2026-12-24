import AdminBackLink from "../../../../admin-back-link";
import { ListChecks } from "lucide-react";
import { notFound } from "next/navigation";
import { assessmentAttemptReview, assessmentVersion } from "@/lib/assessment-store";
import { groupName } from "@/lib/assessment-model";
import { scoreLabel } from "@/lib/assessment-score";
import { assessmentAdmin, onlineAdminPath, validAdminId } from "../../../access";
import ReviewQuestions from "../../questions";

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const timestamp = (value: unknown) => value == null ? "—" : date.format(Number(value));

export default async function AttemptDetail({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const viewer = await assessmentAdmin();
  if (!viewer) notFound();
  const { id, attemptId } = await params;
  if (!validAdminId(id) || !validAdminId(attemptId)) notFound();
  const version = assessmentVersion(id,viewer);
  const attempt = assessmentAttemptReview(id, attemptId);
  if (!attempt || !version) notFound();
  const { result } = attempt;
  return <>
    <header className="assessment-page-heading">
      <AdminBackLink href={`${onlineAdminPath}/${id}/luot-lam-bai`} destination="danh sách người làm bài" />
      <h1 className="definition-title">{attempt.email}</h1>
    </header>
    <section className="ops-block bank-panel review-panel">
      <h2>{version.definition.title}</h2>
      <div className="review-facts"><span>Bắt đầu {timestamp(attempt.started)}</span>
        <span>Nộp bài {timestamp(attempt.submitted)}</span><span>Phát hành {timestamp(attempt.released)}</span></div>
      {result && <>
        <strong>{scoreLabel(result)}</strong>
        <dl className="assessment-admin-metrics">
          {Object.entries(result.track === "digital" ? result.groups : { ...result.groups, ...result.skills }).map(([group, score]) =>
            <div key={group}><dt>{groupName(group, result.track)}</dt><dd>{score ?? "—"}</dd></div>)}
        </dl>
      </>}
    </section>
    <section className="ops-block bank-panel review-panel">
      <h2><ListChecks size={19} aria-hidden />Câu trả lời <span>{Object.keys(attempt.answers).length}/{attempt.order.length}</span></h2>
      <ReviewQuestions definition={version.definition} attempt={attempt} />
    </section>
  </>;
}

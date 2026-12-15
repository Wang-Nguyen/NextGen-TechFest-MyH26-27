import Link from "next/link";
import { ArrowLeft, ListChecks } from "lucide-react";
import { notFound } from "next/navigation";
import { assessmentAttemptReview, assessmentVersion } from "@/lib/assessment-store";
import { groupName } from "@/lib/assessment-model";
import { assessmentAdmin, onlineAdminPath, validAdminId } from "../../../access";
import ReviewQuestions from "../../questions";

const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const timestamp = (value: unknown) => value == null ? "—" : date.format(Number(value));

export default async function AttemptDetail({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  if (!await assessmentAdmin()) notFound();
  const { id, attemptId } = await params;
  if (!validAdminId(id) || !validAdminId(attemptId)) notFound();
  const version = assessmentVersion(id);
  const attempt = assessmentAttemptReview(id, attemptId);
  if (!attempt || !version) notFound();
  const { result } = attempt;
  return <>
    <header className="assessment-page-heading">
      <Link href={`${onlineAdminPath}/${id}/luot-lam-bai`} className="ops-program-back"><ArrowLeft size={16} aria-hidden />Danh sách người làm bài</Link>
      <h1 className="definition-title">{attempt.email}</h1>
    </header>
    <section className="ops-block bank-panel review-panel">
      <h2>{version.definition.title}</h2>
      <div className="review-facts"><span>Bắt đầu {timestamp(attempt.started)}</span>
        <span>Nộp bài {timestamp(attempt.submitted)}</span><span>Phát hành {timestamp(attempt.released)}</span></div>
      {result && <>
        <strong>{result.track === "digital" ? `${result.total}/100 · ${result.level}` : `Mã Holland ${result.holland || "—"}`}</strong>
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

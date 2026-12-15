import Link from "next/link";
import { ArrowLeft, ListChecks } from "lucide-react";
import { notFound } from "next/navigation";
import { assessmentVersion } from "@/lib/assessment-store";
import { groupName, questionTypes } from "@/lib/assessment-model";
import { assessmentAdmin, onlineAdminPath, validAdminId } from "../../access";
import ReviewQuestions from "../questions";

export default async function QuestionPreview({ params }: { params: Promise<{ id: string }> }) {
  if (!await assessmentAdmin()) notFound();
  const { id } = await params;
  const version = validAdminId(id) && assessmentVersion(id);
  if (!version) notFound();
  const { definition } = version;
  const byType = new Map<string, number>();
  const byGroup = new Map<string, number>();
  for (const question of definition.questions) {
    const type = questionTypes[question.type];
    const group = groupName(question.group, definition.track);
    byType.set(type, (byType.get(type) ?? 0) + 1);
    byGroup.set(group, (byGroup.get(group) ?? 0) + 1);
  }
  return <>
    <header className="assessment-page-heading">
      <Link className="ops-program-back" href={`${onlineAdminPath}/${id}`}><ArrowLeft size={16} aria-hidden />Quay lại bộ đề</Link>
      <h1 className="definition-title">{definition.title}</h1>
    </header>
    <section className="ops-block bank-panel review-panel">
      <h2><ListChecks size={19} aria-hidden />Câu hỏi và đáp án <span>{definition.questions.length}</span></h2>
        <div className="review-breakdown">
          <p><strong>Loại câu hỏi</strong> {[...byType].map(([label, count]) => `${label} (${count})`).join(" · ")}</p>
          <p><strong>Nhóm đánh giá</strong> {[...byGroup].map(([label, count]) => `${label} (${count})`).join(" · ")}</p>
        </div>
      <ReviewQuestions definition={definition} />
    </section>
  </>;
}

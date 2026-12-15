import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { programId } from "@/lib/access-context";
import { publishedAssessment } from "@/lib/admin-operations";
import { InteriorHero } from "../../../festival-ui";
import AssessmentQuestionList from "../../../assessment-question-list";
import "../../../article.css";

export default async function PublishedAssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const id = programId((await params).id);
  const assessment = id && publishedAssessment(id);
  if (!assessment) notFound();
  const settings = JSON.parse(String(assessment.settings ?? "{}"));
  const questions = String(assessment.questions);

  return <main className="festival-page" data-theme="assessment">
    <InteriorHero category={assessment.track === "digital" ? "Năng lực số" : "Nghề nghiệp nền tảng"}
      title={String(assessment.title)} description={settings.purpose || "Thực hiện bài đánh giá theo hướng dẫn của Ban tổ chức tại ngày hội."} image="ai">
      <Link href="/danh-gia#bai-danh-gia" className="festival-button outlined">
        <ArrowLeft size={16} aria-hidden="true" /> Các bài đánh giá
      </Link>
      {Number(assessment.has_document) === 1 && <a href={`/danh-gia/bai/${id}/tai-ve`} className="festival-button filled">
        <Download size={16} aria-hidden="true" /> Tải đề bài PDF
      </a>}
    </InteriorHero>
    {settings.instructions && <section className="section container">
      <h2>Hướng dẫn</h2><p style={{ whiteSpace: "pre-line" }}>{settings.instructions}</p>
    </section>}
    {questions.length > 0 && <section className="section container">
      <div className="article-body">
        <h2>Câu hỏi đánh giá</h2>
        <AssessmentQuestionList questions={questions} />
      </div>
    </section>}
  </main>;
}

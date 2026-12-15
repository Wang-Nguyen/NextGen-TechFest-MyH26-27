import { groupName, likertLabels, questionTypes, type AssessmentDefinition } from "@/lib/assessment-model";
import type { assessmentAttemptReview } from "@/lib/assessment-store";

export default function ReviewQuestions({ definition, attempt }: {
  definition: AssessmentDefinition; attempt?: ReturnType<typeof assessmentAttemptReview>;
}) {
  const byId = new Map(definition.questions.map(question => [question.id, question]));
  const order = attempt?.order ?? definition.questions.map(question => ({
    id: question.id, options: question.options.map(option => option.id),
  }));
  return <ol className="review-questions">{order.map(({ id, options }) => {
    const question = byId.get(id);
    if (!question) return null;
    const selected = attempt?.answers[id] ?? [];
    const label = (key: string) => question.type === "likert" ? likertLabels[Number(key) - 1] :
      question.options.find(option => option.id === key)?.label ?? key;
    const separator = question.type === "ordering" ? " → " : ", ";
    const keys = question.type === "likert" ? likertLabels.map((_, index) => String(index + 1)) : options;
    return <li key={id}>
      <strong>{question.prompt}</strong>
      <small>{questionTypes[question.type]} · {groupName(question.group, definition.track)} · Hệ số {question.weight}</small>
      {question.context && <p>{question.context}</p>}
      {question.image && <a href={question.image.src}>{question.image.alt}</a>}
      {attempt ? <p className="review-choice" data-empty={!selected.length}>
        <strong>Trả lời</strong> {selected.length ? selected.map(label).join(separator) : "Chưa trả lời"}
      </p> : <ul>{keys.map(key => {
        const option = question.options.find(item => item.id === key);
        return <li key={key}>{label(key)}{option?.image && <a href={option.image.src}> · {option.image.alt}</a>}
          {option?.weight !== undefined ? ` · ${option.weight}` : ""}</li>;
      })}</ul>}
      {question.answer.length > 0 && <p className="review-answer"><strong>Đáp án đúng</strong> {question.answer.map(label).join(separator)}</p>}
      {question.explanation && <p>{question.explanation}</p>}
    </li>;
  })}</ol>;
}

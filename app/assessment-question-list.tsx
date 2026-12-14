import { readAssessmentMcq } from "@/lib/assessment-mcq";

export default function AssessmentQuestionList({ questions, answers }: { questions: string; answers?: string[] }) {
  const choices = readAssessmentMcq(questions);
  if (!choices) return <ol>{questions.split("\n").filter(Boolean).map((question, index) => <li key={index}>{question}</li>)}</ol>;
  return <ol>{choices.map(({ prompt, options }, index) => <li key={index}>
    <p>{prompt}</p>
    <ol type="A">{options.map((option, choice) => <li key={choice}>{option}</li>)}</ol>
    {answers?.[index] && <p><strong>Đáp án đúng</strong> {answers[index]}</p>}
  </li>)}</ol>;
}

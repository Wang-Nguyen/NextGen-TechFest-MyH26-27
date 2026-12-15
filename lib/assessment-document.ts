import { assessmentLetters } from "./admin-import-columns";
import { parseAssessmentText } from "./assessment-docx";
import type { AssessmentDefinition, AssessmentTrack } from "./assessment-model";
import { AssessmentError } from "./assessment-validation";

export function documentDefinition(track: AssessmentTrack, title: string, content: string, keys: FormDataEntryValue[], minutes: number): AssessmentDefinition {
  if (content.length > 400_000) throw new AssessmentError("Nội dung đề quá dài.");
  const parsed = parseAssessmentText(content, 150);
  if (!parsed.questions) throw new AssessmentError(parsed.error.replace(/DOCX/g, "tài liệu"));
  const questions = parsed.questions.map((question, index) => {
    const key = keys[index] ?? question.answer;
    if (!assessmentLetters.slice(0, question.options.length).some(letter => letter === key) || typeof key !== "string")
      throw new AssessmentError(`Câu ${index + 1} cần một đáp án đúng trong danh sách.`);
    return {
      id: `doc-${index + 1}`, group: "document", type: "single" as const, scoring: "exact" as const, weight: 1,
      prompt: question.prompt, options: question.options.map((label, i) => ({ id: assessmentLetters[i], label })), answer: [key],
    };
  });
  return { title, track, minutes, timed: true, attemptLimit: 1, shuffleQuestions: false, shuffleOptions: false,
    purpose: "Bài trắc nghiệm được chấm tự động theo thang điểm 100.",
    instructions: "Mỗi câu chọn một đáp án. Các câu có số điểm bằng nhau. Câu bỏ trống không được tính điểm.", questions };
}

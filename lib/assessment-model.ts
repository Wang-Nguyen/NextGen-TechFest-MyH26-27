export const digitalGroups = {
  ai: "Tư duy AI", information: "Kiểm chứng thông tin", safety: "An toàn dữ liệu", creation: "Sáng tạo nội dung số",
  problem: "Giải quyết vấn đề bằng công nghệ", communication: "Giao tiếp và cộng tác số",
};
export const interestGroups = {
  R: "Kỹ thuật, thực tế", I: "Nghiên cứu, phân tích", A: "Nghệ thuật, sáng tạo",
  S: "Xã hội, hỗ trợ", E: "Kinh doanh, lãnh đạo", C: "Tổ chức, nghiệp vụ",
};
export const skillGroups = { teamwork: "Làm việc nhóm", problem: "Giải quyết vấn đề", learning: "Thích nghi và tự học" };
export const questionTypes = {
  single: "Một đáp án", multiple: "Nhiều đáp án", scenario: "Tình huống số", ordering: "Sắp xếp",
  image: "Câu hỏi hình ảnh", likert: "Mức độ yêu thích", preference: "Hoạt động yêu thích", career: "Tình huống nghề nghiệp",
};
export const likertLabels = ["Hoàn toàn không thích", "Không thích", "Bình thường", "Yêu thích", "Rất yêu thích"];
export type AssessmentTrack = "digital" | "career";
export type AssessmentActivity = { kind: "event" | "contest"; id: string };
export type QuestionType = keyof typeof questionTypes;
export type Scoring = "exact" | "partial" | "interest" | "rubric";
export const optionIcons = { tools: "Kỹ thuật", science: "Nghiên cứu", art: "Sáng tạo", people: "Cộng tác", plan: "Tổ chức" };
export type QuestionImage = { src: string; alt: string };
export type QuestionOption = { id: string; label: string; description?: string; image?: QuestionImage; icon?: keyof typeof optionIcons; group?: string; weight?: number };
export type Question = {
  id: string; type: QuestionType; group: string; prompt: string; context?: string; explanation?: string;
  image?: QuestionImage; difficulty?: "basic" | "intermediate" | "advanced";
  options: QuestionOption[]; answer: string[]; scoring: Scoring; weight: number; multiple?: boolean;
};
export type AssessmentDefinition = {
  title: string; track: AssessmentTrack; purpose: string; instructions: string; minutes: number; attemptLimit: number;
  timed: boolean; opensAt?: number; closesAt?: number; shuffleQuestions: boolean; shuffleOptions: boolean;
  questions: Question[]; groupWeights?: Record<string, number>;
  levels?: { min: number; label: string }[]; recommendations?: Record<string, string[]>;
  activityLinks?: Record<string, AssessmentActivity[]>;
};
export type Answers = Record<string, string[]>;
export type DraftState = { answers: Answers; flags: string[]; position: number };

export const defaultLevels = [{ min: 0, label: "Nền tảng" }, { min: 40, label: "Cơ bản" }, { min: 60, label: "Khá" },
  { min: 80, label: "Nâng cao" }, { min: 90, label: "Thành thạo" }];

export function groupName(group: string, track?: AssessmentTrack) {
  if (group === "document") return "Trắc nghiệm tài liệu";
  const names: Record<string, string> = track === "digital" ? digitalGroups : track === "career"
    ? { ...interestGroups, ...skillGroups, interest: "Sở thích nhiều nhóm" } : { ...digitalGroups, ...interestGroups, ...skillGroups, interest: "Sở thích nhiều nhóm" };
  return names[group] ?? group;
}

export function acceptsMultiple(question: Pick<Question, "type" | "multiple">) {
  return question.type === "multiple" || (question.type === "image" && question.multiple === true);
}

type AnswerQuestion = Pick<Question, "type" | "multiple" | "options">;

export function optionIds(question: AnswerQuestion) {
  return question.type === "likert" ? likertLabels.map((_, index) => String(index + 1)) : question.options.map(option => option.id);
}

export function isAnswer(question: AnswerQuestion, value: unknown): value is string[] {
  if (!Array.isArray(value) || !value.length || new Set(value).size !== value.length) return false;
  const allowed = optionIds(question);
  if (question.type === "ordering" ? value.length !== allowed.length : !acceptsMultiple(question) && value.length !== 1) return false;
  return value.every(item => typeof item === "string" && allowed.includes(item));
}

export function publicQuestion(question: Question) {
  const publicImage = (image?: QuestionImage) => image && { src: image.src, alt: image.alt };
  return {
    id: question.id, type: question.type, prompt: question.prompt, context: question.context,
    image: publicImage(question.image), multiple: question.multiple,
    options: question.options.map(({ id, label, description, image, icon }) => ({ id, label, description, image: publicImage(image), icon })),
  };
}
export type PublicQuestion = ReturnType<typeof publicQuestion>;

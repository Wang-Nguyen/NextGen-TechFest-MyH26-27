import { acceptsMultiple, digitalGroups, interestGroups, optionIcons, questionTypes, skillGroups, type AssessmentDefinition, type Question } from "./assessment-model";

const keyPattern = /^[a-z0-9][a-z0-9_.-]{0,63}$/i;
const text = (value: unknown, limit: number) => typeof value === "string" && value.trim().length > 0 && value.length <= limit;
const numeric = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const belongs = (choices: object, key: unknown): key is string => typeof key === "string" && Object.hasOwn(choices, key);
const key = (value: unknown): value is string => typeof value === "string" && keyPattern.test(value);

export class AssessmentError extends Error {}

function rule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AssessmentError(message);
}

function validImage(value: unknown) {
  if (!record(value) || !text(value.alt, 240) || typeof value.src !== "string") return false;
  return /^\/(?:techfest\/[a-z0-9_./-]+\.(?:png|jpg|jpeg|webp)|media-danh-gia\/[a-f0-9-]{36})$/i.test(value.src)
    && !value.src.includes("..");
}

export function validateQuestion(value: unknown, track: AssessmentDefinition["track"], number: number): Question {
  const prefix = `Câu ${number}`;
  rule(record(value) && key(value.id) && belongs(questionTypes, value.type) && text(value.prompt, 1200), `${prefix} thiếu mã, loại hoặc nội dung hợp lệ.`);
  const digital = track === "digital";
  const types = digital ? ["single", "multiple", "scenario", "ordering", "image"] : ["likert", "preference", "career"];
  const document = value.group === "document";
  rule(document ? value.type === "single" && value.scoring === "exact" : types.includes(value.type), `${prefix} không thuộc loại bài này.`);
  rule(numeric(value.weight, .01, 100), `${prefix} cần trọng số từ 0,01 đến 100.`);
  rule(value.context === undefined || text(value.context, 2400), `${prefix} có bối cảnh không hợp lệ.`);
  rule(value.explanation === undefined || text(value.explanation, 1800), `${prefix} có giải thích không hợp lệ.`);
  rule(value.difficulty === undefined || ["basic", "intermediate", "advanced"].includes(String(value.difficulty)), `${prefix} có độ khó không hợp lệ.`);
  rule(value.image === undefined ? value.type !== "image" : validImage(value.image), `${prefix} cần ảnh TechFest hoặc ảnh đã tải lên và mô tả ảnh.`);
  rule(value.multiple === undefined || (value.type === "image" && typeof value.multiple === "boolean"), `${prefix} có chế độ chọn không hợp lệ.`);
  rule(Array.isArray(value.options) && Array.isArray(value.answer), `${prefix} cần khai báo lựa chọn và đáp án.`);
  if (value.type === "likert") {
    rule(value.options.length === 0 && value.answer.length === 0 && value.scoring === "interest" && belongs(interestGroups, value.group),
      `${prefix} cần một nhóm RIASEC và dùng thang yêu thích mặc định.`);
  } else {
    rule(value.options.length >= 2 && value.options.length <= 10 && value.options.every(option => record(option) && key(option.id) &&
      text(option.label, 500) && (option.description === undefined || text(option.description, 800)) &&
      (option.image === undefined || validImage(option.image)) && (option.icon === undefined || belongs(optionIcons, option.icon))),
    `${prefix} cần từ 2 đến 10 lựa chọn hợp lệ.`);
    const ids = new Set(value.options.map(option => option.id));
    rule(ids.size === value.options.length, `${prefix} có mã lựa chọn trùng.`);
    if (digital || document) {
      const multiple = acceptsMultiple(value as Question);
      const count = value.answer.length;
      rule((document || belongs(digitalGroups, value.group)) && ["exact", ...(multiple ? ["partial"] : [])].includes(String(value.scoring)) &&
        new Set(value.answer).size === count && value.answer.every(id => ids.has(id)) &&
        (value.type === "ordering" ? count === ids.size : multiple ? count > 0 && count < ids.size : count === 1),
      `${prefix} có nhóm năng lực hoặc đáp án chấm điểm không hợp lệ.`);
    } else {
      const interest = value.scoring === "interest";
      rule(value.answer.length === 0 && (interest ? (value.group === "interest" &&
        value.options.every(option => belongs(interestGroups, option.group) && numeric(option.weight, .01, 1))) :
        (value.type === "career" && value.scoring === "rubric" && belongs(skillGroups, value.group) &&
        value.options.every(option => numeric(option.weight, 0, 1)))),
      `${prefix} cần trọng số RIASEC hoặc thang kỹ năng hợp lệ.`);
    }
  }
  return value as Question;
}

export function validateDefinition(value: unknown): AssessmentDefinition {
  rule(record(value) && (value.track === "digital" || value.track === "career") && text(value.title, 160) &&
    text(value.purpose, 1000) && text(value.instructions, 2000), "Nhập tên, loại bài, mục đích và hướng dẫn.");
  for (const name of ["timed", "shuffleQuestions", "shuffleOptions"]) rule(typeof value[name] === "boolean", `Giá trị ${name} không hợp lệ.`);
  rule(numeric(value.minutes, 1, 180) && Number.isInteger(value.minutes) &&
    numeric(value.attemptLimit, 1, 20) && Number.isInteger(value.attemptLimit), "Thời gian và số lượt làm bài không hợp lệ.");
  for (const timestamp of [value.opensAt, value.closesAt]) rule(timestamp === undefined || numeric(timestamp, 1, 8.64e15), "Thời gian mở hoặc đóng không hợp lệ.");
  rule(value.opensAt === undefined || value.closesAt === undefined || Number(value.opensAt) < Number(value.closesAt), "Giờ đóng phải sau giờ mở.");
  rule(Array.isArray(value.questions) && value.questions.length >= 1 && value.questions.length <= 150, "Bộ đề cần từ 1 đến 150 câu.");
  const questions = value.questions.map((question, index) => validateQuestion(question, value.track as AssessmentDefinition["track"], index + 1));
  rule(questions.every(question => (question.group === "document") === (questions[0].group === "document")),
    "Không trộn đề tài liệu với bài đánh giá theo nhóm năng lực.");
  rule(new Set(questions.map(question => question.id)).size === questions.length, "Mã câu hỏi bị trùng.");
  const groupWeights = value.groupWeights;
  rule(groupWeights === undefined || (record(groupWeights) && Object.entries(groupWeights).every(([group, weight]) =>
    belongs(digitalGroups, group) && numeric(weight, .01, 100))), "Trọng số nhóm năng lực không hợp lệ.");
  if (value.levels !== undefined) {
    rule(Array.isArray(value.levels) && value.levels.length > 0 && value.levels.length <= 12 &&
      value.levels.every((item, index, list) => record(item) && text(item.label, 80) && numeric(item.min, 0, 100) &&
        (index === 0 ? item.min === 0 : item.min > list[index - 1].min)), "Mức năng lực phải bắt đầu từ 0 và tăng dần.");
  }
  const recommendations = value.recommendations;
  rule(recommendations === undefined || (record(recommendations) && Object.entries(recommendations).every(([group, entries]) =>
    (belongs(interestGroups, group) || belongs(digitalGroups, group) || belongs(skillGroups, group)) &&
    Array.isArray(entries) && entries.length <= 8 && entries.every(item => text(item, 240)))), "Gợi ý phát triển không hợp lệ.");
  rule(value.activityLinks === undefined || (record(value.activityLinks) && Object.entries(value.activityLinks).every(([group, entries]) =>
    (belongs(interestGroups, group) || belongs(digitalGroups, group) || belongs(skillGroups, group)) && Array.isArray(entries) &&
    entries.length <= 8 && entries.every(item => record(item) && (item.kind === "event" || item.kind === "contest") && key(item.id)))),
  "Liên kết hoạt động cần nhóm đánh giá, loại event hoặc contest và mã chương trình.");
  return { ...value, questions } as AssessmentDefinition;
}

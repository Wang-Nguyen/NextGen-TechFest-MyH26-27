import writeXlsxFile, { type SheetData } from "write-excel-file/node";
import { expect, it } from "vitest";
import { assessmentDemos } from "../../lib/assessment-demo";
import { documentDefinition } from "../../lib/assessment-document";
import { isAnswer, publicQuestion } from "../../lib/assessment-model";
import { scoreAssessment } from "../../lib/assessment-score";
import { validateDefinition } from "../../lib/assessment-validation";
import { questionColumns, readAssessmentWorkbook } from "../../lib/assessment-workbook";

const [digital, career] = assessmentDemos;
it.each(["digital", "career"] as const)("scores %s documents with a private key, including unanswered items", track => {
  const text = [1, 2, 3].map(n => `Câu ${n}: Test\nA. One\nB. Two\nC. Three\nD. Four\nĐáp án: B`).join("\n");
  const exam = validateDefinition(documentDefinition(track, "Test", text, [], 20));
  expect(scoreAssessment(exam, { "doc-1": ["B"], "doc-2": ["A"] })).toMatchObject({ correct: 1, total: 33, count: 3 });
  expect(publicQuestion(exam.questions[0])).not.toHaveProperty("answer");
  expect(() => documentDefinition(track, "Test", text.replaceAll("Đáp án: B", ""), [], 20)).toThrow("Câu 1");
});

it("scores extra options per question and rejects a key absent from that question", () => {
  const choices = "A. One\nB. Two\nC. Three\nD. Four";
  const text = `Câu 1: First\n${choices}\nE. Five\nCâu 2: Second\n${choices}`;
  const exam = validateDefinition(documentDefinition("digital", "Test", text, ["E", "C"], 20));
  expect(scoreAssessment(exam, { "doc-1": ["E"], "doc-2": ["C"] })).toMatchObject({ correct: 2, total: 100 });
  expect(() => documentDefinition("digital", "Test", text, ["E", "E"], 20)).toThrow("Câu 2");
});

it("uses the answer keys confirmed for an uploaded document when auto-scoring", () => {
  const text = "Câu 1: Chọn đáp án đúng\nA. Phương án A\nB. Phương án B\nC. Phương án C\nD. Phương án D";
  const exam = documentDefinition("digital", "Đề tải lên", text, ["C"], 20);
  expect(scoreAssessment(exam, { "doc-1": ["C"] })).toMatchObject({ correct: 1, count: 1, total: 100 });
  expect(scoreAssessment(exam, { "doc-1": ["B"] })).toMatchObject({ correct: 0, count: 1, total: 0 });
});

it("scores career skills independently of the interest survey", () => {
  const answers = Object.fromEntries(career.questions.filter(q => q.scoring === "rubric").map(q =>
    [q.id, [q.options.find(o => o.weight === 1)!.id]]));
  expect(scoreAssessment(career, answers)).toMatchObject({ total: 100, holland: "" });
  expect(scoreAssessment(career, {})).toMatchObject({ total: 0 });
});
const counts = (questions: typeof digital.questions) => Object.fromEntries(
  [...new Set(questions.map(question => question.type))].map(type => [type, questions.filter(question => question.type === type).length]),
);

it("validates the two draft blueprints and all question types", () => {
  expect(counts(validateDefinition(digital).questions)).toEqual({ single: 12, multiple: 6, scenario: 6, ordering: 3, image: 3 });
  expect(counts(validateDefinition(career).questions)).toEqual({ likert: 30, preference: 6, career: 9 });
  expect(new Set([...digital.questions, ...career.questions].map(question => question.prompt)).size).toBe(75);
  expect(digital.questions.every(question => Boolean(question.explanation))).toBe(true);
  for (const question of [...digital.questions, ...career.questions]) {
    expect(publicQuestion(question)).not.toHaveProperty("scoring");
    expect(publicQuestion(question)).not.toHaveProperty("explanation");
    expect(publicQuestion(question)).not.toHaveProperty("weight");
    expect(publicQuestion(question).options.every(option => !("weight" in option))).toBe(true);
    expect(isAnswer(question, ["invalid"])).toBe(false);
  }
});

it("scores exact, partial, image and ordered selections with group weighting", () => {
  const complete = Object.fromEntries(digital.questions.map(question => [question.id, question.answer]));
  expect(scoreAssessment(digital, complete)).toMatchObject({ total: 100, level: "Thành thạo" });
  expect(scoreAssessment(digital, {})).toMatchObject({ total: 0, level: "Nền tảng" });
  const partial = digital.questions.find(question => question.scoring === "partial")!;
  const ordered = digital.questions.find(question => question.type === "ordering")!;
  const image = digital.questions.find(question => question.type === "image")!;
  expect(scoreAssessment(digital, { ...complete, [partial.id]: partial.options.map(option => option.id) })).not.toMatchObject({ total: 100 });
  const lowWeight = { ...digital, questions: digital.questions.map(question => ({ ...question, weight: question.id === partial.id ? .01 : 100 })) };
  expect(scoreAssessment(lowWeight, { ...complete, [partial.id]: partial.options.map(option => option.id) })).toMatchObject({ total: 99 });
  expect(scoreAssessment(digital, { ...complete, [ordered.id]: [...ordered.answer].reverse(), [image.id]: [] })).not.toMatchObject({ total: 100 });
});

it("returns deterministic interest ties and evaluates career skills separately", () => {
  const interests = Object.fromEntries(career.questions.filter(question => question.type === "likert").map(question => [question.id, ["5"]]));
  const skill = career.questions.find(question => question.scoring === "rubric")!;
  const withSkill = { ...interests, [skill.id]: [skill.options.find(option => option.weight === 1)!.id] };
  const first = scoreAssessment(career, interests);
  expect(first).toMatchObject({ holland: "RIA", groups: { R: 100, I: 100, A: 100 } });
  expect(scoreAssessment(career, withSkill)).toMatchObject({ holland: "RIA", groups: first.groups });
  expect(scoreAssessment(career, withSkill)).not.toEqual(first);
  expect(scoreAssessment(career, {})).toMatchObject({ holland: "", skills: { teamwork: null, problem: null, learning: null } });
});

it("round-trips XLSX and identifies invalid rows", async () => {
  const question = digital.questions[0];
  const rows: SheetData = [questionColumns.map(value => ({ type: String, value })),
    questionColumns.map(key => {
      const value = question[key];
      if (value === undefined) return null;
      if (typeof value === "number") return { type: Number, value };
      return { type: String, value: typeof value === "object" ? JSON.stringify(value) : String(value) };
    })];
  const file = async () => new File([new Uint8Array(await writeXlsxFile(rows, {}).toBuffer())], "cau-hoi.xlsx");
  expect(await readAssessmentWorkbook(await file(), "digital")).toMatchObject([question]);
  rows[1][1] = { type: String, value: "unknown" };
  await expect(readAssessmentWorkbook(await file(), "digital")).rejects.toThrow(/Dòng 2/);
});

import { digitalGroups, interestGroups, skillGroups, defaultLevels, type AssessmentDefinition, type Answers, type Question } from "./assessment-model";

const percent = (value: number) => value >= 1 ? 100 : Math.min(99, Math.round(value * 100));
const equal = (a: string[], b: string[]) => a.length === b.length && a.every((item, i) => item === b[i]);

function digitalCredit(question: Question, answer: string[]) {
  if (question.type === "ordering") return Number(equal(answer, question.answer));
  if (question.scoring === "partial") {
    const correct = answer.filter(id => question.answer.includes(id)).length;
    const incorrect = answer.length - correct;
    return Math.max(0, (correct - incorrect) / question.answer.length);
  }
  return Number(equal([...answer].sort(), [...question.answer].sort()));
}

function summarize(scores: Record<string, { achieved: number; possible: number }>) {
  return Object.fromEntries(Object.entries(scores).map(([key, value]) =>
    [key, value.possible ? percent(value.achieved / value.possible) : null]));
}

export function scoreAssessment(definition: AssessmentDefinition, answers: Answers) {
  const source = definition.track === "digital" ? digitalGroups : interestGroups;
  const groups = Object.fromEntries(Object.keys(source).map(key => [key, { achieved: 0, possible: 0 }]));
  const skills: Record<string, { achieved: number; possible: number }> =
    Object.fromEntries(Object.keys(skillGroups).map(key => [key, { achieved: 0, possible: 0 }]));
  for (const question of definition.questions) {
    const selected = answers[question.id] ?? [];
    const weight = question.weight;
    if (definition.track === "digital") {
      groups[question.group].possible += weight;
      groups[question.group].achieved += digitalCredit(question, selected) * weight;
    } else if (question.type === "likert") {
      if (!selected.length) continue;
      groups[question.group].possible += weight;
      groups[question.group].achieved += (Number(selected[0]) - 1) / 4 * weight;
    } else if (question.scoring === "rubric") {
      if (!selected.length) continue;
      skills[question.group].possible += weight;
      skills[question.group].achieved += (question.options.find(option => option.id === selected[0])?.weight ?? 0) * weight;
    } else if (selected.length) {
      const option = question.options.find(choice => choice.id === selected[0]);
      for (const group of new Set(question.options.map(choice => choice.group!))) groups[group].possible += weight;
      if (option?.group) groups[option.group].achieved += (option.weight ?? 0) * weight;
    }
  }
  const groupScores = summarize(groups);
  if (definition.track === "digital") {
    let weighted = 0;
    let weights = 0;
    for (const [group, score] of Object.entries(groups)) {
      if (!score.possible) continue;
      const weight = definition.groupWeights?.[group] ?? score.possible;
      weighted += weight * (score.achieved / score.possible);
      weights += weight;
    }
    const total = weights ? percent(weighted / weights) : 0;
    const level = (definition.levels ?? defaultLevels).findLast(item => total >= item.min)?.label ?? "";
    return { track: "digital" as const, total, level, groups: groupScores };
  }
  const hasInterest = Object.values(groupScores).some(score => score !== null && score > 0);
  const top = Object.keys(interestGroups).filter(group => hasInterest && groupScores[group] !== null)
    .sort((a, b) => groups[b].achieved / groups[b].possible - groups[a].achieved / groups[a].possible).slice(0, 3);
  return { track: "career" as const, holland: top.join(""), groups: groupScores, skills: summarize(skills) };
}

export type AssessmentResult = ReturnType<typeof scoreAssessment>;

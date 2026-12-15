import { assessmentChoices, assessmentLetters } from "./admin-import-columns";

const prefix = "techfest-mcq-v1\n";
export type AssessmentMcq = { prompt: string; options: string[] };

export function encodeAssessmentMcq(items: AssessmentMcq[]) {
  return prefix + JSON.stringify(items.map(({ prompt, options }) => ({ prompt, options })));
}

export function readAssessmentMcq(value: string): AssessmentMcq[] | undefined {
  if (!value.startsWith(prefix)) return;
  try {
    const items: unknown = JSON.parse(value.slice(prefix.length));
    if (Array.isArray(items) && items.every(item => typeof item?.prompt === "string" &&
      Array.isArray(item.options) && item.options.length >= assessmentChoices.length && item.options.length <= assessmentLetters.length &&
      item.options.every((option: unknown) => typeof option === "string"))) return items;
  } catch { return; }
}

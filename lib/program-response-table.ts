import type { programRegistrationResponses } from "./admin-operations";
import { memberFields, teamFields, teamMemberLabel } from "./team-registration";

type Responses = ReturnType<typeof programRegistrationResponses>;
type Answer = Responses[number]["answers"][number];
type Cell = string | number | null;

const teamLabels = new Set<string>(Object.values(teamFields).map(field => field.label));
const memberLabels = Object.values(memberFields).map(field => field.label);

function teamAnswerEnd(answers: Answer[]) {
  if (answers[0]?.label !== "Hình thức dự thi") return 0;
  if (answers[0].answer === "Cá nhân") return 1;
  if (answers[0].answer !== "Theo đội") return 0;
  const sizeIndex = answers.findIndex(({ label }) => label === "Số thành viên");
  if (sizeIndex < 1 || sizeIndex > teamLabels.size + 1 ||
      !answers.slice(1, sizeIndex).every(({ label }) => teamLabels.has(label))) return 0;
  const count = Number(answers[sizeIndex].answer);
  if (!Number.isSafeInteger(count) || count < 1 || count >= answers.length - sizeIndex) return 0;
  const members = answers.slice(sizeIndex + 1, sizeIndex + count + 1);
  return members.every(({ label }, index) => label === teamMemberLabel(index)) ? sizeIndex + count + 1 : 0;
}

function memberCells({ label, answer }: Answer): Answer[] {
  const lines = answer.split("\n");
  if (lines.length !== memberLabels.length ||
      !memberLabels.every((field, index) => lines[index].startsWith(field + " — "))) return [{ label, answer }];
  return memberLabels.map((field, index) => ({
    label: `${label} · ${field}`,
    answer: lines[index].slice(field.length + " — ".length),
  }));
}

export function programResponseTable(responses: Responses) {
  const hasDeleted = responses.some(response => response.email.startsWith("deleted:"));
  const columns = ["Người đăng ký", "Email", "Thời gian gửi (giờ VN)"];
  if (hasDeleted) columns.push("Trạng thái tài khoản");
  const headings = new Set(columns);
  const indexes = new Map<string, number>();
  const rows = responses.map(response => {
    const deleted = response.email.startsWith("deleted:");
    const values: Cell[] = [response.name, deleted ? null : response.email, response.submittedAt];
    if (hasDeleted) values.push(deleted ? "Tài khoản đã xóa" : null);
    const counts = new Map<string, number>();
    const teamEnd = teamAnswerEnd(response.answers);
    for (const [answerIndex, answer] of response.answers.entries()) {
      const team = answerIndex < teamEnd;
      const fields = team && (answer.label === "Đội trưởng" || /^Thành viên \d+$/.test(answer.label)) ? memberCells(answer) : [answer];
      for (const { label, answer: value } of fields) {
        const group = JSON.stringify([team, label]);
        const count = (counts.get(group) ?? 0) + 1;
        counts.set(group, count);
        const key = JSON.stringify([group, count]);
        let index = indexes.get(key);
        if (index === undefined) {
          let heading = label;
          for (let occurrence = 2; headings.has(heading); occurrence++) heading = `${label} (${occurrence})`;
          headings.add(heading);
          index = columns.push(heading) - 1;
          indexes.set(key, index);
        }
        values[index] = value;
      }
    }
    return values;
  });
  return { columns, rows: rows.map(row => columns.map((_, index) => row[index] ?? null)) };
}

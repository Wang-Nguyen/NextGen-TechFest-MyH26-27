import { teamSizeError } from "./program-editorial";
import { isValidEmail, readVietnamMobile, studentIdPattern, vietnamPhoneMaxLength } from "./registration";

export type TeamRegistration = { format: "team" | "both"; min: number; max: number };
export type TeamField = { label: string; type: "text" | "email" | "tel"; maxLength: number; required: boolean; pattern?: string };

export const teamFields = {
  name: { label: "Tên đội", type: "text", maxLength: 120, required: true },
  email: { label: "Email liên hệ của đội", type: "email", maxLength: 254, required: true },
  phone: { label: "Số điện thoại liên hệ của đội", type: "tel", maxLength: vietnamPhoneMaxLength, required: true },
  mentor: { label: "Họ tên cố vấn", type: "text", maxLength: 120, required: false },
} as const satisfies Record<string, TeamField>;

export const memberFields = {
  name: { label: "Họ và tên", type: "text", maxLength: 120, required: true },
  studentId: { label: "Mã số học sinh hoặc sinh viên", type: "text", maxLength: 25, required: true, pattern: studentIdPattern },
  className: { label: "Lớp hoặc ngành", type: "text", maxLength: 120, required: true },
  school: { label: "Trường hoặc khoa", type: "text", maxLength: 160, required: true },
  phone: { label: "Số điện thoại", type: "tel", maxLength: vietnamPhoneMaxLength, required: true },
  email: { label: "Email", type: "email", maxLength: 254, required: true },
} as const satisfies Record<string, TeamField>;

export function contestTeamRegistration(info: Record<string, string>): TeamRegistration | undefined {
  const { format, teamMin, teamMax } = info;
  if ((format !== "team" && format !== "both") || !teamMin || !teamMax || teamSizeError(info)) return;
  return { format, min: Number(teamMin), max: Number(teamMax) };
}

export const teamMemberLabel = (index: number) => index === 0 ? "Đội trưởng" : `Thành viên ${index + 1}`;

type TeamResult = { ok: true; answers: { label: string; answer: string }[] } | { ok: false; field: string; message: string };

export function readTeamRegistration(team: TeamRegistration, form: FormData, captain: { name: string; email: string }): TeamResult {
  const format = team.format === "team" ? "team" : form.get("entry-format");
  if (format === "individual") return { ok: true, answers: [{ label: "Hình thức dự thi", answer: "Cá nhân" }] };
  if (format !== "team") return { ok: false, field: "entry-format", message: "Chọn hình thức dự thi." };

  const size = form.get("team-size");
  const count = typeof size === "string" && /^[1-9]\d{0,2}$/.test(size) ? Number(size) : 0;
  if (count < team.min || count > team.max) {
    return { ok: false, field: "team-size", message: `Chọn số thành viên theo thể lệ (${team.min}–${team.max} người).` };
  }

  const answers = [{ label: "Hình thức dự thi", answer: "Theo đội" }];
  for (const [key, spec] of Object.entries(teamFields)) {
    const field = `team-${key}`;
    const value = readField(form.get(field), spec);
    if (value === undefined) return { ok: false, field, message: `Kiểm tra mục ${spec.label.toLowerCase()}.` };
    if (value) answers.push({ label: spec.label, answer: value });
  }
  answers.push({ label: "Số thành viên", answer: String(count) });

  const emails = new Set<string>();
  const studentIdsBySchool = new Set<string>();
  for (let index = 0; index < count; index++) {
    const member: Record<string, string> = {};
    const entries = [];
    for (const [key, spec] of Object.entries(memberFields)) {
      const field = `member-${index}-${key}`;
      const input = index === 0 && key === "name" ? captain.name : index === 0 && key === "email" ? captain.email : form.get(field);
      const value = readField(input, spec);
      if (value === undefined) return { ok: false, field, message: `Kiểm tra mục ${spec.label.toLowerCase()} của ${teamMemberLabel(index).toLowerCase()}.` };
      member[key] = value;
      entries.push(`${spec.label} — ${value}`);
    }
    if (emails.has(member.email)) {
      return { ok: false, field: `member-${index}-email`, message: "Email này đã được dùng cho một thành viên khác của đội." };
    }
    const school = member.school.normalize("NFC").replace(/\s+/g, " ").toLowerCase();
    const studentIdAtSchool = `${school}\0${member.studentId.toUpperCase()}`;
    if (studentIdsBySchool.has(studentIdAtSchool)) {
      return { ok: false, field: `member-${index}-studentId`, message: "Mã học sinh hoặc sinh viên này đã được dùng cho một thành viên khác cùng trường hoặc khoa." };
    }
    emails.add(member.email);
    studentIdsBySchool.add(studentIdAtSchool);
    answers.push({ label: teamMemberLabel(index), answer: entries.join("\n") });
  }
  return { ok: true, answers };
}

function readField(input: FormDataEntryValue | null, spec: TeamField) {
  const value = typeof input === "string" ? input.trim() : "";
  if (!value) return !spec.required && (input === null || typeof input === "string") ? "" : undefined;
  if (value.length > spec.maxLength || /[\r\n\0]/.test(value)) return;
  if (spec.type === "email") return isValidEmail(value) ? value.toLowerCase() : undefined;
  if (spec.type === "tel") return readVietnamMobile(value);
  if (spec.pattern && !new RegExp(`^(?:${spec.pattern})$`).test(value)) return;
  return value;
}

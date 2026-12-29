export const programWordLimit = 50_000;

export function programWordError(value: string) {
  if (value.includes("\0")) return "Nội dung chứa ký tự không hợp lệ.";
  if (value.length <= programWordLimit * 2) return "";
  const words = /\S+/g;
  let count = 0;
  while (words.test(value)) {
    if (++count > programWordLimit) return "Nhập tối đa 50.000 từ.";
  }
  return "";
}

export const eventFields = [
  ["summary", 240], ["description", 6000], ["organizer", 160], ["audience", 320],
  ["agenda", 24000], ["participation", "words"], ["preparation", "words"], ["contact", 500],
  ["mapUrl", 1000], ["coverUrl", 1000], ["coverAlt", 160],
  ["endDay", 10], ["coorganizers", 500], ["highlights", "words"],
  ["registrationUrl", 1000], ["registrationClose", 16], ["fee", 9],
  ["accessibility", 2000], ["faq", 4000], ["documentUrl", 1000],
] as const;

export const contestFields = [
  ["summary", 240], ["description", 6000], ["organizer", 160], ["audience", 320],
  ["format", 12], ["teamMin", 3], ["teamMax", 3], ["milestones", 5000], ["submission", 4000],
  ["rubric", 4000], ["prizes", "words"], ["contact", 500],
  ["registrationUrl", 1000], ["rulesUrl", 1000], ["coverUrl", 1000], ["coverAlt", 160],
  ["coorganizers", 500], ["theme", "words"], ["rounds", 24000], ["registrationOpen", 16],
  ["registrationClose", 16], ["fee", 9], ["venue", 300], ["appeals", 2000],
  ["faq", 4000], ["documentUrl", 1000],
] as const;

export const contestFormats = [
  { value: "individual", label: "Cá nhân" },
  { value: "team", label: "Theo đội" },
  { value: "both", label: "Cá nhân hoặc đội" },
];

export function editorialData(value: unknown): Record<string, string> {
  return typeof value === "string" && value ? JSON.parse(value) : {};
}

export type ProgramKind = "events" | "contests";
export const registrationQuestionTypes = { text: "Văn bản ngắn", textarea: "Đoạn văn", checkbox: "Ô tích" } as const;
export type RegistrationQuestionType = keyof typeof registrationQuestionTypes;
export type RegistrationQuestion = { label: string; type: RegistrationQuestionType; required: boolean };
export const maxRegistrationQuestions = 15;
export const maxRegistrationQuestionLength = 160;
export const registrationAnswerLimits = { text: 250, textarea: 2000 };
export const defaultRegistrationQuestions: RegistrationQuestion[] = [
  { label: "Trường hoặc đơn vị", type: "text", required: true },
];

export function isRegistrationQuestionType(value: unknown): value is RegistrationQuestionType {
  return typeof value === "string" && Object.hasOwn(registrationQuestionTypes, value);
}

export function registrationQuestions(value = ""): RegistrationQuestion[] {
  const items: unknown = value ? JSON.parse(value) : [];
  if (!Array.isArray(items) || items.length > maxRegistrationQuestions) throw new Error("Invalid registration questions");
  return items.map(item => {
    const label = typeof item?.label === "string" ? item.label.trim() : "";
    if (!label || label.length > maxRegistrationQuestionLength || label.includes("\0") ||
      !isRegistrationQuestionType(item.type) || typeof item.required !== "boolean") {
      throw new Error("Invalid registration question");
    }
    return { label, type: item.type, required: item.required };
  });
}

export function programRegistrationStatus(info: Record<string, string>, fallbackDeadline?: number, now = Date.now()) {
  if (info.registrationMode !== "internal" && !info.registrationUrl) return "unavailable";
  const opens = localProgramDateTime(info.registrationOpen);
  const closes = info.registrationClose ? localProgramDateTime(info.registrationClose) : fallbackDeadline;
  if (closes !== undefined && now >= closes) return "closed";
  if (Number.isFinite(opens) && now < opens) return "scheduled";
  return "open";
}

export type ScheduleItem = { activityId?: string; day: string; time: string; title: string; location: string };
export const firstProgramYear = 1900;
export const lastProgramYear = 2100;
export const maxProgramCapacity = 3_000_000;
export const programTimePattern = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
export function formatProgramFee(fee: string) {
  if (!/^[0-9]+$/.test(fee)) return fee;
  const amount = BigInt(fee);
  return amount === 0n ? "Miễn phí" : vnd.format(amount);
}

export function programSchedule(value = ""): ScheduleItem[] {
  if (value.startsWith("[")) {
    const entries: unknown = JSON.parse(value);
    if (!Array.isArray(entries)) throw new Error("Lịch chương trình chưa hợp lệ.");
    return entries.map(entry => ({
      ...(typeof entry?.activityId === "string" ? { activityId: entry.activityId } : {}),
      day: String(entry?.day ?? "").trim(),
      time: String(entry?.time ?? "").trim(),
      title: String(entry?.title ?? "").trim(),
      location: String(entry?.location ?? "").trim(),
    }));
  }
  return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const [time, ...parts] = line.split("|");
    return { day: "", time: time.trim(), title: parts.join("|").trim(), location: "" };
  });
}

export function localProgramDateTime(value = "") {
  const date = Date.parse(value + ":00+07:00");
  const year = Number(value.slice(0, 4));
  return year >= firstProgramYear && year <= lastProgramYear &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && Number.isFinite(date) &&
    new Date(date + 7 * 3_600_000).toISOString().slice(0, 16) === value ? date : NaN;
}

export function eventRegistrationDeadline(day: string, endDay?: string) {
  return localProgramDateTime(`${endDay || day}T23:59`);
}

export function teamSizeError(info: Record<string, string>) {
  const { teamMin, teamMax } = info;
  if ([teamMin, teamMax].some(value => value && !/^[1-9][0-9]{0,2}$/.test(value))) {
    return "Số thành viên phải là số nguyên từ 1 đến 999.";
  }
  if (teamMin && teamMax && Number(teamMin) > Number(teamMax)) {
    return "Số thành viên tối đa phải lớn hơn hoặc bằng số thành viên tối thiểu.";
  }
}

export function validProgramDay(value: string) {
  return Number.isFinite(localProgramDateTime(value + "T12:00"));
}

export function missingProgramFields(info: Record<string, string>, contest: boolean) {
  const fields = [
    ["summary", "mô tả ngắn"], ["description", "giới thiệu"], ["organizer", "đơn vị tổ chức"],
    ["audience", "đối tượng tham gia"],
    ...(contest ? [
      ["format", "hình thức dự thi"], ["submission", "yêu cầu bài nộp"], ["rubric", "tiêu chí chấm"],
    ] : [["agenda", "lịch trình"], ["participation", "hướng dẫn tham gia"]]),
  ];
  if (info.editorialVersion === "2") {
    fields.push(["contact", "liên hệ hỗ trợ"], contest ? ["prizes", "giải thưởng và quyền lợi"] : ["preparation", "hướng dẫn chuẩn bị"]);
  }
  const missing = fields.filter(([key]) => !info[key]).map(([, label]) => label);
  if (info.registrationMode === "external" && !info.registrationUrl) missing.push("liên kết đăng ký chính thức");
  if (contest && !info.milestones && !info.rounds) missing.push("các mốc cuộc thi");
  if (contest && (info.format === "team" || info.format === "both") &&
    (!/^[1-9]\d{0,2}$/.test(info.teamMin) || !/^[1-9]\d{0,2}$/.test(info.teamMax) ||
      Number(info.teamMin)>Number(info.teamMax))) missing.push("giới hạn thành viên hợp lệ");
  return missing;
}

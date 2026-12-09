export const studentIdLabel = "Mã số học sinh (Nếu có)";
const nameLetter = String.raw`\p{L}\p{M}*`;
const nameCharacters = new RegExp(`^${nameLetter}(?: *${nameLetter})*$`, "u");
export const registrationNamePattern = ` *${nameLetter}(?: *${nameLetter})+ *`;
const validName = new RegExp(`^${registrationNamePattern}$`, "u");
const vietnamMobileCodes = [
  "3[2-9]|86|9[678]", // Viettel
  "8[1-5]|88|9[14]", // VinaPhone
  "70|7[6-9]|89|9[03]", // MobiFone and its shared ranges
  "5[268]|92", // Vietnamobile
  "59|99", // Gmobile
  "87|55|75", // iTel, Wintel, Pottel
].join("|");
const vietnamMobileNumber = new RegExp(`^(?:${vietnamMobileCodes})[0-9]{7}$`);
const invalidVietnamPhone = "Nhập số di động Việt Nam hợp lệ.";
export const vietnamPhoneMaxLength = 24;
export const studentIdPattern = String.raw`[A-Za-z0-9][A-Za-z0-9._\/\-]{0,24}`;

export const fields = [
  { name: "lastName", label: "Họ", type: "text", placeholder: "Nguyễn", autoComplete: "family-name", maxLength: 60, pattern: registrationNamePattern },
  { name: "firstName", label: "Tên", type: "text", placeholder: "Minh Anh", autoComplete: "given-name", maxLength: 60, pattern: registrationNamePattern },
  { name: "birthDate", label: "Ngày tháng năm sinh", maxLength: 10 },
  { name: "studentId", label: studentIdLabel, type: "text", placeholder: "VD: HS2027001", autoComplete: "off", maxLength: 25, pattern: studentIdPattern, title: "Tối đa 25 ký tự, bắt đầu bằng chữ hoặc số." },
  { name: "phone", label: "Số điện thoại", type: "tel", placeholder: "0901234567", autoComplete: "tel", maxLength: vietnamPhoneMaxLength, title: invalidVietnamPhone },
  { name: "email", label: "Email", type: "email", placeholder: "ban@example.com", autoComplete: "email", maxLength: 254 },
] as const;

export type Field = (typeof fields)[number]["name"];
export const registrationPolicyVersion = "registration-v2";
export type Registration = Record<Field, string>;
export type RegistrationState = {
  status: "idle" | "error" | "sent" | "preview";
  email?: string;
  values?: Registration;
  errors?: Partial<Record<Field | "password" | "consent", string>>;
  consentAccepted?: boolean;
  message?: string;
};

export function registrationNameError(value: string) {
  const name = value.trim().normalize("NFC");
  if (name && !nameCharacters.test(name)) return "Không được nhập số hoặc ký tự đặc biệt.";
  if (!validName.test(name)) return "Nhập ít nhất 2 chữ cái.";
}

export function normalizePhone(value: string) {
  const digits = value.replace(/[ ().-]/g, "");
  if (vietnamMobileNumber.test(digits)) return "+84" + digits;
  return /^0\d{9,10}$/.test(digits) ? "+84" + digits.slice(1) : digits;
}

export function readVietnamMobile(value: string) {
  const phone = normalizePhone(value);
  if (phone.startsWith("+84") && vietnamMobileNumber.test(phone.slice(3))) return phone;
}

export function isValidEmail(value: string) {
  return value.length <= 254 && /^[a-z0-9!#$%&'*+/=?^`{|}~_.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value);
}

export function registrationEmailError(value: string) {
  const [local, domain] = value.trim().toLowerCase().split("@");
  if (!isValidEmail(value.trim()) || local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..") ||
      domain.split(".").some(label => label.length > 63 || label.startsWith("-") || label.endsWith("-"))) {
    return "Nhập địa chỉ email hợp lệ.";
  }
}

export const earliestBirthYear = 1900;
export function todayInVietnam() {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format();
}

export const signupAgeRequirement = "Người đăng ký phải từ đủ 18 tuổi.";

export function latestSignupBirthDate(today: string) {
  const [year, month, day] = today.split("-").map(Number);
  const birthYear = year - 18;
  const lastDayOfMonth = new Date(Date.UTC(birthYear, month, 0)).getUTCDate();
  return new Date(Date.UTC(birthYear, month - 1, Math.min(day, lastDayOfMonth))).toISOString().slice(0, 10);
}

export function readRegistration(form: FormData, { signup = false } = {}) {
  const errors: NonNullable<RegistrationState["errors"]> = {};
  const values = Object.fromEntries(fields.map(({ name, label, maxLength }) => {
    const input = form.get(name);
    const value = typeof input === "string" ? input.trim() : "";
    if (value.length > maxLength) errors[name] = `${label} chỉ được dài tối đa ${maxLength} ký tự.`;
    return [name, value.slice(0, maxLength)];
  })) as Registration;
  const data = { ...values };

  for (const name of ["lastName", "firstName"] as const) {
    const value = data[name].normalize("NFC").replace(/ +/g, " ");
    const error = registrationNameError(value);
    if (error) errors[name] ??= error;
    data[name] = value;
  }
  if (`${data.lastName} ${data.firstName}`.length > 100) errors.firstName ??= "Họ và tên chỉ được dài tối đa 100 ký tự.";

  const today = todayInVietnam();
  const date = new Date(data.birthDate + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.birthDate) || !Number.isFinite(date.valueOf()) ||
      date.toISOString().slice(0, 10) !== data.birthDate || data.birthDate < `${earliestBirthYear}-01-01` || data.birthDate > today) {
    errors.birthDate ??= "Chọn ngày sinh hợp lệ và không ở tương lai.";
  } else if (signup && data.birthDate > latestSignupBirthDate(today)) {
    errors.birthDate ??= signupAgeRequirement;
  }

  const phone = readVietnamMobile(data.phone);
  if (phone) data.phone = phone;
  else errors.phone ??= invalidVietnamPhone;

  data.email = data.email.toLowerCase();
  const emailError = registrationEmailError(data.email);
  if (emailError) errors.email ??= emailError;

  data.studentId = data.studentId.toUpperCase();
  if (values.studentId && !new RegExp(`^${studentIdPattern}$`).test(values.studentId)) {
    errors.studentId ??= "Dùng tối đa 25 ký tự và bắt đầu bằng chữ hoặc số.";
  }

  return { data, errors, values };
}
export const verificationMinutes = 5;
export const verificationDuration = verificationMinutes * 60_000;
export const passwordResetMinutes = 15;
export const passwordResetDuration = passwordResetMinutes * 60_000;
export const participantAvatarMaxBytes = 800 * 1024;
export const participantPasswordMin = 10;
export const participantPasswordMax = 30;
export const participantPasswordPattern = String.raw`(?=.*\p{Lu})(?=.*\p{Ll})(?=.*[0-9])(?=.*[\p{P}\p{S}]).+`;
export const participantPasswordRule = `Dùng ${participantPasswordMin}–${participantPasswordMax} ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.`;
export const participantPasswordMismatch = "Mật khẩu xác nhận không khớp với mật khẩu mới.";
const validParticipantPassword = new RegExp(`^(?:${participantPasswordPattern})$`, "u");
export function isParticipantPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= participantPasswordMin &&
    value.length <= participantPasswordMax && validParticipantPassword.test(value);
}
export const passwordMax = 128;
export type DeliveryMode = "smtp" | "preview";


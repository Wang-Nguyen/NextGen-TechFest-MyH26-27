export const studentIdLabel = "Mã số học sinh (Nếu có)";
const nameLetter = String.raw`\p{L}\p{M}*`;
const nameCharacters = new RegExp(`^${nameLetter}(?: *${nameLetter})*$`, "u");
export const registrationNamePattern = ` *${nameLetter}(?: *${nameLetter})+ *`;
const validName = new RegExp(`^${registrationNamePattern}$`, "u");
const signupNamePattern = ` *${nameLetter}(?: *${nameLetter}){2,} *`;
const validSignupName = new RegExp(`^${signupNamePattern}$`, "u");
const vietnamMobileCodes = [
  "3[2-9]|86|9[678]", // Viettel
  "8[1-5]|88|9[14]", // VinaPhone
  "70|7[6-9]|89|9[03]", // MobiFone and its shared ranges
  "5[268]|92", // Vietnamobile
  "59|99", // Gmobile
  "87|55|75", // iTel, Wintel, Pottel
].join("|");
const vietnamPhonePattern = `0?(?:${vietnamMobileCodes})[0-9]{7}`;
const invalidVietnamPhone = "Nhập số di động Việt Nam hợp lệ.";
export const studentIdPattern = String.raw`[A-Za-z0-9][A-Za-z0-9._\/\-]{0,24}`;
const supportedRegistrationDomains = [
  "gmail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "outlook.co.uk",
  "yahoo.com", "myyahoo.com", "yahoo.co.uk", "yahoo.fr",
  "icloud.com", "me.com", "mac.com",
  "proton.me", "protonmail.com", "pm.me", "protonmail.ch",
] as const;

export const fields = [
  { name: "lastName", label: "Họ", type: "text", placeholder: "Nguyễn", autoComplete: "family-name", maxLength: 60, pattern: signupNamePattern },
  { name: "firstName", label: "Tên", type: "text", placeholder: "Minh Anh", autoComplete: "given-name", maxLength: 60, pattern: signupNamePattern },
  { name: "birthDate", label: "Ngày tháng năm sinh", maxLength: 10 },
  { name: "studentId", label: studentIdLabel, type: "text", placeholder: "VD: HS2027001", autoComplete: "off", maxLength: 25, pattern: studentIdPattern, title: "Tối đa 25 ký tự, bắt đầu bằng chữ hoặc số." },
  { name: "phone", label: "Số điện thoại", type: "tel", placeholder: "901234567", autoComplete: "tel-national", inputMode: "numeric", maxLength: 10, pattern: vietnamPhonePattern, title: invalidVietnamPhone },
  { name: "email", label: "Email", type: "email", placeholder: "ban@gmail.com", autoComplete: "email", maxLength: 254 },
] as const;

export type Field = (typeof fields)[number]["name"];
export const registrationPolicyVersion = "registration-v1";
export type Registration = Record<Field, string>;
export type RegistrationState = {
  status: "idle" | "error" | "sent" | "preview";
  email?: string;
  values?: Registration;
  errors?: Partial<Record<Field | "password" | "consent", string>>;
  consentAccepted?: boolean;
  message?: string;
};

export function registrationNameError(value: string, signup = true) {
  const name = value.trim().normalize("NFC");
  if (name && !nameCharacters.test(name)) return "Không được nhập số hoặc ký tự đặc biệt.";
  if (signup) return validSignupName.test(name) ? undefined : "Vui lòng kiểm tra lại thông tin này.";
  if (!validName.test(name)) return "Nhập ít nhất 2 chữ cái.";
}

export function normalizePhone(value: string) {
  const digits = value.replace(/[ ().-]/g, "");
  return /^0\d{9,10}$/.test(digits) ? "+84" + digits.slice(1) : digits;
}

export function isValidEmail(value: string) {
  return value.length <= 254 && /^[a-z0-9!#$%&'*+/=?^`{|}~_.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value);
}

function registrationEmailError(value: string) {
  const [local, domain] = value.trim().toLowerCase().split("@");
  if (!isValidEmail(value.trim()) || local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..") ||
      domain.split(".").some(label => label.length > 63 || label.startsWith("-") || label.endsWith("-"))) {
    return "Nhập địa chỉ email hợp lệ.";
  }
  if (!supportedRegistrationDomains.some(supported => supported === domain)) {
    return "Địa chỉ email này chưa được hỗ trợ. Hãy dùng một địa chỉ email khác.";
  }
}

export const earliestBirthYear = 1900;
export function todayInVietnam() {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format();
}

export const signupAgeRequirement = "Người đăng ký phải trên 18 tuổi.";

export function latestSignupBirthDate(today: string) {
  const [year, month, day] = today.split("-").map(Number);
  return new Date(Date.UTC(year - 18, month - 1, day - 1)).toISOString().slice(0, 10);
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
    const error = registrationNameError(value, signup);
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

  if (!new RegExp(`^${vietnamPhonePattern}$`).test(data.phone)) {
    errors.phone ??= invalidVietnamPhone;
  }
  data.phone = "+84" + data.phone.replace(/^0/, "");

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

export function participantRecoveryIdentity(input: unknown) {
  if (typeof input !== "string" || input.length > 254) return;
  const value = input.trim().toLowerCase();
  if (isValidEmail(value)) return { kind: "email", value } as const;

  const phone = value.replace(/[\s().-]/g, "").replace(/^(?:\+?84|0)(?=\d{9}$)/, "");
  if (new RegExp(`^(?:${vietnamMobileCodes})[0-9]{7}$`).test(phone)) return { kind: "phone", value: phone } as const;
}
export const participantPasswordMin = 10;
export const participantPasswordMax = 30;
export const participantPasswordPattern = String.raw`(?=.*\p{Lu})(?=.*\p{Ll})(?=.*[0-9])(?=.*[\p{P}\p{S}]).+`;
export const participantPasswordRule = `Dùng ${participantPasswordMin}–${participantPasswordMax} ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.`;
const validParticipantPassword = new RegExp(`^(?:${participantPasswordPattern})$`, "u");
export function isParticipantPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= participantPasswordMin &&
    value.length <= participantPasswordMax && validParticipantPassword.test(value);
}
export const passwordMax = 128;
export type DeliveryMode = "smtp" | "preview";


export const assessmentImportColumns = ["Câu hỏi", "A", "B", "C", "D", "Đáp án đúng"] as const;
export const enrolmentImportColumns = ["STT", "Họ và tên", "Ngày tháng năm sinh", "Mã số học sinh/sinh viên", "Số điện thoại", "Email", "Ghi chú"] as const;
export const legacyEnrolmentColumns = ["STT", "Họ và tên", "Mã số học sinh/sinh viên", "Ngày tháng năm sinh", "Ghi chú"] as const;
export const assessmentChoices = ["A", "B", "C", "D"] as const;
export const assessmentLetters = [...assessmentChoices, "E", "F", "G", "H", "I", "J"] as const;
export const adminWorkbookMaxBytes = 1024 * 1024;

export const recognizedQuestionLimit = 30;

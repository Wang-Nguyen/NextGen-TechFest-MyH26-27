import type { Role, Viewer } from "./admin-operations";

export const capabilities = {
  reports: ["Báo cáo tổng hợp và xuất CSV", "operations coordinator school auditor"],
  author: ["Soạn bài, gửi duyệt và quản lý tệp riêng", "editor operations"],
  moderate: ["Duyệt, trả và xuất bản tin", "approver"],
  check: ["Điểm danh tại điểm phụ trách", "operations coordinator checkin"],
  progress: ["Ghi nhận bài đánh giá", "operations mentor"],
  grade: ["Chấm bài dự thi được giao", "judge"],
  mentor: ["Quản lý lịch Mentor cá nhân", "mentor"],
  work: ["Nhận và xử lý công việc được giao", "operations coordinator checkin school mentor judge editor approver"],
  delegate: ["Giao và duyệt việc theo chương trình", "operations coordinator school mentor judge editor approver"],
  programs: ["Quản lý chương trình", "operations coordinator"],
  schools: ["Quản lý đoàn trường", "operations"],
  assessment: ["Xem đánh giá theo phạm vi", "operations coordinator school mentor"],
  contest: ["Quản lý hoặc xem bài thi được giao", "operations judge"],
  audit: ["Nhật ký hệ thống", ""],
  accounts: ["Tài khoản và phân quyền", ""],
} as const;
export type Capability = keyof typeof capabilities;
export function eligible(role: Role, key: Capability) {
  if (!Object.hasOwn(capabilities,key)) return false;
  if (role==="super") return true;
  if (role==="administrator") return key!=="audit" && key!=="accounts";
  if (role==="editor") return key==="author";
  return  capabilities[key][1].split(" ").includes(role);
}
export function permitted(v: Viewer, key: Capability) {
  return eligible(v.role,key) && !v.revoked?.includes(key);
}
export function scopeLabel(role:Role,key:Capability) {
  if (!eligible(role,key)) return "—";
  if (role==="administrator" || role==="super") return "Toàn hệ thống";
  if (key==="author" || key==="mentor") return "Cá nhân";
  if (key==="work" || key==="delegate" || role==="judge") return "Phân công";
  if (role==="school") return "Trường";
  if (role==="auditor") return "Theo phạm vi";
  if (["mentor","coordinator","checkin"].includes(role)) return "Trường hoặc đơn vị";
  return "Toàn hệ thống";
}

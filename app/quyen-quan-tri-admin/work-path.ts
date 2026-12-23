import { adminPath } from "@/lib/admin-path";

export const workKinds = { events: "ngay-hoi", contests: "cuoc-thi", tests: "bai-danh-gia" } as const;
export type WorkKind = keyof typeof workKinds;

export function workPath(kind: WorkKind, id: string) {
  return `${adminPath}/chuong-trinh/${workKinds[kind]}/${encodeURIComponent(id)}/cong-viec`;
}

export function readPersonalCode(payload: string) {
  return /^TF-USER-([a-f0-9]{32})$/i.exec(payload.trim())?.[1].toLowerCase();
}

const prefix = "TF-REG-";

export function programAttendancePayload(code: string) {
  return prefix + code;
}

export function readProgramAttendanceCode(payload: string) {
  return /^TF-REG-([a-f0-9]{32})$/i.exec(payload.trim())?.[1].toLowerCase();
}

export function readAttendancePassCode(payload: string) {
  return /^TF-(?!REG-)[a-z0-9][a-z0-9-]{0,36}$/i.exec(payload.trim())?.[0].toUpperCase();
}

export type SharedAttendanceTarget = { direction: "check-in" | "check-out" | "activity"; token: string };

export function sharedAttendanceTarget(direction: unknown, token: unknown): SharedAttendanceTarget | undefined {
  if ((direction === "check-in" || direction === "check-out" || direction === "activity") && typeof token === "string" && /^[a-f0-9]{48}$/.test(token)) {
    return { direction, token };
  }
}

export function sharedAttendancePath(direction: SharedAttendanceTarget["direction"], token: string) {
  return `/diem-danh-chuong-trinh/${direction}/${token}`;
}

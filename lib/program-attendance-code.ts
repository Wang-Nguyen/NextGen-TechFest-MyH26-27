const prefix = "TF-REG-";

export function programAttendancePayload(code: string) {
  return prefix + code;
}

export function readProgramAttendanceCode(payload: string) {
  return /^TF-REG-([a-f0-9]{32})$/i.exec(payload.trim())?.[1].toLowerCase();
}

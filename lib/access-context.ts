import { sharedAttendancePath, sharedAttendanceTarget } from "./program-attendance-code";

export type AccessContext =
  | { destination: "nop-bai"; site: string }
  | { destination: "dat-lich" }
  | { destination: "du-thi"; track?: string }
  | { destination: "trai-nghiem"; site:string }
  | { destination: "ngay-hoi"; site: string }
  | { destination: "diem-danh"; direction: "check-in" | "check-out" | "activity"; token: string };

export type AccessQuery = { "chuyen-den"?: unknown; "hang-muc"?: unknown; diem?: unknown; "thao-tac"?: unknown; "ma-qr"?: unknown };

export function programId(value: unknown) {
  return typeof value === "string" && /^[a-z0-9-]{1,80}$/i.test(value) ? value : undefined;
}

export function accessContext(query: AccessQuery): AccessContext | undefined {
  const destination = query["chuyen-den"];
  switch (destination) {
    case "dat-lich": return { destination };
    case "du-thi": return { destination, track: programId(query["hang-muc"]) };
    case "nop-bai":
    case "trai-nghiem":
    case "ngay-hoi": {
      const site = programId(query.diem);
      return site ? { destination, site } : undefined;
    }
    case "diem-danh": {
      const target = sharedAttendanceTarget(query["thao-tac"], query["ma-qr"]);
      return target ? { destination, ...target } : undefined;
    }
  }
}

export function accessContextFromFields(fields: FormData | URLSearchParams) {
  return accessContext({ "chuyen-den": fields.get("chuyen-den"), "hang-muc": fields.get("hang-muc"), diem: fields.get("diem"),
    "thao-tac": fields.get("thao-tac"), "ma-qr": fields.get("ma-qr") });
}

export function accessContextParams(context: AccessContext | undefined) {
  const params = new URLSearchParams();
  if (!context) return params;
  params.set("chuyen-den", context.destination);
  if (context.destination === "du-thi" && context.track) params.set("hang-muc", context.track);
  if ("site" in context) params.set("diem", context.site);
  if (context.destination === "diem-danh") {
    params.set("thao-tac", context.direction);
    params.set("ma-qr", context.token);
  }
  return params;
}

export function accessAuthPath(path: "/dang-nhap" | "/tai-khoan" | "/dang-ky-ngay-hoi" | "/quen-mat-khau", context?: AccessContext) {
  return context ? `${path}?${accessContextParams(context)}` : path;
}

export function contestEntryPath(track?: string) {
  return track ? `/dang-ky-du-thi?${new URLSearchParams({ "hang-muc": track })}` : "/dang-ky-du-thi";
}

export function festivalEntryPath(site: string) {
  return `/ngay-hoi/${encodeURIComponent(site)}/dang-ky`;
}

export function accessDestination(context: AccessContext) {
  switch (context.destination) {
    case "nop-bai": return "/trai-nghiem/qr/" + encodeURIComponent(context.site);
    case "dat-lich": return "/dat-lich";
    case "du-thi": return contestEntryPath(context.track);
    case "trai-nghiem": return "/trai-nghiem#experience-"+encodeURIComponent(context.site);
    case "ngay-hoi": return festivalEntryPath(context.site);
    case "diem-danh": return sharedAttendancePath(context.direction, context.token);
  }
}

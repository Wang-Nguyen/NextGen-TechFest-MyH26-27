export type AccessContext =
  | { destination: "du-thi"; track?: string }
  | { destination: "ngay-hoi"; site: string };

export type AccessQuery = { "chuyen-den"?: unknown; "hang-muc"?: unknown; diem?: unknown };

export function programId(value: unknown) {
  return typeof value === "string" && /^[a-z0-9-]{1,80}$/i.test(value) ? value : undefined;
}

export function accessContext(query: AccessQuery): AccessContext | undefined {
  const destination = query["chuyen-den"];
  switch (destination) {
    case "du-thi": return { destination, track: programId(query["hang-muc"]) };
    case "ngay-hoi": {
      const site = programId(query.diem);
      return site ? { destination, site } : undefined;
    }
  }
}

export function accessContextFromFields(fields: FormData | URLSearchParams) {
  return accessContext({ "chuyen-den": fields.get("chuyen-den"), "hang-muc": fields.get("hang-muc"), diem: fields.get("diem") });
}

export function accessContextParams(context: AccessContext | undefined) {
  const params = new URLSearchParams();
  if (!context) return params;
  params.set("chuyen-den", context.destination);
  if (context.destination === "du-thi" && context.track) params.set("hang-muc", context.track);
  if (context.destination === "ngay-hoi") params.set("diem", context.site);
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
    case "du-thi": return contestEntryPath(context.track);
    case "ngay-hoi": return festivalEntryPath(context.site);
  }
}

export function articleSlug(title: string) {
  return title.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 42).replace(/-+$/, "");
}

export function articlePublicPath(id: unknown, slug: unknown) {
  return `/tin-tuc/${slug ? `${slug}--` : ""}${id}`;
}

export function articleRouteId(segment: string) {
  const suffix = segment.match(/--([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/);
  return suffix?.[1] ?? segment;
}

export type ArticleFormat = "rich" | "document" | "video";
const editorialDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
});

export function articleFormat(value: unknown): ArticleFormat {
  return value === "document" || value === "video" ? value : "rich";
}

export function articleDateValue(value: unknown) {
  if (value == null) return "";
  const parts = Object.fromEntries(editorialDate.formatToParts(Number(value)).map(({ type, value }) => [type, value]));
  return parts.year + "-" + parts.month + "-" + parts.day;
}

export function parseArticleDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1000-01-01") return;
  const timestamp = Date.parse(value + "T12:00:00+07:00");
  if (Number.isFinite(timestamp) && articleDateValue(timestamp) === value) return timestamp;
}

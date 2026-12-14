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

export const adminListPageSize = 5;

export function paginate<T>(items: readonly T[], requestedPage: number, pageSize = adminListPageSize) {
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(Math.max(requestedPage, 1), pages) : 1;
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page, pages, total: items.length };
}

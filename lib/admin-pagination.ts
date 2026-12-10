export const adminListPageSize = 5;

export function pageWindow(total: number, requestedPage: number, pageSize = adminListPageSize) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(Math.max(requestedPage, 1), pages) : 1;
  return { page, pages, start: (page - 1) * pageSize };
}

export function paginate<T>(items: readonly T[], requestedPage: number, pageSize = adminListPageSize) {
  const { page, pages, start } = pageWindow(items.length, requestedPage, pageSize);
  return { items: items.slice(start, start + pageSize), page, pages, total: items.length };
}

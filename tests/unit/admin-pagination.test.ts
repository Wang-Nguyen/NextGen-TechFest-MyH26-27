import { describe, expect, it } from "vitest";
import { adminListPageSize, paginate } from "../../lib/admin-pagination";

describe("admin list pagination", () => {
  it("shows at most five records and includes the remaining record on the next page", () => {
    const records = ["one", "two", "three", "four", "five", "six"];

    expect(adminListPageSize).toBe(5);
    expect(paginate(records, 1)).toMatchObject({ items: records.slice(0, 5), page: 1, pages: 2, total: 6 });
    expect(paginate(records, 2)).toMatchObject({ items: ["six"], page: 2, pages: 2, total: 6 });
  });

  it("clamps invalid page requests to a valid page", () => {
    expect(paginate(["one"], 0).page).toBe(1);
    expect(paginate(["one"], 50).page).toBe(1);
    expect(paginate(["one"], Number.NaN).page).toBe(1);
  });
});

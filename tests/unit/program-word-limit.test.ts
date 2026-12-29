import { expect, it } from "vitest";
import { contestFields, eventFields, programWordError } from "../../lib/program-editorial";

it("limits only the five long program fields by words", () => {
  expect([...eventFields, ...contestFields].filter(([, limit]) => limit === "words").map(([name]) => name))
    .toEqual(["participation", "preparation", "highlights", "prizes", "theme"]);
});

it("accepts 50,000 words across lines and rejects the next word", () => {
  const text = "Ngày  hội\n\t".repeat(25_000);
  expect(programWordError(text)).toBe("");
  expect(programWordError(text + "mới")).toBe("Nhập tối đa 50.000 từ.");
  expect(programWordError("a ".repeat(50_000) + "b")).toBeTruthy();
  expect(programWordError("a\0b")).toBeTruthy();
});

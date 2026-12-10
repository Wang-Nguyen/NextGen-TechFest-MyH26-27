import { expect, test } from "@playwright/test";

const publicPaths = [
  "/", "/gioi-thieu", "/huong-dan", "/ngay-hoi", "/cuoc-thi", "/cuoc-thi/ket-qua",
  "/dang-ky-du-thi", "/dang-ky-ngay-hoi", "/dang-nhap", "/danh-gia", "/cong-truong",
  "/tin-tuc", "/chinh-sach-bao-mat", "/dieu-khoan-va-dieu-kien",
];

test("public pages render and legacy entry points resolve", async ({ request }) => {
  for (const path of publicPaths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).toContain("<main");
  }
  for (const [path, destination] of [
    ["/login", "/dang-nhap"], ["/quyen-rieng-tu", "/chinh-sach-bao-mat"],
    ["/admin", "/quyen-quan-tri-admin"], ["/quan-tri", "/quyen-quan-tri-admin"],
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBeGreaterThanOrEqual(300);
    expect(response.status(), path).toBeLessThan(400);
    expect(response.headers().location).toBe(destination);
  }
});

test("home and admin sign-in fit the supported viewport widths", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  for (const [name, route] of [["home", "/"], ["admin-login", "/quyen-quan-tri-admin"]]) {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: testInfo.outputPath(`${name}-${width}.png`), animations: "disabled" });
    }
  }
  expect(pageErrors).toEqual([]);
});

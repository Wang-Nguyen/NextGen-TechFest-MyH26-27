import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const publicPaths = [
  "/", "/gioi-thieu", "/huong-dan", "/ngay-hoi", "/cuoc-thi", "/cuoc-thi/ket-qua",
  "/dang-ky-du-thi", "/dang-ky-ngay-hoi", "/dang-nhap", "/danh-gia", "/cong-truong",
  "/tin-tuc", "/chinh-sach-bao-mat", "/dieu-khoan-va-dieu-kien",
];

test("public pages render and legacy entry points resolve", async ({ request }) => {
  for (const path of publicPaths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html, path).toContain('class="frame-footer"');
    expect(html, path).toContain('href="/#hoi-dap"');
    expect(html, path).toContain("<main");
    if (path === "/gioi-thieu") {
      expect(html).toContain("/techfest/about/hero.webp");
      expect(html).not.toContain('class="site-news"');
      expect(html).not.toContain('class="container news-feed page-news"');
    }
    if (path === "/ngay-hoi") {
      expect(html).toContain("/techfest/events/calendar.webp");
      expect(html).toContain('id="dang-ky"');
    }
    if (path === "/cuoc-thi") expect(html).toContain('id="hang-muc"');
    if (["/danh-gia", "/tin-tuc", "/huong-dan", "/cong-truong"].includes(path)) {
      expect(html, path).toContain("/techfest/home/hero.mp4");
    }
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

test("homepage banner loops automatically without playback controls", async ({ page }) => {
  await page.goto("/");
  const video = page.locator(".home-stage video");
  await expect(video).toHaveJSProperty("autoplay", true);
  await expect(video).toHaveJSProperty("loop", true);
  await expect(video).toHaveJSProperty("muted", true);
  await expect(video).toHaveJSProperty("controls", false);
  await expect(page.locator(".home-stage-art button")).toHaveCount(0);
});

test("homepage links have no hover underline and the header opens TechFest sign-in", async ({ page }) => {
  await page.goto("/");
  for (const selector of [".tf-btn", ".frame-tests a", ".frame-footer nav a", ".home-zone-copy a"]) {
    const link = page.locator(selector).first();
    await link.hover();
    await expect(link).toHaveCSS("text-decoration-line", "none");
  }
  const login = page.locator(".festival-header").getByRole("link", { name: "Đăng nhập", exact: true });
  await expect(login).toHaveAttribute("href", "/dang-nhap");
  await login.click();
  await expect(page).toHaveURL(/\/dang-nhap$/);
});

test("participation steps expand on hover and keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const steps = page.locator(".tf-step-grid button");
  await expect(steps).toHaveCount(5);
  for (const index of [0, 1, 2, 3, 4]) {
    const step = steps.nth(index);
    await step.hover();
    await expect(step).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => step.evaluate(el => el.clientWidth)).toBeGreaterThan(350);
  }
  await page.mouse.move(0, 0);
  await steps.first().focus();
  await page.keyboard.press("Tab");
  await expect(steps.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".orbit-track").first()).toHaveCSS("animation-name", "none");
  await expect(page.locator(".join-art i").first()).toHaveCSS("animation-name", "none");
});

test("home and admin sign-in fit the supported viewport widths", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  for (const [name, route] of [["home", "/"], ["admin-login", "/quyen-quan-tri-admin"]]) {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    if (name === "home") {
      const directories = page.locator(".festival-home .program-directory");
      await expect(directories).toHaveCount(3);
      await expect(directories.getByRole("search", { includeHidden: true })).toHaveCount(0);
    }
    for (const width of [320, 360, 390, 768, 1024, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (name === "home") {
        await expect(page.locator(".home-zone")).toHaveCount(3);
        expect(await page.locator(".home-calendar .program-directory-item").count()).toBeLessThanOrEqual(4);
        await expect(page.locator(".tf-highlights").getByRole("link", { name: "Xem tất cả", exact: true })).toBeVisible();
      }
      if (name === "admin-login") {
        const homeLink = page.locator(".admin-login-home");
        const body = page.locator(".admin-login-body");
        const linkBounds = await homeLink.boundingBox();
        const bodyBounds = await body.boundingBox();
        if (!linkBounds || !bodyBounds) throw new Error("Admin login home link and body must be visible.");
        expect(Math.abs(
          linkBounds.x + linkBounds.width / 2 - (bodyBounds.x + bodyBounds.width / 2),
        )).toBeLessThan(1);
      }
      await page.screenshot({ path: testInfo.outputPath(`${name}-${width}.png`), animations: "disabled", caret: "initial" });
    }
  }
  expect(pageErrors).toEqual([]);
});

test("program lists search without accents and paginate by viewport width", async ({ page, request }, testInfo) => {
  test.setTimeout(120_000);
  expect((await request.get("/")).status()).toBe(200);
  const prefix = randomUUID().slice(0, 8);
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000");
  const ids = Array.from({ length: 7 }, (_, index) => `program-${prefix}-${index + 1}`);
  try {
    database.exec("BEGIN IMMEDIATE");
    const firstVersion = Number(database.prepare("SELECT COALESCE(MAX(version), 0) AS v FROM ops_banks WHERE track='digital'").get()?.v);
    for (const [index, id] of ids.entries()) {
      const title = `Sáng tạo ${prefix} ${index + 1}`;
      database.prepare("INSERT INTO ops_sites VALUES(?,?,'Hội trường','2099-06-03',100,'published')").run(id, title);
      database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
        VALUES(?,1,?,'Hội trường','2099-06-03',100,?)`).run(id, title, index + 1);
      database.prepare("INSERT INTO ops_tracks VALUES(?,?,'Thể lệ',100)").run(id, title);
      database.prepare("INSERT INTO ops_track_approvals(track_id,author,deadline,approved_at) VALUES(?,'test',?,1)")
        .run(id, Date.parse("2099-06-03T00:00:00Z"));
      database.prepare("INSERT INTO ops_track_editorial VALUES(?,'{}',?)").run(id, index + 1);
      database.prepare(`INSERT INTO ops_banks(id,track,version,title,questions,author,status,published_at)
        VALUES(?,'digital',?,?,'Câu hỏi','test','approved',?)`).run(id, firstVersion + index + 1, title, index + 1);
    }
    database.exec("COMMIT");

    const directories = [
      ["/ngay-hoi", "ngày hội"], ["/cuoc-thi", "hạng mục"], ["/danh-gia", "bài đánh giá"],
    ] as const;
    for (const [route, name] of directories) {
      await page.setViewportSize({ width: 1280, height: 850 });
      await page.goto(route);
      const search = page.getByRole("search", { name: `Tìm kiếm ${name}`, exact: true });
      const list = page.locator(".program-directory").filter({ has: search });
      const cards = list.getByRole("article");
      const input = search.getByRole("searchbox");
      const next = list.getByRole("button", { name: "Trang sau" });
      const prev = list.getByRole("button", { name: "Trang trước" });

      await input.fill(`sang tao ${prefix}`);
      await search.getByRole("button", { name: "Tìm kiếm" }).click();
      await expect(cards).toHaveCount(6);
      await expect(cards.first()).toContainText(`Sáng tạo ${prefix} 7`);
      if (route === "/ngay-hoi") {
        const title = (await list.getByRole("heading", { name: "Lịch ngày hội" }).boundingBox())!;
        const searchBox = (await search.boundingBox())!;
        const directory = (await list.locator(".events-rows").boundingBox())!;
        expect(searchBox.x).toBeCloseTo(directory.x, 0);
        expect(searchBox.x + searchBox.width).toBeCloseTo(directory.x + directory.width, 0);
        expect(searchBox.y + searchBox.height).toBeLessThanOrEqual(title.y);
        const count = (await list.locator("[aria-live='polite']").boundingBox())!;
        const pager = (await list.getByRole("navigation", { name: "Phân trang ngày hội" }).boundingBox())!;
        expect(count.y).toBeGreaterThanOrEqual(pager.y + pager.height);
        expect(count.x + count.width / 2).toBeCloseTo(directory.x + directory.width / 2, 0);
      }
      if (route === "/cuoc-thi") {
        const title = (await list.getByRole("heading", { name: "Hạng mục đã công bố" }).boundingBox())!;
        const searchBox = (await search.boundingBox())!;
        const ranking = page.locator(".interior-hero").getByRole("link", { name: "Bảng xếp hạng" });
        const rankingBox = (await ranking.boundingBox())!;
        expect(searchBox.y + searchBox.height).toBeLessThanOrEqual(title.y);
        expect(rankingBox.y + rankingBox.height).toBeLessThanOrEqual(searchBox.y);
        await expect(ranking).toHaveAttribute("href", "/cuoc-thi/ket-qua");
        await expect(list.getByRole("link", { name: "Bảng xếp hạng" })).toHaveCount(0);
      }
      await list.screenshot({ path: testInfo.outputPath(`program-list-${route.slice(1)}-desktop.png`), animations: "disabled" });
      await next.click();
      await expect(cards).toHaveCount(1);
      await expect(next).toBeDisabled();
      await prev.click();
      await expect(cards).toHaveCount(6);

      await page.setViewportSize({ width: 375, height: 850 });
      await expect(cards).toHaveCount(5);
      if (route === "/ngay-hoi") {
        const title = (await list.getByRole("heading", { name: "Lịch ngày hội" }).boundingBox())!;
        const searchBox = (await search.boundingBox())!;
        expect(searchBox.y + searchBox.height).toBeLessThanOrEqual(title.y);
      }
      await next.click();
      await expect(cards).toHaveCount(2);
      await input.fill(`sang tao ${prefix} 7`);
      await input.press("Enter");
      await expect(cards).toHaveCount(1);
      await expect(cards.first()).toContainText(`Sáng tạo ${prefix} 7`);
      await expect(next).toHaveCount(0);
      if (route === "/ngay-hoi") {
        const card = (await cards.first().boundingBox())!;
        const count = (await list.locator("[aria-live='polite']").boundingBox())!;
        const directory = (await list.boundingBox())!;
        expect(count.y).toBeGreaterThanOrEqual(card.y + card.height);
        expect(count.x + count.width / 2).toBeCloseTo(directory.x + directory.width / 2, 0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      await list.screenshot({ path: testInfo.outputPath(`program-list-${route.slice(1)}-mobile.png`), animations: "disabled" });
      if (route === "/cuoc-thi") {
        await input.fill(`không có kết quả ${prefix}`);
        await input.press("Enter");
        await expect(cards).toHaveCount(0);
        await expect(list.locator(".program-directory-footer[data-empty]")).toHaveText("Không tìm thấy hạng mục phù hợp.");
        await list.screenshot({ path: testInfo.outputPath("contest-empty-mobile.png"), animations: "disabled" });
        await page.locator(".interior-hero").getByRole("link", { name: "Bảng xếp hạng" }).click();
        await expect(page.getByRole("heading", { name: "Bảng xếp hạng" })).toBeVisible();
      }
    }
  } finally {
    if (database.isTransaction) database.exec("ROLLBACK");
    for (const id of ids) {
      database.prepare("DELETE FROM ops_banks WHERE id=?").run(id);
      database.prepare("DELETE FROM ops_track_editorial WHERE track_id=?").run(id);
      database.prepare("DELETE FROM ops_track_approvals WHERE track_id=?").run(id);
      database.prepare("DELETE FROM ops_tracks WHERE id=?").run(id);
      database.prepare("DELETE FROM ops_site_versions WHERE site_id=?").run(id);
      database.prepare("DELETE FROM ops_sites WHERE id=?").run(id);
    }
    database.close();
  }
});

test("sitemap only includes public content and cron endpoints require authentication",async({request})=>{
  const sitemap=await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const xml=await sitemap.text();
  expect(xml).toContain("/ngay-hoi");
  expect(xml).not.toContain("quyen-quan-tri-admin");
  expect((await request.get("/api/cron/operations")).status()).toBe(401);
  expect(await (await request.get("/robots.txt")).text()).toContain("sitemap.xml");
});

test("competition preview connects category cards, rules, locations and local drafts", async ({ page }) => {
  await page.goto("/cuoc-thi");
  const tabs = page.locator(".comp-tabs");
  await tabs.getByRole("button", { name: "Thử thách tại ngày hội" }).click();
  await expect(page.locator(".comp-card")).toHaveCount(3);
  await page.locator(".comp-card").filter({ hasText: "Robotics" }).getByText("Xem thể lệ").click();
  await expect(page.locator("#the-le h2")).toHaveText("Robotics");
  await page.locator(".comp-region button").last().click();
  await expect(page.locator(".comp-places button").last()).toHaveAttribute("aria-pressed", "true");
  await page.locator("#contest-link").fill("https://example.org/demo");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải bản nháp" }).click();
  expect((await download).suggestedFilename()).toBe("techfest-ban-nhap.txt");
});

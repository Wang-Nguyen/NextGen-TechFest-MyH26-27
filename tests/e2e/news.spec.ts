import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("places published page news in the homepage cards or below the interior banner", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON");
  const id = randomUUID();
  const title = "Tin kiểm thử " + id;
  try {
    database.prepare("INSERT INTO ops_content(id,title,body,author,status,published_at) VALUES(?,?,?,'test','published',?)")
      .run(id, title, "Thông báo của Ban tổ chức.", Date.now());
    database.prepare("INSERT INTO ops_article_presentation(article_id,sitewide) VALUES(?,1)").run(id);
    for (const [path, name] of [["/", "Trang chủ"], ["/ngay-hoi", "Ngày hội"],
      ["/cuoc-thi", "Cuộc thi"], ["/danh-gia", "Đánh giá năng lực"], ["/huong-dan", "Hướng dẫn"], ["/cong-truong", "Trường học"]]) {
      database.prepare("INSERT INTO ops_article_category_links SELECT ?,id FROM ops_article_categories WHERE name=?").run(id, name);
      await page.goto(path);
      if (path === "/cuoc-thi") {
        await expect(page.locator(".page-news, .site-news")).toHaveCount(0);
        continue;
      }
      if (path === "/ngay-hoi") {
        await expect(page.locator(".page-news, .site-news")).toHaveCount(0);
        const banner = page.locator(".events-hero video");
        await expect(banner).toHaveJSProperty("muted", true);
        await expect(banner).toHaveJSProperty("loop", true);
        await expect(banner).toHaveJSProperty("autoplay", true);
        continue;
      }
      const section = page.locator(path === "/" ? ".home-news-area" : ".interior-hero + .page-news");
      if (path === "/") await expect(page.locator("#chuong-trinh-noi-bat ~ .home-news-faq .home-news-area")).toHaveCount(1);
      await expect(section.getByRole("link", { name: title })).toBeVisible();
      await expect(page.getByRole("heading", { name: title })).toHaveCount(1);
      if (path === "/") await expect(section.getByRole("link", { name: "Xem thêm" })).toHaveAttribute("href", "/tin-tuc");
      else await expect(section.getByRole("link", { name: "Xem tất cả tin" })).toHaveAttribute("href", /tin-tuc\/chuyen-muc/);
    }
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 850 });
      const news = page.locator(".page-news");
      const row = news.locator(".news-list-item").first();
      await expect(row.locator("img")).toHaveCount(0);
      await expect(row.locator(".news-row-label")).toContainText("Trường học");
      await expect(row.locator(".news-row-excerpt")).toHaveText("Thông báo của Ban tổ chức.");
      const arrow = (await row.locator("svg").boundingBox())!;
      const heading = (await row.getByRole("heading").boundingBox())!;
      expect(arrow.x).toBeGreaterThan(heading.x + heading.width);
      expect(await news.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      await news.screenshot({ path: testInfo.outputPath(`news-${width}.png`), animations: "disabled" });
    }
    database.prepare("UPDATE ops_content SET status='draft' WHERE id=?").run(id);
    await page.goto("/");
    await expect(page.locator(".home-news-area")).not.toContainText(title);
  } finally {
    database.prepare("DELETE FROM ops_content WHERE id=?").run(id);
    database.close();
  }
});

test("puts Trường học first under news on desktop and mobile", async ({ page }) => {
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/tin-tuc");
    const sections = page.getByRole("navigation", { name: "Chuyên mục tin tức" });
    await expect(sections.getByRole("link", { name: "Trường học", exact: true })).toHaveAttribute("href", /^\/tin-tuc\/chuyen-muc\//);
    await expect(sections.getByRole("link").first()).toHaveText("Tất cả tin");
    if (width === 375) await page.getByRole("button", { name: "Mở điều hướng" }).click();

    const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
    await expect(navigation.locator(":scope > a[href='/cong-truong']")).toHaveCount(0);
    await navigation.getByRole("button", { name: "Mở chuyên mục Tin tức" }).click();
    const school = navigation.locator("#news-category-menu").getByRole("link").first();
    await expect(school).toHaveText("Trường học");
    await school.click();
    await expect(page).toHaveURL(/\/cong-truong$/);
    await expect(page).toHaveTitle(/Trường học/);
    await expect(page.getByRole("heading", { name: "Dành cho giáo viên và nhà trường" })).toBeVisible();
  }
});

test("lists published news by date and keeps portrait covers in proportion", async ({ page }) => {
  await page.goto("/tin-tuc");
  const ids = { category: randomUUID(), newest: randomUUID(), older: randomUUID(), draft: randomUUID() };
  const titles = { newest: "Lịch trải nghiệm công nghệ TechFest", older: "Hướng dẫn tham gia TechFest", draft: "Bài viết nháp" };
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON");

  try {
    database.prepare("INSERT INTO ops_article_categories VALUES(?,?,?)").run(ids.category, "Thông báo thử nghiệm", ids.category);
    const insert = database.prepare("INSERT INTO ops_content (id,title,body,author,status,published_at) VALUES(?,?,?,?,?,?)");
    const link = database.prepare("INSERT INTO ops_article_category_links VALUES(?,?)");
    for (const [index, key] of (["newest", "older", "draft"] as const).entries()) {
      insert.run(ids[key], titles[key], "Nội dung giới thiệu chương trình trải nghiệm công nghệ.", "test",
        key === "draft" ? "draft" : "published", key === "draft" ? null : Date.now() - index * 86_400_000);
      link.run(ids[key], ids.category);
    }
    await page.goto("/huong-dan");
    await expect(page.locator(".site-news-categories").getByRole("link", { name: "Thông báo thử nghiệm" })).toBeVisible();
    const placement = database.prepare("INSERT INTO ops_article_presentation(article_id,sitewide) VALUES(?,1)");
    placement.run(ids.newest);
    placement.run(ids.draft);
    await page.goto("/");
    await expect(page.locator("#tin-tuc")).toContainText(titles.newest);
    await page.goto("/gioi-thieu");
    await expect(page.locator(".about-hero")).toBeVisible();
    await expect(page.locator(".page-news, .site-news")).toHaveCount(0);
    await page.goto("/huong-dan");
    const news = page.locator(".site-news");
    await expect(news).toContainText(titles.newest);
    await expect(news).not.toContainText(titles.older);
    await expect(news).not.toContainText(titles.draft);
    await expect(news).toContainText("Thông báo thử nghiệm");
    const portrait = await sharp("public/techfest/techfest-stage-workshop.webp").resize(540, 960).webp().toBuffer();
    database.prepare("INSERT INTO ops_article_covers VALUES(?,?,?)").run(ids.newest, "Học sinh thực hành công nghệ", portrait);

    await page.setViewportSize({ width: 375, height: 850 });
    await page.goto("/tin-tuc");
    const sections = page.getByRole("navigation", { name: "Chuyên mục tin tức" });
    await sections.getByRole("link", { name: "Thông báo thử nghiệm" }).click();
    await expect(page).toHaveURL(`/tin-tuc/chuyen-muc/${ids.category}`);
    await expect(sections.getByRole("link", { name: "Trường học", exact: true })).toHaveAttribute("href", /^\/tin-tuc\/chuyen-muc\//);
    const entries = page.locator(".news-list-item");
    await expect(entries.getByRole("heading")).toHaveText([titles.newest, titles.older]);
    await expect(entries.locator("img")).toHaveCount(0);
    await expect(entries.first().locator(".news-row-label")).toContainText("Thông báo thử nghiệm");
    await expect(entries.first().locator(".news-row-excerpt")).toContainText("Nội dung giới thiệu");

    await entries.first().getByRole("link", { name: titles.newest }).click();
    await expect(page.getByRole("heading", { level: 1, name: titles.newest })).toBeVisible();
    const cover = page.getByRole("img", { name: "Học sinh thực hành công nghệ" });
    await cover.evaluate(img => (img as HTMLImageElement).decode());
    const bounds = (await cover.boundingBox())!;
    expect(bounds.height).toBeLessThanOrEqual(440);
    expect(bounds.width / bounds.height).toBeCloseTo(540 / 960, 2);
    await expect(page.getByRole("region", { name: "Cùng chuyên mục" }).getByRole("link", { name: titles.older })).toBeVisible();
    expect((await page.request.get(`/tin-tuc/${ids.draft}`)).status()).toBe(404);
  } finally {
    database.prepare("DELETE FROM ops_content WHERE id IN (?,?,?)").run(ids.newest, ids.older, ids.draft);
    database.prepare("DELETE FROM ops_article_categories WHERE id=?").run(ids.category);
    database.close();
  }
});

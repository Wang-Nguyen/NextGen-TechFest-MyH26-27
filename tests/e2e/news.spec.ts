import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("only news routes show article feeds", async ({page}) => {
  for (const path of ["/", "/ngay-hoi", "/cuoc-thi", "/danh-gia", "/huong-dan", "/cong-truong", "/trai-nghiem"]) {
    await page.goto(path);
    await expect(page.locator(".home-news-area, .page-news, .site-news")).toHaveCount(0);
    if (path === "/ngay-hoi") {
      const banner = page.locator(".events-hero video");
      for (const property of ["muted","loop","autoplay"]) await expect(banner).toHaveJSProperty(property,true);
    }
  }
});

test("school information stays accessible through the footer", async ({page}) => {
  for (const width of [1280,375]) {
    await page.setViewportSize({width,height:850});
    await page.goto("/tin-tuc");
    await expect(page.locator("#news-category-menu a[href='/cong-truong']")).toHaveCount(0);
    await page.locator(".frame-footer").getByRole("link",{name:"Trường học"}).click();
    await expect(page).toHaveURL(/\/cong-truong$/);
    await expect(page.getByRole("heading",{name:"Dành cho giáo viên và nhà trường"})).toBeVisible();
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
    await page.goto("/tin-tuc");
    await expect(page.locator(".site-news-categories").getByRole("link", { name: "Thông báo thử nghiệm" })).toBeVisible();
    const placement = database.prepare("INSERT INTO ops_article_presentation(article_id,sitewide) VALUES(?,1)");
    placement.run(ids.newest);
    placement.run(ids.draft);
    await page.goto("/");
    await expect(page.locator(".home-news-area, .site-news")).toHaveCount(0);
    await page.goto("/gioi-thieu");
    await expect(page.locator(".about-hero")).toBeVisible();
    await expect(page.locator(".home-news-area, .page-news, .site-news")).toHaveCount(0);
    await page.goto("/trai-nghiem");
    await expect(page.locator(".site-news")).toHaveCount(0);
    const portrait = await sharp("public/techfest/techfest-stage-workshop.webp").resize(540, 960).webp().toBuffer();
    database.prepare("INSERT INTO ops_article_covers VALUES(?,?,?)").run(ids.newest, "Học sinh thực hành công nghệ", portrait);

    await page.setViewportSize({ width: 375, height: 850 });
    await page.goto("/tin-tuc");
    const sections = page.getByRole("navigation", { name: "Chuyên mục tin tức" });
    await sections.getByRole("link", { name: "Thông báo thử nghiệm" }).click();
    await expect(page).toHaveURL(`/tin-tuc/chuyen-muc/${ids.category}`);
    await expect(sections.getByRole("link", { name: "Trường học", exact: true })).toHaveCount(0);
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

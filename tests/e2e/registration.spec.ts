import { randomUUID } from "node:crypto";
import { readdir, readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "@playwright/test";
import { simpleParser } from "mailparser";
import { latestSignupBirthDate, todayInVietnam } from "../../lib/registration";

test("verifies a school email, signs in and hides a cancelled pass code", async ({ page }) => {
  const email = `${randomUUID()}@student.example.edu.vn`;
  const password = "TestTechFest24!";
  const mailDirectory = join(".data", "mail");
  const startedAt = Date.now();
  let previewPath: string | undefined;

  try {
    await page.goto("/dang-ky-ngay-hoi");
    await page.getByLabel("Họ", { exact: true }).fill("Lê");
    await page.getByLabel("Tên", { exact: true }).fill("An");
    await page.getByRole("button", { name: /Ngày tháng năm sinh/ }).click();
    const birthday = latestSignupBirthDate(todayInVietnam());
    const [year, month] = birthday.split("-");
    await page.getByLabel("Năm", { exact: true }).selectOption(year);
    await page.getByLabel("Tháng", { exact: true }).selectOption(String(Number(month)));
    await page.getByRole("button", { name: birthday.split("-").reverse().join("/"), exact: true }).click();
    await page.getByLabel("Số điện thoại", { exact: true }).fill("+84 90 123 45 67");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
    await page.getByRole("checkbox", { name: /Tôi đồng ý/ }).check();
    await page.getByRole("button", { name: "Đăng ký tài khoản", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Kiểm tra thư thử" })).toBeVisible({ timeout: 20_000 });

    let activationLink: string | undefined;
    for (const filename of await readdir(mailDirectory)) {
      if (!filename.endsWith(".eml") || Number(filename.split("-")[0]) < startedAt) continue;
      const path = join(mailDirectory, filename);
      const mail = await simpleParser(await readFile(path));
      const recipients = Array.isArray(mail.to) ? mail.to : [mail.to];
      if (!recipients.some(recipient => recipient?.value.some(address => address.address === email))) continue;
      previewPath = path;
      activationLink = mail.text?.match(/https?:\/\/[^\s]+\/xac-nhan-email\?token=[a-f0-9]{64}/)?.[0];
      break;
    }
    expect(activationLink).toBeDefined();
    await page.goto(activationLink!);
    await page.getByLabel("Mật khẩu đã chọn khi đăng ký").fill(password);
    await page.getByRole("button", { name: "Xác nhận và kích hoạt" }).click();
    await expect(page.getByRole("heading", { name: "Đã xác nhận email" })).toBeVisible();

    await page.getByRole("link", { name: "Đăng nhập TechFest" }).click();
    await page.getByLabel("Email đăng ký").fill(email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page.getByText("+84901234567", { exact: true })).toBeVisible();

    await test.step("shows the cancelled pass without its old code or QR", async () => {
      const database = new DatabaseSync(join(".data", "playwright.sqlite"));
      database.exec("PRAGMA busy_timeout=5000");
      const id = randomUUID();
      const label = `Ngày hội kiểm thử ${id}`;
      const code = `TF-${id.slice(0, 8).toUpperCase()}`;
      try {
        database.prepare("INSERT INTO ops_sites VALUES(?,?,'Hội trường','2099-06-03',10,'published')").run(id, label);
        database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
          VALUES(?,1,?,'Hội trường','2099-06-03',10,1)`).run(id, label);
        database.prepare("INSERT INTO ops_schools VALUES(?,?)").run(id, `Trường ${id}`);
        database.prepare("INSERT INTO ops_groups VALUES(?,?,?,1,'approved')").run(id, id, id);
        database.prepare("INSERT INTO ops_roster VALUES(?,?,?,?,?,NULL)").run(id, id, id, email, code);

        await page.reload();
        const pass = page.getByRole("article").filter({ has: page.getByRole("heading", { name: label }) });
        await expect(pass.getByText(code, { exact: true })).toBeVisible();
        await expect(pass.getByRole("img", { name: /Mã QR/ })).toBeVisible();

        database.prepare("INSERT INTO ops_removed_sites VALUES(?)").run(id);
        await page.reload();
        await expect(pass.getByText("Đã hủy", { exact: true })).toBeVisible();
        await expect(pass.getByText(code, { exact: true })).toHaveCount(0);
        await expect(pass.getByRole("img", { name: /Mã QR/ })).toHaveCount(0);
      } finally {
        database.prepare("DELETE FROM ops_removed_sites WHERE site_id=?").run(id);
        database.prepare("DELETE FROM ops_roster WHERE id=?").run(id);
        database.prepare("DELETE FROM ops_groups WHERE id=?").run(id);
        database.prepare("DELETE FROM ops_schools WHERE id=?").run(id);
        database.prepare("DELETE FROM ops_site_versions WHERE site_id=?").run(id);
        database.prepare("DELETE FROM ops_sites WHERE id=?").run(id);
        database.close();
      }
    });
  } finally {
    if (previewPath) await unlink(previewPath);
  }
});

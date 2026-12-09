import { createHmac, randomUUID } from "node:crypto";
import { readdir, readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "@playwright/test";
import { simpleParser } from "mailparser";
import { latestSignupBirthDate, todayInVietnam } from "../../lib/registration";

function currentAuthenticatorCode(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret].map(character => alphabet.indexOf(character).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map(byte => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac("sha1", key).update(counter).digest();
  return String((digest.readUInt32BE(digest[19] & 15) & 0x7fff_ffff) % 1_000_000).padStart(6, "0");
}

test("verifies a school email, signs in and hides a cancelled pass code", async ({ page }) => {
  const email = `${randomUUID()}@student.example.edu.vn`;
  const password = "TestTechFest24!";
  const mailDirectory = join(".data", "mail");
  const startedAt = Date.now();
  const previews: string[] = [];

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
      const link = mail.text?.match(/https?:\/\/[^\s]+\/xac-nhan-email\?token=[a-f0-9]{64}/)?.[0];
      if (link) {
        previews.push(path);
        activationLink = link;
        break;
      }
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
    await expect(page.getByLabel("Mã xác nhận email")).toBeVisible();
    await expect(page.getByText("+84901234567", { exact: true })).toHaveCount(0);
    let emailCode: string | undefined;
    for (const filename of await readdir(mailDirectory)) {
      if (!filename.endsWith(".eml") || Number(filename.split("-")[0]) < startedAt) continue;
      const path = join(mailDirectory, filename);
      const mail = await simpleParser(await readFile(path));
      const recipients = Array.isArray(mail.to) ? mail.to : [mail.to];
      if (!recipients.some(recipient => recipient?.value.some(address => address.address === email))) continue;
      const code = mail.text?.match(/Mã xác nhận: (\d{6})/)?.[1];
      if (code) {
        previews.push(path);
        emailCode = code;
        break;
      }
    }
    expect(emailCode).toBeDefined();
    await page.getByLabel("Mã xác nhận email").fill(emailCode!);
    await page.getByRole("button", { name: "Xác thực", exact: true }).click();
    await expect(page.getByRole("img", { name: "Mã QR thiết lập Authenticator" })).toBeVisible();
    await page.getByText("Nhập khóa thiết lập thủ công", { exact: true }).click();
    const secret = await page.locator("details").filter({ hasText: "Nhập khóa thiết lập thủ công" }).locator("code").innerText();
    const recoveryCode = await page.locator("details").filter({ hasText: "Mã khôi phục" }).locator("li code").first().innerText();
    await page.getByLabel("Tôi đã lưu mã khôi phục").check();
    await page.getByLabel("Mã từ Authenticator").fill(currentAuthenticatorCode(secret));
    await page.getByRole("button", { name: "Xác thực", exact: true }).click();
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
    await test.step("requires Authenticator after enrollment and consumes recovery codes once", async () => {
      await page.getByRole("button", { name: "Đăng xuất" }).click();
      await page.getByLabel("Email đăng ký").fill(email);
      await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await expect(page.getByLabel("Mã từ Authenticator")).toBeVisible();
      await page.getByRole("button", { name: "Dùng mã khôi phục" }).click();
      await page.getByLabel("Mã khôi phục", { exact: true }).fill(recoveryCode);
      await page.getByRole("button", { name: "Xác thực", exact: true }).click();
      await expect(page.getByText("+84901234567", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Đăng xuất" }).click();
      await page.getByLabel("Email đăng ký").fill(email);
      await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await page.getByRole("button", { name: "Dùng mã khôi phục" }).click();
      await page.getByLabel("Mã khôi phục", { exact: true }).fill(recoveryCode);
      await page.getByRole("button", { name: "Xác thực", exact: true }).click();
      await expect(page.getByText("Mã xác thực không đúng hoặc đã dùng.", { exact: true })).toBeVisible();
    });
  } finally {
    for (const path of previews) await unlink(path);
  }
});

test("requires the existing Authenticator code before creating an admin session", async ({ page }) => {
  await page.goto("/quyen-quan-tri-admin");
  await page.getByLabel("Tên đăng nhập").fill("playwright-admin");
  await page.getByLabel("Mật khẩu quản trị", { exact: true }).fill("Playwright-Local-Only");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByLabel("Mã từ Authenticator")).toBeVisible();
  expect((await page.context().cookies()).some(cookie => cookie.name === "techfest_admin_v2")).toBe(false);
  await page.getByLabel("Mã từ Authenticator").fill(currentAuthenticatorCode(process.env.PLAYWRIGHT_ADMIN_TOTP!));
  await page.getByRole("button", { name: "Xác thực", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Đăng nhập quản trị" })).toHaveCount(0);
  expect((await page.context().cookies()).some(cookie => cookie.name === "techfest_admin_v2")).toBe(true);
});

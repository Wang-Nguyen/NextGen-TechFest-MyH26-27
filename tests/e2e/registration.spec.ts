import { hashPassword } from "../../lib/password";
import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { assessmentDemos } from "../../lib/assessment-demo";
import { DatabaseSync } from "node:sqlite";
import { expect, test, type Page } from "@playwright/test";
import decodeQr from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";
import { programAttendancePayload } from "../../lib/program-attendance-code";
import { latestSignupBirthDate, todayInVietnam } from "../../lib/registration";

const adminEmail = "quangnd@hunghau.support";
const googleButton = "Đăng nhập với Google";
const googleAuthorization = /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/;

async function confirmSave(page: Page) {
  await page.getByRole("button", { name: "Xác nhận lưu", exact: true }).click();
}

async function confirmBack(page: Page) {
  await page.getByRole("button", { name: "Xác nhận trở lại", exact: true }).click();
}

test("manages mentors from the directory and opens registrations separately", async ({ page }, testInfo) => {
  const expect = test.expect.configure({ timeout: 30000 });
  const admin = "/quyen-quan-tri-admin";
  const directory = admin + "?m=mentor";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  const adminNav = page.getByRole("navigation", { name: "Chức năng quản trị" });
  await expect(adminNav.getByRole("link", {name:"Mentor", exact:true})).toHaveCount(0);
  await adminNav.getByRole("link", {name:"Đặt lịch Mentor", exact:true}).click();
  await expect(page).toHaveURL(directory);
  await page.getByRole("link", { name: "Lịch đăng ký", exact: true }).click();
  await expect(page).toHaveURL(admin + "/mentor/lich-hen");
  const backToMentors = page.getByRole("link", { name: "Trở lại quản lý Mentor" });
  await expect(backToMentors).toHaveText("Trở lại");
  await expect(backToMentors).toHaveCSS("border-top-style", "solid");
  await backToMentors.click();
  await confirmBack(page);
  await expect(page).toHaveURL(directory);
  await page.getByRole("link", { name: "Thêm Mentor" }).click();
  await expect(page).toHaveURL(admin + "/mentor/tao");
  const name = "Mentor An " + randomUUID().slice(0, 6);
  await page.fill(".mentor-form [name=name]", name);
  await page.fill("[name=specialty]", "Khởi nghiệp");
  await page.fill("[name=bio]", "Hỗ trợ phát triển sản phẩm.");
  await page.setInputFiles("[name=photo]", {
    name: "avatar.png", mimeType: "image/png",
    buffer: await sharp({ create: { width: 40, height: 40, channels: 3, background: "#4268ad" } }).png().toBuffer(),
  });
  await page.getByRole("button", { name: "Tạo hồ sơ Mentor" }).click();
  await confirmSave(page);
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toBeVisible();
  await expect(row.locator("img")).toHaveJSProperty("naturalWidth", 320);
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(page.getByRole("link", { name: "Xem " + name })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: testInfo.outputPath(`mentor-${width}.png`), animations: "disabled" });
  }
  await row.getByTitle("Xem hồ sơ").click();
  await expect(page.locator(".mentor-read-bio")).toBeVisible();
  await page.getByRole("link", { name: "Trở lại danh sách Mentor" }).click();
  await confirmBack(page);
  await expect(page).toHaveURL(directory);
  await row.getByTitle("Sửa hồ sơ và lịch").click();
  await expect(page.locator(".mentor-form [name=name]")).toHaveValue(name);
  const schedule = page.locator(".mentor-slot-form");
  const saveMentor = page.getByRole("button", { name: "Lưu", exact: true });
  await expect(page.locator(".mentor-profile-form button[type=submit], .mentor-profile-form button:not([type])")).toHaveCount(1);
  await schedule.locator("[name=day]").fill("2099-05-20");
  await saveMentor.click();
  await expect(schedule.locator("[name=start]")).toBeFocused();
  await expect(page.locator(".delete-dialog[open]")).toHaveCount(0);
  await schedule.locator("[name=start]").fill("09:00");
  await schedule.locator("[name=end]").fill("10:00");
  await schedule.locator("[name=venue]").fill("Phòng tư vấn");
  await saveMentor.click();
  const prompt = page.getByRole("dialog", { name: "Lưu hồ sơ Mentor?" });
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(prompt).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(prompt.locator(".delete-actions")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(prompt.getByRole("button", { name: "Xác nhận lưu" })).toHaveCSS("background-color", "rgb(65, 79, 160)");
    await prompt.screenshot({ path: testInfo.outputPath(`confirm-slot-${width}.png`), animations: "disabled" });
  }
  await prompt.getByRole("button", { name: "Hủy" }).click();
  await page.fill("[name=specialty]", "Thiết kế sản phẩm");
  await expect(schedule.locator("[name=venue]")).toHaveValue("Phòng tư vấn");
  await expect(page.locator(".mentor-form [name=specialty]")).toHaveValue("Thiết kế sản phẩm");
  await page.getByRole("link", { name: "Trở lại", exact: true }).click();
  await page.getByRole("button", { name: "Tiếp tục chỉnh sửa" }).click();
  await expect(page.locator(".mentor-form [name=specialty]")).toHaveValue("Thiết kế sản phẩm");
  await expect(schedule.locator("[name=venue]")).toHaveValue("Phòng tư vấn");
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: testInfo.outputPath(`edit-mentor-${width}.png`), animations: "disabled", fullPage: true });
  }
  await saveMentor.click();
  await confirmSave(page);
  await expect(page.locator(".mentor-notice")).toContainText("Đã lưu");
  await expect(page.locator(".mentor-slot-row")).toContainText("Phòng tư vấn");
  await expect(schedule.locator("[name=day]")).toHaveValue("");
  await page.fill(".mentor-profile-fields [name=bio]", "Cố vấn thiết kế sản phẩm.");
  await saveMentor.click();
  await Promise.all([
    page.waitForResponse(response => response.request().method() === "POST" && response.url().includes("/mentor/")),
    confirmSave(page),
  ]);
  await expect(page.locator(".mentor-slot-row")).toHaveCount(1);
  await page.goto("/dat-lich");
  const card = page.locator(".booking-mentor-card").filter({ hasText: name });
  await expect(card).toContainText("Thiết kế sản phẩm");
  await expect(card).toContainText("Cố vấn thiết kế sản phẩm.");
  expect((await card.boundingBox())!.width).toBeLessThanOrEqual(360);
  await page.goto(directory);
  page.once("dialog", dialog => dialog.accept());
  await row.getByRole("button", { name: "Xóa " + name }).click();
  await expect(row).toHaveCount(0);
});

test("activity summary and submission QR fit desktop and mobile", async ({page}, info) => {
  await page.goto("/quyen-quan-tri-admin");
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto("/quyen-quan-tri-admin?m=experiences");
  const table = page.locator("#experiences .xp-table");
  await expect(table.locator("thead th")).toHaveText(["STT","Hoạt động","Đăng ký","Đã nộp","Đã chấm","Hoàn thành","Trạng thái","Thao tác"]);
  const row = table.locator("tbody tr").filter({hasText:"Kiểm chứng thông tin"});
  for (const width of [1366,375,320]) {
    await page.setViewportSize({width,height:850});
    await row.screenshot({animations:"disabled",path:info.outputPath("row-"+width+".png")});
    await row.getByRole("button",{name:/^QR nộp bài/}).click();
    const qr=page.getByRole("dialog",{name:/Kiểm chứng thông tin/});
    await expect(qr.getByRole("link",{name:"Tải mã QR"})).toHaveAttribute("href",/^data:image\/png/);
    await qr.screenshot({animations:"disabled",path:info.outputPath("qr-"+width+".png")});
    expect(await qr.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await qr.getByLabel("Đóng chi tiết").click();
  }
});

test("activity filters keep icons and arrows inside each field", async ({page}, info) => {
  await page.goto("/quyen-quan-tri-admin");
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto("/quyen-quan-tri-admin?m=experiences");
  const filters = page.locator(".xp-filters");
  await expect(filters.locator("select")).toHaveCount(3);
  const accounts = filters.getByLabel("Lọc theo tài khoản");
  await expect(accounts.locator('option[value="administrator"]')).toContainText("Super Admin");
  await expect(accounts.locator('option[value=""]')).toHaveText("Tất cả tài khoản");
  for (const width of [1366,375]) {
    await page.setViewportSize({width,height:850});
    await filters.screenshot({animations:"disabled",path:info.outputPath("filters-"+width+".png")});
    expect(await filters.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    for (const field of await filters.locator("select").all()) {
      expect(await field.evaluate(el=>{
        const box=el.getBoundingClientRect();
        const icons=el.parentElement!.querySelectorAll("svg");
        return icons.length===2 && icons[0].getBoundingClientRect().left>=box.left+10 &&
          icons[1].getBoundingClientRect().right<=box.right-10;
      })).toBe(true);
    }
  }
  await accounts.selectOption("administrator");
  await filters.locator("select[name=group]").selectOption("B");
  await filters.getByRole("button",{name:"Lọc",exact:true}).click();
  await expect(page).toHaveURL(/group=B/);
  await expect(accounts).toHaveValue("administrator");
});

test("assessment header actions fit their labels on desktop and mobile", async ({page}, info) => {
  await page.goto("/quyen-quan-tri-admin");
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto("/quyen-quan-tri-admin?m=tests");
  const header = page.locator(".ops-module-intro");
  const links = header.locator(".assessment-header-actions a");
  await expect(links).toHaveCount(2);
  for (const width of [1366,768,375,320]) {
    await page.setViewportSize({width,height:850});
    await page.evaluate(() => document.fonts.ready);
    await header.screenshot({path:info.outputPath("assessment-header-"+width+".png")});
    const [first,second] = await links.evaluateAll(items => items.map(el => {
      const {top,bottom,left,right,height} = el.getBoundingClientRect();
      return {top,bottom,left,right,height,fits:el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight};
    }));
    expect(first.fits && second.fits).toBe(true);
    expect(first.height).toBe(second.height);
    expect(first.right<=second.left || first.bottom<=second.top).toBe(true);
    expect(Math.max(first.right,second.right)).toBeLessThanOrEqual(width);
  }
});

test("opens the document assessment editor from the button beside the question bank", async ({ page }, testInfo) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(path + "/danh-gia-truc-tuyen");
    const actions = page.locator(".version-heading .assessment-admin-links");
    await expect(actions.getByRole("link", { name: "Ngân hàng câu hỏi" })).toBeVisible();
    await actions.getByRole("button", { name: "Tạo bộ đề mẫu" }).click();
    const dialog = page.getByRole("dialog", { name: "Tạo bộ đề mẫu" });
    await expect(dialog.getByRole("combobox")).toBeVisible();
    await expect(dialog.getByRole("option")).toHaveCount(2);
    await expect(page.locator("html")).toHaveJSProperty("scrollWidth", width);
    const cancel = dialog.getByRole("button", { name: "Trở lại", exact: true });
    const save = dialog.getByRole("button", { name: "Lưu", exact: true });
    const left = (await cancel.boundingBox())!;
    const right = (await save.boundingBox())!;
    const footer = (await dialog.locator(".ops-submit").boundingBox())!;
    expect(left.y).toBeCloseTo(right.y, 0);
    expect(left.x + left.width).toBeLessThan(right.x);
    expect(right.x + right.width).toBeCloseTo(footer.x + footer.width, 0);
    if (width === 1280) await dialog.getByLabel("Tên bộ đề").fill("Hủy tạo bộ đề");
    await cancel.click();
    if (width === 1280) await page.getByRole("button", { name: "Bỏ thay đổi", exact: true }).click();
    else await confirmBack(page);
    await expect(dialog).not.toBeVisible();
    await expect(page).toHaveURL(/danh-gia-truc-tuyen$/);
    await actions.getByRole("link", { name: "Tạo bộ đề tài liệu", exact: true }).click();
    await expect(page).toHaveURL(/\/bai-danh-gia\/tao$/);
    await expect(page.getByRole("heading", { name: "Tạo bộ đề tài liệu" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Tải file lên" })).toBeVisible();
    await expect(page.getByLabel("Tên bộ đề")).toBeEditable();
    await expect(page.getByLabel("Mục đích đánh giá")).toBeEditable();
    await expect(page.getByLabel("Thời điểm mở đề")).toBeEditable();
    await expect(page.getByRole("link", { name: "Tạo bộ đề trực tuyến" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Bộ đề trực tuyến", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ngân hàng bộ đề", exact: true })).toHaveAttribute("href", /danh-gia-truc-tuyen$/);
    await expect(page.getByLabel("Xáo trộn thứ tự đáp án")).toBeChecked();
    await page.locator(".assessment-page-heading").screenshot({ path: testInfo.outputPath(`heading-${width}.png`) });
  }
});

test("creates independent editable drafts from either assessment sample", async ({ page }) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    for (const sample of assessmentDemos) {
      await page.goto(path + "/danh-gia-truc-tuyen");
      await page.getByRole("button", { name: "Tạo bộ đề mẫu" }).click();
      const dialog = page.getByRole("dialog", { name: "Tạo bộ đề mẫu" });
      const title = "Đề mẫu " + randomUUID();
      await dialog.getByRole("combobox").selectOption(sample.track);
      await dialog.getByLabel("Tên bộ đề").fill(title);
      await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
      await confirmSave(page);
      await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole("link", { name: "Sửa bản nháp" })).toBeVisible();
      const record = database.prepare("SELECT state,track,definition FROM ops_assessment_versions WHERE title=?").get(title);
      expect(record).toMatchObject({ state: "draft", track: sample.track });
      expect(JSON.parse(String(record?.definition)).questions).toHaveLength(sample.questions.length);
      database.prepare("DELETE FROM ops_assessment_versions WHERE title=? AND state='draft'").run(title);
    }
  } finally {
    database.close();
  }
});

test("takes both online assessments and releases results into the private profile", async ({ browser, page, request, baseURL }) => {
  test.setTimeout(360_000);
  const admin = "/quyen-quan-tri-admin/danh-gia-truc-tuyen";
  const sample = admin + "/8cb0b180-33a1-4194-8808-e86da6c88060";
  for (const path of ["cau-hoi", "luot-lam-bai", "luot-lam-bai/" + randomUUID()]) {
    expect((await request.get(sample + "/" + path)).status()).toBe(404);
  }
  await page.goto("/quyen-quan-tri-admin");
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(admin + "/cau-hoi-le");
  const templateDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: "Tải Excel mẫu" }).click();
  const template = await templateDownload;
  await page.getByLabel("Tệp XLSX tối đa 1 MB").setInputFiles({ name: template.suggestedFilename(),
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: await readFile((await template.path())!) });
  await page.getByRole("button", { name: "Kiểm tra và nhập" }).click();
  await expect(page.locator(".assessment-admin-list summary")).toHaveCount(1);
  await page.goto("/quyen-quan-tri-admin?m=tests");
  await page.getByRole("link", { name: "Tạo bài đánh giá", exact: true }).click();
  await expect(page).toHaveURL(/bai-danh-gia[/]tao/);
  await page.goto("/quyen-quan-tri-admin/danh-gia-truc-tuyen/tao");
  await expect(page).toHaveURL(/bai-danh-gia[/]tao/);
  await page.getByRole("link", { name: "Ngân hàng bộ đề", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ngân hàng bộ đề" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tạo hai bộ đề mẫu" })).toHaveCount(0);
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    const seed = database.prepare(`INSERT INTO ops_assessment_versions(id,family,version,title,track,definition,state,author,created_at)
      VALUES(?,?,1,?,?,?,'draft',?,?)`);
    for (const demo of [...assessmentDemos, { ...assessmentDemos[0], title: "Bản nháp từ ngân hàng" }]) {
      const id = randomUUID();
      seed.run(id, id, demo.title, demo.track, JSON.stringify(demo), adminEmail, Date.now());
    }
  } finally {
    database.close();
  }
  await page.reload();
  const draft = page.getByRole("link", { name: "Bản nháp từ ngân hàng", exact: true });
  await page.goto((await draft.getAttribute("href"))!);
  await page.getByRole("link", { name: "Sửa bản nháp" }).click();
  await page.getByRole("checkbox", { name: /AI đưa ra một trích dẫn/ }).check();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await confirmSave(page);
  await expect(page.getByRole("heading", { name: "Bản nháp từ ngân hàng" })).toBeVisible();
  await page.getByText("Đổi tên", { exact: true }).click();
  await page.getByLabel("Tên bộ đề", { exact: true }).fill("Đề thử nghiệm");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await confirmSave(page);
  await expect(page.getByRole("heading", { name: "Đề thử nghiệm" })).toBeVisible();
  await page.goto(admin);
  await page.getByRole("row").filter({ hasText: "Đề thử nghiệm" }).getByRole("button", { name: "Xóa bộ đề" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
  await expect(page.getByRole("link", { name: "Đề thử nghiệm" })).toHaveCount(0);
  const assessor = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  const student = await assessor.newPage();
  const errors: string[] = [];
  student.on("pageerror", error => errors.push(error.message));
  student.on("response", response => { if (response.status() >= 500) errors.push(response.status() + " " + response.url()); });
  try {
    await student.goto("/dang-nhap");
    await mockSignIn(student, { email: randomUUID() + "@gmail.com", objectId: randomUUID() });
    await student.getByRole("button", { name: googleButton }).click();
    await completeAccount(student);
    await expect(student).toHaveURL(/tai-khoan/);
    for (const track of ["Năng lực số", "Nghề nghiệp nền tảng"]) {
      const digital = track === "Năng lực số";
      const title = "Bản nháp thẩm định – " + track;
      const versionRow = page.locator(".version-list tbody tr").filter({ hasText: title });
      const preview = versionRow.getByRole("link", { name: `Xem câu hỏi và đáp án của ${title}` });
      const previewPath = await preview.getAttribute("href");
      await page.getByRole("link", { name: title, exact: true }).click();
      await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
      await page.waitForLoadState("load");
      // Webpack can reload the previous route during the first compilation.
      await expect(async () => {
        if (new URL(page.url()).pathname !== previewPath) await page.goto(previewPath!);
        expect(new URL(page.url()).pathname).toBe(previewPath);
      }).toPass({ timeout: 45_000 });
      await expect(page.locator(".review-questions > li")).toHaveCount(digital ? 30 : 45);
      await page.getByRole("link", { name: "Trở lại bộ đề" }).click();
      await confirmBack(page);
      await page.getByRole("button", { name: "Công bố", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
      const publicLink = page.getByRole("link", { name: "Xem trang công khai" });
      await expect(publicLink).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText("Đổi tên", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Sửa bản nháp" })).toHaveCount(0);
      await student.goto((await publicLink.getAttribute("href"))!);
      await student.getByRole("button", { name: "Bắt đầu làm bài" }).click();
      const resume = student.getByRole("link", { name: "Tiếp tục làm bài" });
      await expect(student.getByRole("region", { name: "Câu hỏi đang làm" }).or(resume)).toBeVisible({ timeout: 45_000 });
      if (await resume.isVisible()) await resume.click();
      await expect(student).toHaveURL(/lam-bai/, { timeout: 20_000 });
      await expect(student.getByRole("heading", { name: title })).toBeVisible();
      const player = student.getByRole("region", { name: "Câu hỏi đang làm" });
      const navigator = student.getByRole("navigation", { name: "Chuyển câu hỏi" });
      const jump = (question: number) => navigator.getByRole("button", { name: new RegExp("^Câu " + question + ",") }).click();
      const firstNumber = navigator.getByRole("button").first();
      await expect(firstNumber).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await player.getByRole("radio").first().check();
      await expect(firstNumber).toHaveCSS("background-color", "rgb(209, 250, 229)");
      await player.getByRole("button", { name: "Đánh dấu" }).click();
      await player.getByRole("button", { name: "Câu tiếp theo" }).click();
      await player.getByRole("button", { name: "Câu trước" }).click();
      await expect(player.getByRole("button", { name: "Đánh dấu" })).toHaveAttribute("aria-pressed", "true");
      await expect(student.getByText("Đã lưu", { exact: true })).toBeVisible();
      await student.reload();
      await expect(player.getByRole("radio").first()).toBeChecked();
      await expect(firstNumber).toHaveCSS("background-color", "rgb(209, 250, 229)");
      if (digital) {
        const other = await assessor.newPage();
        await other.goto(student.url());
        await player.getByRole("button", { name: "Câu tiếp theo" }).click();
        await expect(student.getByText("Đã lưu", { exact: true })).toBeVisible();
        await other.getByRole("button", { name: "Đánh dấu", exact: true }).click();
        await expect(other.getByRole("button", { name: "Tải lại bài làm" })).toBeVisible();
        await other.close();
        await jump(13);
        await assessor.setOffline(true);
        await player.getByRole("checkbox").first().check();
        await expect(student.getByRole("button", { name: "Thử lại" })).toBeVisible();
        await assessor.setOffline(false);
        await expect(student.getByText("Đã lưu", { exact: true })).toBeVisible();
        await jump(19);
        await player.getByRole("radio").first().check();
        await jump(25);
        await player.getByRole("button", { name: /đưa mục 1 xuống/i }).click();
        await jump(28);
        await player.getByRole("button", { name: /phóng to ảnh/i }).click();
        await expect(student.getByRole("dialog", { name: "Ảnh câu hỏi" }).getByRole("img")).toBeVisible();
        await student.getByRole("button", { name: "Đóng ảnh" }).click();
        await player.getByRole("radio").first().check();
      } else {
        await jump(31);
        await player.getByRole("radio").first().check();
        await jump(37);
        await player.getByRole("radio").first().check();
      }
      for (const width of [390, 768, 1440]) {
        await student.setViewportSize({ width, height: 900 });
        expect(await student.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      await student.getByRole("button", { name: "Nộp bài", exact: true }).last().click();
      await expect(student.getByRole("dialog")).toContainText("câu chưa trả lời");
      await student.getByRole("button", { name: "Xác nhận nộp" }).click();
      await expect(student.getByText("Kết quả đang chờ Ban tổ chức phát hành.")).toBeVisible();
      await page.goto(admin);
      await page.locator(".version-list tbody tr").filter({ hasText: title })
        .getByRole("link", { name: `Danh sách người làm bài của ${title}` }).click();
      await expect(page.locator(".review-table tbody tr").first()).toContainText("/100");
      await expect(page.locator(".review-choice")).toHaveCount(0);
      await page.locator(".attempt-person").first().click();
      await expect(page.locator(".review-choice").first()).toHaveAttribute("data-empty", "false");
      await expect(page.locator(".review-choice").nth(1)).toContainText("Chưa trả lời");
      await page.getByRole("link", { name: "Danh sách người làm bài" }).click();
      await confirmBack(page);
      await page.getByRole("button", { name: "Phát hành tất cả" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Xác nhận" }).click();
      await expect(page.locator(".review-table tbody tr").filter({ hasText: "Đã phát hành" })).toBeVisible();
      await student.reload();
      await expect(student.locator(".assessment-score-bars > div").first()).toBeVisible();
      const download = page.waitForEvent("download");
      await page.getByRole("link", { name: "Xuất Excel theo bộ lọc" }).click();
      expect((await download).suggestedFilename()).toMatch(/^techfest-ket-qua-.+[.]xlsx$/);
      await page.goto(admin);
      const publishedRow = page.locator(".version-list tbody tr").filter({ hasText: title });
      await expect(publishedRow).toBeVisible();
      await expect(publishedRow.getByRole("button", { name: "Xóa bộ đề" })).toBeVisible();
    }
    await student.goto("/tai-khoan#hanh-trinh-danh-gia");
    await expect(student.locator(".profile-assessment-result")).toHaveCount(2);
    expect(errors).toEqual([]);
  } finally {
    await assessor.close();
  }
});

async function mockQrCamera(page: Page, src?: string) {
  await page.addInitScript(({ src }) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const image = new Image();
      image.src = src ?? sessionStorage.getItem("e2e-camera-qr")!;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      const stream = canvas.captureStream(10);
      const timer = window.setInterval(() => {
        if (stream.getVideoTracks()[0].readyState === "ended") window.clearInterval(timer);
        else context.drawImage(image, 0, 0);
      }, 100);
      return stream;
    };
  }, { src });
}

async function loginOwner(page:Page){
  const password=randomUUID();
  const passwordHash=await hashPassword(password);
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    db.prepare("INSERT OR REPLACE INTO admin_owner_settings VALUES('administrator','ADMIN01',?,?)")
      .run(passwordHash,"A".repeat(32));
    // Each isolated test installs a fresh owner credential in the Playwright database.
    if(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='ops_totp'").get()){
      db.prepare("DELETE FROM ops_totp WHERE account='administrator'").run();
    }
    db.prepare("DELETE FROM email_send_limits WHERE limit_key LIKE 'admin-login:%'").run();
  } finally { db.close(); }
  await page.locator("#login-name").fill("ADMIN01");
  await page.locator("#login-password").fill(password);
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
  const pin=(mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000;
  await page.locator("#login-code").fill(String(pin).padStart(6,"0"));
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
  await expect(page.locator("#login-name")).toHaveCount(0,{timeout:30000});
}

async function completeAccount(page: Page, checkAccess = false) {
  await expect(page.getByRole("heading", { name: "Hoàn tất tài khoản" })).toBeVisible();
  if (checkAccess) {
    await page.goto("/tai-khoan");
    await expect(page).toHaveURL(/tai-khoan[/]chinh-sua/);
  }
  await expect(page.getByLabel("Email đã xác nhận")).toBeDisabled();
  await page.getByLabel("Họ", { exact: true }).fill("Lê");
  await page.getByLabel("Tên", { exact: true }).fill("An");
  await page.getByLabel("Ngày sinh", { exact: true }).fill(latestSignupBirthDate(todayInVietnam()));
  await page.getByLabel("Số điện thoại", { exact: true }).fill("0901234567");
  await page.getByLabel("Mã số học sinh").fill("HS" + randomUUID().slice(0, 10));
  await page.getByLabel("Giới tính").selectOption("female");
  await page.getByRole("button", { name: "Gửi mã OTP qua SMS" }).click();
  const otp = page.getByLabel("Mã OTP gồm 6 chữ số");
  const confirm = page.getByRole("button", { name: "Xác nhận và tiếp tục" });
  if (checkAccess) {
    await expect(page.locator("#profile-prefix")).toHaveText("+84");
    await expect(page.locator("#profile-phone")).toHaveValue("901234567");
    const originalSize = page.viewportSize()!;
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 840 });
      const a = (await confirm.boundingBox())!;
      const b = (await page.getByRole("button", {name:"Gửi lại mã OTP"}).boundingBox())!;
      expect(a.height).toBe(b.height);
      expect(a.width).toBe(b.width);
      expect(width > 540 ? a.y : a.x).toBe(width > 540 ? b.y : b.x);
    }
    await page.setViewportSize(originalSize);
    await otp.fill("000000");
    await confirm.click();
    await expect(page.getByText(/Mã OTP không đúng/)).toBeVisible();
  }
  await otp.fill("123456");
  await confirm.click();
  await expect(page).not.toHaveURL(/tai-khoan[/]chinh-sua/);
}

async function mockSignIn(page: Page, identity: {
  email: string; objectId: string; invalidNonce?: boolean; accountType?: number; omitProfileClaims?: boolean; unverified?: boolean;
}) {
  const endpoint = "/auth/google";
  await page.route(`**${endpoint}`, async route => {
    const start = await route.fetch({
      maxRedirects: 0,
      headers: { ...await route.request().allHeaders(), origin: new URL(route.request().url()).origin },
    });
    expect(start.status()).toBe(303);
    const request = new URL(start.headers().location);
    expect(request.href).toMatch(googleAuthorization);
    const callback = new URL(request.searchParams.get("redirect_uri")!);
    expect(callback.pathname).toBe(`${endpoint}/callback`);
    expect(request.searchParams.get("code_challenge_method")).toBe("S256");
    expect(request.searchParams.get("response_type")).toBe("code");

    const code = Buffer.from(JSON.stringify({
      ...identity,
      nonce: request.searchParams.get("nonce"),
      challenge: request.searchParams.get("code_challenge"),
    })).toString("base64url");
    callback.searchParams.set("state", request.searchParams.get("state")!);
    callback.searchParams.set("code", code);
    await route.fulfill({ response: start, headers: { ...start.headers(), location: callback.href } });
  }, { times: 1 });
}

test("the browser can navigate to Google from the home page login link", async ({ page }) => {
  await page.context().route("https://accounts.google.com/**", route =>
    route.fulfill({ contentType: "text/html", body: "<h1>Google sign-in</h1>" }));
  await page.goto("/");
  await page.locator(".festival-header").getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await expect(page.locator("main")).not.toContainText("st.vhu.edu.vn");
  const navigation = page.waitForRequest(request => request.isNavigationRequest() && googleAuthorization.test(request.url()));
  await page.getByRole("button", { name: googleButton }).click();
  expect(new URL((await navigation).url()).searchParams.get("scope")).toBe("openid email");
});

test("uses Google SSO and keeps existing participant data", async ({ page }) => {
  const email = `${randomUUID()}@gmail.com`;
  const objectId = randomUUID();
  for (const path of ["/tai-khoan", "/login", "/dang-ky-ngay-hoi", "/quen-mat-khau", "/dat-lai-mat-khau", "/xac-nhan-email"]) {
    await page.goto(`${path}?chuyen-den=du-thi&hang-muc=robot`);
    await expect(page).toHaveURL(/\/dang-nhap\?chuyen-den=du-thi&hang-muc=robot$/);
    await expect(page.locator("input:not([type=hidden])")).toHaveCount(0);
    await expect(page.getByRole("button", { name: googleButton })).toHaveCount(1);
  }
  await page.goto("/");
  const header = page.locator(".festival-header");
  await expect(header.getByRole("link", { name: "Đăng nhập", exact: true })).toHaveAttribute("href", "/dang-nhap");
  await header.getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await mockSignIn(page, { email, objectId, unverified: true });
  await page.getByRole("button", { name: googleButton }).click();
  await expect(page.locator(".google-sign-in").getByRole("alert")).toContainText("chưa hoàn tất");
  await mockSignIn(page, { email, objectId });
  await page.getByRole("button", { name: googleButton }).click();
  await completeAccount(page, true);
  await expect(page.getByRole("heading", { name: "Lê An", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bạn chưa đăng ký chương trình nào" })).toBeVisible();
  await page.getByRole("link", { name: "Chỉnh sửa", exact: true }).click();
  await page.getByLabel("Họ", { exact: true }).fill("Lê");
  await page.getByLabel("Tên", { exact: true }).fill("An");
  await page.getByLabel("Ngày sinh", { exact: true }).fill(latestSignupBirthDate(todayInVietnam()));
  await page.getByLabel("Số điện thoại", { exact: true }).fill("0901234567");
  await page.getByRole("button", { name: "Lưu thông tin" }).click();
  await expect(page.getByText("+84901234567", { exact: true })).toBeVisible();
  await test.step("issues a registration QR, shows it in the profile and hides it when the event is removed", async () => {
    const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
    database.exec("PRAGMA busy_timeout=5000");
    const id = randomUUID();
    const track = randomUUID();
    const label = `Ngày hội kiểm thử ${id}`;
    const contestTitle = `Cuộc thi kiểm thử ${track}`;
    const code = `TF-${id.slice(0, 8).toUpperCase()}`;
    try {
      database.prepare("INSERT INTO ops_sites VALUES(?,?,'Hội trường','2099-06-03',10,'published')").run(id, label);
      database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
        VALUES(?,1,?,'Hội trường','2099-06-03',10,1)`).run(id, label);
      const questions = JSON.stringify([{ label: "Trường của bạn", type: "text", required: true }]);
      database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES(?,1,?)")
        .run(id, JSON.stringify({ registrationMode: "internal", registrationQuestions: questions }));
      database.prepare("INSERT INTO ops_schools VALUES(?,?)").run(id, `Trường ${id}`);
      database.prepare("INSERT INTO ops_groups VALUES(?,?,?,1,'approved')").run(id, id, id);

      await page.goto("/ngay-hoi");
      const facts = page.locator(".events-selection dd");
      await expect(facts).toHaveText(["", "", ""]);
      await expect(page.locator(".events-selection")).toBeVisible();
      await page.locator("#events-site").selectOption(id);
      await expect(facts.last()).toHaveText("Hội trường");
      await page.locator("#events-site").selectOption("");
      await expect(facts).toHaveText(["", "", ""]);
      await page.locator("#events-site").selectOption(id);
      await page.getByRole("link",{name:"Tiếp tục đăng ký"}).click();
      await expect(page).toHaveURL(`/ngay-hoi/${id}/dang-ky`);
      await expect(page.getByRole("heading",{name:"Thông tin ngày hội"})).toBeVisible();
      await expect(page.locator(".event-information")).toContainText("Hội trường");
      await expect(page.locator(".page-news,.site-news")).toHaveCount(0);
      await page.getByRole("textbox", { name: /Trường của bạn/ }).fill("Trường kiểm thử");
      await page.getByRole("button", { name: "Gửi đăng ký", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Bạn đã đăng ký thành công" })).toBeVisible({ timeout: 15_000 });
      const confirmationQr = page.getByRole("img", { name: `Mã QR đăng ký ${label}` });
      await expect(confirmationQr).toHaveCount(0);
      const issued = database.prepare("SELECT registration_code FROM ops_program_registrations WHERE site_id=? AND email=?").get(id, email);
      expect(issued?.registration_code).toMatch(/^[a-f0-9]{32}$/);
      database.prepare("INSERT INTO ops_tracks VALUES(?,?,'Thể lệ',10)").run(track, contestTitle);
      database.prepare("INSERT INTO ops_track_approvals(track_id,author,deadline,approved_at) VALUES(?,'operator',1,1)").run(track);
      database.prepare("INSERT INTO ops_track_editorial VALUES(?,'{}',1)").run(track);
      database.prepare(`INSERT INTO ops_program_registrations(track_id,email,participant_name,answers,submitted_at,registration_code)
        VALUES(?,?,'Lê An','[]',1,?)`).run(track, email, track.replaceAll("-", ""));

      const desktop = page.viewportSize()!;
      await page.setViewportSize({ width: 375, height: 800 });
      await page.getByRole("link", { name: "Xem chương trình trong hồ sơ" }).click();
      await expect(page).toHaveURL(/tai-khoan/);
      for (const path of ["/ngay-hoi/"+id,"/cuoc-thi/"+track]) {
        await page.goto(path);
        await expect(page.getByRole("button",{name:/Quét QR/})).toHaveCount(0);
        await expect(page.getByRole("button",{name:/^Hiện QR/})).toHaveCount(0);
      }
      await page.goto("/tai-khoan");
      const registrations = page.getByRole("region", { name: "Chương trình đã đăng ký" });
      await expect(page.getByText("Quyền sử dụng hình ảnh", { exact: true })).toHaveCount(0);
      await expect(page.locator('input[name="permission"]')).toHaveCount(0);
      const events = registrations.getByRole("region", { name: "Ngày hội", exact: true });
      const contests = registrations.getByRole("region", { name: "Cuộc thi", exact: true });
      await expect(events.getByRole("link", { name: label })).toBeVisible();
      await expect(contests.getByRole("link", { name: contestTitle })).toBeVisible();
      const eventCard = events.getByRole("article").filter({ hasText: label });
      const cardHeight = (await eventCard.boundingBox())!.height;
      const trigger = eventCard.getByRole("button", { name: /^Hiện QR/ });
      const qrDialog = page.getByRole("dialog", { name: "Mã QR đăng ký" });
      const savedQr = qrDialog.getByRole("img", { name: `Mã QR đăng ký ${label}` });
      await expect(savedQr).not.toBeVisible();
      await trigger.click();
      await expect(savedQr).toBeVisible();
      const originalQr = await savedQr.getAttribute("src");
      const { data, info } = await sharp(Buffer.from(originalQr!.split(",")[1], "base64")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect(decodeQr(new Uint8ClampedArray(data), info.width, info.height)?.data).toBe(programAttendancePayload(String(issued!.registration_code)));
      const dialogBounds = (await qrDialog.boundingBox())!;
      expect(Math.abs(dialogBounds.x + dialogBounds.width / 2 - 187.5)).toBeLessThan(3);
      expect(Math.abs(dialogBounds.y + dialogBounds.height / 2 - 400)).toBeLessThan(3);
      expect((await eventCard.boundingBox())!.height).toBe(cardHeight);
      await qrDialog.getByRole("button", { name: "Đóng", exact: true }).click();
      await expect(qrDialog).not.toBeVisible();
      await expect(trigger).toBeFocused();
      await contests.getByRole("button", {name:/^Hiện QR/}).click();
      await expect(qrDialog.getByRole("img")).not.toHaveAttribute("src", originalQr!);
      await qrDialog.getByRole("button", {name:"Đóng", exact:true}).click();
      const profile = page.locator(".profile-wrap");
      expect(await profile.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);

      database.prepare("INSERT INTO ops_roster VALUES(?,?,?,?,?,NULL)").run(id, id, id, email, code);

      await page.reload();
      const pass = page.getByRole("article").filter({ has: page.getByRole("heading", { name: label }) });
      await expect(events.getByRole("article")).toHaveCount(1);
      await expect(pass.getByRole("button", { name: /QR/ })).toHaveCount(1);
      await pass.getByRole("button", { name: /^QR cấp suất/ }).click();
      const passDialog = page.getByRole("dialog", { name: "Mã QR suất tham gia" });
      await expect(passDialog.getByText(code, { exact: true })).toBeVisible();
      const passImage = passDialog.getByRole("img", { name: `Mã QR suất tham gia ${label}` });
      await expect(passImage).toBeVisible();
      const passUrl = await passImage.getAttribute("src");
      const decoded = await sharp(Buffer.from(passUrl!.split(",")[1], "base64")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect(decodeQr(new Uint8ClampedArray(decoded.data), decoded.info.width, decoded.info.height)?.data).toBe(code);
      await page.keyboard.press("Escape");
      await expect(passDialog).not.toBeVisible();
      await page.setViewportSize(desktop);

      database.prepare("INSERT INTO ops_removed_sites VALUES(?)").run(id);
      await page.reload();
      await expect(pass.getByText("Đã hủy", { exact: true })).toBeVisible();
      await expect(pass.getByText(code, { exact: true })).toHaveCount(0);
      await expect(pass.getByRole("img", { name: /Mã QR/ })).toHaveCount(0);
    } finally {
      database.prepare("DELETE FROM ops_removed_sites WHERE site_id=?").run(id);
      database.prepare("DELETE FROM ops_program_registrations WHERE track_id=?").run(track);
      database.prepare("DELETE FROM ops_track_editorial WHERE track_id=?").run(track);
      database.prepare("DELETE FROM ops_track_approvals WHERE track_id=?").run(track);
      database.prepare("DELETE FROM ops_tracks WHERE id=?").run(track);
      database.prepare("DELETE FROM ops_program_registrations WHERE site_id=?").run(id);
      database.prepare("DELETE FROM ops_roster WHERE id=?").run(id);
      database.prepare("DELETE FROM ops_groups WHERE id=?").run(id);
      database.prepare("DELETE FROM ops_schools WHERE id=?").run(id);
      database.prepare("DELETE FROM ops_site_editorial WHERE site_id=?").run(id);
      database.prepare("DELETE FROM ops_site_versions WHERE site_id=?").run(id);
      database.prepare("DELETE FROM ops_sites WHERE id=?").run(id);
      database.close();
    }
  });
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await mockSignIn(page, { email, objectId: randomUUID() });
  await page.getByRole("button", { name: googleButton }).click();
  await expect(page.locator(".google-sign-in").getByRole("alert")).toContainText("chưa được cấp quyền");

  await mockSignIn(page, { email: `renamed-${email}`, objectId });
  await page.getByRole("button", { name: googleButton }).click();
  await expect(page.getByText("+84901234567", { exact: true })).toBeVisible();

  await page.goto("/quyen-quan-tri-admin");
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto("/quyen-quan-tri-admin?m=participants");
  const accountRow = page.getByRole("row").filter({ hasText: email });
  const googleMark = accountRow.getByRole("cell", { name: new RegExp(email) }).getByRole("img", { name: "Đã liên kết Google" });
  await expect(googleMark).toBeVisible();
  await expect(googleMark).toHaveJSProperty("naturalWidth", 80);

  const edit = accountRow.getByRole("button", { name: `Sửa tài khoản ${email}` });
  const remove = accountRow.getByRole("button", { name: "Xóa tài khoản", exact: true });
  await expect(edit).toHaveText("");
  await expect(remove).toHaveText("");
  await expect(edit).toHaveCSS("border-radius", "11px");
  await expect(remove).toHaveCSS("border-radius", "11px");
  await expect(remove).toHaveCSS("background-color", "rgb(255, 241, 242)");
  await expect(remove).toHaveCSS("color", "rgb(180, 35, 55)");
  await remove.hover();
  await expect(remove).toHaveCSS("background-color", "rgb(255, 227, 231)");
  await edit.click();
  const editor = page.getByRole("dialog", { name: "Sửa tài khoản" });
  const lastName = editor.getByRole("textbox", { name: "Họ", exact: true });
  const phone = editor.getByRole("textbox", { name: "Số điện thoại", exact: true });
  await expect(editor).toContainText("Xác nhận email");
  await expect(editor).toContainText("Đang hoạt động");
  await expect(editor.getByRole("button", { name: "Khóa", exact: true })).toBeVisible();
  await lastName.fill("Trần Văn");
  await phone.fill("0987654321");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await confirmSave(page);
  await expect(editor.getByRole("status")).toHaveText("Đã lưu thay đổi.");
  await expect(lastName).toHaveValue("Trần Văn");
  await expect(phone).toHaveValue("987654321");
  await editor.getByRole("button", { name: "Đóng biểu mẫu" }).click();
  await expect(accountRow).toContainText("Trần Văn");
  await expect(accountRow).not.toContainText("+84987654321");
  await edit.click();
  await expect(lastName).toHaveValue("Trần Văn");
  await expect(phone).toHaveValue("987654321");
  await expect(editor.getByRole("status")).toHaveCount(0);
  await lastName.fill("Nội dung chưa lưu");
  await editor.getByRole("button", { name: "Quay lại", exact: true }).click();
  await page.getByRole("button", { name: "Bỏ thay đổi", exact: true }).click();
  await expect(editor).toBeHidden();
  await edit.click();
  await expect(lastName).toHaveValue("Trần Văn");
  await editor.getByRole("button", { name: "Đóng biểu mẫu" }).click();
  await remove.click();
  const confirmation = page.getByRole("dialog", { name: "Xóa tài khoản", exact: true });
  await expect(confirmation).toContainText(email);
  await confirmation.getByRole("button", { name: "Hủy" }).click();
  await expect(accountRow).toBeVisible();
  await remove.click();
  await confirmation.getByRole("button", { name: "Xóa vĩnh viễn", exact: true }).click();
  await expect(accountRow).toHaveCount(0);
});

test("searches participant accounts across pages from the admin toolbar", async ({ page }, testInfo) => {
  const admin = "/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  const prefix = randomUUID().slice(0, 8);
  const email = `${prefix}-0@example.com`;
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    const insert = database.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,delivery_mode)
      VALUES(?,'Anh',?,'2000-01-01',?,?,?,'preview')`);
    for (let index = 0; index < 7; index++) {
      insert.run(`${prefix}-${index}@example.com`, index === 0 ? "Đỗ Ngọc" : "Nguyễn", `+8498765432${index}`, `${prefix}-${index}`, 100 + index);
    }
    await page.getByRole("navigation", { name: "Chức năng quản trị" }).getByRole("link", { name: "Tài khoản người tham gia" }).click();
    const directory = page.getByRole("table", { name: "Danh sách tài khoản người tham gia" });
    await expect(directory.getByRole("columnheader")).toHaveText(["STT", "Tên tài khoản", "Email", "Ngày xác nhận", "Thao tác"]);
    const row = page.getByRole("row").filter({ hasText: email });
    const search = page.getByRole("searchbox", { name: "Tìm tài khoản người tham gia" });
    await expect(row).toHaveCount(0);
    await search.fill("do ngoc anh");
    await expect(row).toBeVisible();
    await expect(search).toBeFocused();
    await search.fill("0987654320");
    await search.press("Enter");
    await expect(page).toHaveURL(/q=0987654320/);
    await expect(row).toBeVisible();

    await search.fill(prefix);
    await expect(page.getByRole("status").filter({ hasText: "7 tài khoản phù hợp" })).toBeVisible();
    await page.getByRole("link", { name: "Trang sau" }).click();
    await expect(row).toBeVisible();
    await expect(row.getByRole("cell").first()).toHaveText("7");
    await expect(row.locator("time")).toHaveText("01/01/1970");
    await expect(search).toHaveValue(prefix);
    await search.fill("%_");
    await expect(page.getByText("Không tìm thấy tài khoản phù hợp.")).toBeVisible();
    await search.fill("");
    await expect(page.getByText("tài khoản đã xác nhận email")).toBeVisible();

    await page.setViewportSize({ width: 375, height: 850 });
    const searchForm = page.getByRole("search").filter({ has: search });
    await expect(searchForm).toHaveCSS("outline-style", "solid");
    await search.blur();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    await searchForm.screenshot({ path: testInfo.outputPath("participant-search-mobile.png") });
  } finally {
    database.prepare("DELETE FROM registrations WHERE email LIKE ?").run(`${prefix}-%@example.com`);
    database.close();
  }
});

test("requires password and TOTP for owner reports and removes Microsoft login", async ({page})=>{
  await page.goto(`/quyen-quan-tri-admin/truong/${randomUUID()}`);
  await expect(page).toHaveURL(/\/quyen-quan-tri-admin$/);
  await expect(page.getByText(/Microsoft/i)).toHaveCount(0);
  expect((await page.request.post("/auth/microsoft",{form:{area:"admin"},maxRedirects:0})).status()).toBe(404);
  expect((await page.request.get("/auth/microsoft/callback",{maxRedirects:0})).status()).toBe(404);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  await page.goto("/quyen-quan-tri-admin?m=reports");
  const reports = page.getByRole("list", { name: "Các báo cáo" });
  await expect(reports.getByRole("listitem")).toHaveCount(7);
  await reports.getByRole("link", { name: "Danh sách cần hỗ trợ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Danh sách cần hỗ trợ" })).toBeVisible();
  await expect(reports.getByRole("link", { name: "Danh sách cần hỗ trợ", exact: true })).toHaveAttribute("aria-current", "page");
  const download = page.waitForEvent("download");
  await reports.getByRole("link", { name: "Tải CSV Danh sách cần hỗ trợ" }).click();
  expect((await download).suggestedFilename()).toBe("techfest-ho-tro.csv");
});

test("paginates audit by twenty and protects unsaved edits", async ({ page }) => {
  const admin = "/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const actor = randomUUID();
  try {
    const insert = database.prepare("INSERT INTO ops_audit(recorded,actor,role,action,target) VALUES(?,?,?,?,?)");
    for (let n = 1; n <= 21; n++) insert.run(Date.now(), actor, "administrator", "content.test", "record-" + n);
    await page.goto(admin + "?m=audit");
    const rows = page.locator(".admin-content tbody tr");
    await expect(rows).toHaveCount(20);
    await expect(rows.first()).toContainText("record-21");
    await page.getByRole("button", { name: "Trang sau" }).click();
    await expect(rows.first()).toContainText("record-1");
  } finally {
    database.prepare("DELETE FROM ops_audit WHERE actor=?").run(actor);
    database.close();
  }
  await page.goto(admin + "/bai-danh-gia/tao");
  const title = page.getByLabel("Tên bộ đề");
  await title.fill("Chưa lưu");
  const back = page.getByRole("link", { name: "Quay lại", exact: true });
  await back.click();
  await page.getByRole("button", { name: "Tiếp tục chỉnh sửa" }).click();
  await expect(title).toHaveValue("Chưa lưu");
  await back.click();
  await page.getByRole("button", { name: "Bỏ thay đổi" }).click();
  await expect(page).toHaveURL(admin + "?m=tests");
});

test("filters report previews and downloads selected CSVs as a ZIP", async ({ page }, testInfo) => {
  const { strFromU8, unzipSync } = await import("fflate");
  const admin = "/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  const school = randomUUID();
  const sites = [randomUUID(), randomUUID()];
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    database.prepare("INSERT INTO ops_schools VALUES(?,?)").run(school, "Trường kiểm thử báo cáo");
    for (const [index, site] of sites.entries()) {
      database.prepare("INSERT INTO ops_sites VALUES(?,?,'Hội trường',?,3,'draft')")
        .run(site, index ? "Ngày hội ngoài khoảng" : "Ngày hội trong khoảng", index ? "2099-06-04" : "2099-06-03");
      database.prepare("INSERT INTO ops_groups(id,site_id,school_id,expected,status) VALUES(?,?,?,1,'approved')").run(site, site, school);
    }
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto(`${admin}?m=reports`);
    const toolbar = page.locator(".admin-report-selection");
    await toolbar.screenshot({ path: testInfo.outputPath("reports-1280.png") });
    await page.setViewportSize({ width: 375, height: 850 });
    const from = page.getByLabel("Từ ngày", { exact: true });
    await from.fill("2099-06-03");
    await from.press("1");
    await from.press("ArrowUp");
    await expect(from).toHaveValue("2099-06-03");
    await from.evaluate(node => {
      (node as HTMLInputElement).showPicker = () => { node.setAttribute("data-calendar-open", "yes"); };
    });
    await from.click();
    await expect(from).toHaveAttribute("data-calendar-open", "yes");
    await page.getByLabel("Đến ngày", { exact: true }).fill("2099-06-03");
    await page.getByRole("button", { name: "Áp dụng" }).click();
    await expect(page).toHaveURL(/tu=2099-06-03&den=2099-06-03/);
    await expect(page.getByRole("cell", { name: "Ngày hội trong khoảng" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Ngày hội ngoài khoảng" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);

    await toolbar.screenshot({ path: testInfo.outputPath("reports-375.png") });
    const list = page.getByRole("list", { name: "Các báo cáo" });
    const single = list.getByRole("link", { name: "Tải CSV Cấp suất tham gia" });
    await expect(single).toHaveText("");
    const singleResponse = await page.request.get((await single.getAttribute("href"))!);
    expect(await singleResponse.text()).toContain("Ngày hội trong khoảng");
    expect(await singleResponse.text()).not.toContain("Ngày hội ngoài khoảng");
    const batch = page.getByRole("button", { name: "Tải các báo cáo đã chọn" });
    await expect(batch).toBeDisabled();
    const all = page.getByRole("checkbox", { name: "Chọn tất cả" });
    await all.check();
    await expect(list.getByRole("checkbox", { checked: true })).toHaveCount(7);
    await all.uncheck();
    await list.getByRole("checkbox", { name: "Chọn Cấp suất tham gia", exact: true }).check();
    await list.getByRole("checkbox", { name: "Chọn Check-in", exact: true }).check();
    await expect(all).toHaveJSProperty("indeterminate", true);
    const pendingDownload = page.waitForEvent("download");
    await batch.click();
    const archive = await pendingDownload;
    expect(archive.suggestedFilename()).toBe("techfest-bao-cao.zip");
    const stream = await archive.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk);
    const files = unzipSync(Buffer.concat(chunks));
    expect(Object.keys(files).sort()).toEqual(["techfest-cap-suat.csv", "techfest-check-in.csv"]);
    for (const file of Object.values(files)) {
      expect(strFromU8(file)).toContain("Ngày hội trong khoảng");
      expect(strFromU8(file)).not.toContain("Ngày hội ngoài khoảng");
    }
    const invalid = await page.request.get(`${admin}/bao-cao/csv?loai=cap-suat&tu=2099-02-30`);
    expect(invalid.status()).toBe(400);
  } finally {
    for (const site of sites) {
      database.prepare("DELETE FROM ops_groups WHERE id=?").run(site);
      database.prepare("DELETE FROM ops_site_versions WHERE site_id=?").run(site);
      database.prepare("DELETE FROM ops_sites WHERE id=?").run(site);
    }
    database.prepare("DELETE FROM ops_schools WHERE id=?").run(school);
    database.close();
  }
});

test("manages news categories separately from articles", async ({ page }, testInfo) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Chức năng quản trị" });
  const categoryNav = nav.getByRole("link", { name: "Danh mục tin tức", exact: true });
  const articlesNav = nav.getByRole("link", { name: "Bài viết", exact: true });
  const labels = await nav.getByRole("link").allTextContents();
  expect(labels.indexOf("Danh mục tin tức")).toBe(labels.indexOf("Bài viết") - 1);
  await articlesNav.click();
  await expect(page.getByRole("heading", { name: "Danh sách bài viết" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Thêm danh mục" })).toHaveCount(0);
  await categoryNav.click();
  await expect(categoryNav).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục tin tức" })).toBeVisible();

  const title = `Danh mục kiểm thử ${randomUUID().slice(0, 8)}`;
  const renamed = `${title} mới`;
  await page.getByRole("link", { name: "Thêm danh mục" }).click();
  await page.getByRole("textbox", { name: "Tên danh mục" }).fill(title);
  await page.getByRole("button", { name: "Lưu danh mục" }).click();
  await confirmSave(page);
  const table = page.getByRole("table", { name: "Danh sách danh mục tin tức" });
  await expect(table.getByText("Giới thiệu", { exact: true })).toHaveCount(0);
  for (const name of ["Trang chủ", "Ngày hội", "Cuộc thi", "Đánh giá năng lực", "Hướng dẫn", "Trường học"]) await expect(table.getByRole("link", {name, exact:true})).toHaveCount(0);
  const row = table.getByRole("row").filter({ has: page.getByRole("link", { name: title, exact: true }) });
  await expect(table.getByRole("columnheader")).toHaveText(["", "STT", "Tên danh mục", "Bài viết", "Thao tác"]);
  await expect(row.getByRole("cell").nth(1)).toHaveText("1");
  await expect(row.getByRole("checkbox", { name: `Chọn ${title}` })).toBeVisible();
  await expect(row).toBeVisible();
  await expect(row.getByRole("cell", { name: "0", exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "Xóa danh mục", exact: true })).toBeVisible();

  const directDeleteTitle = `Danh mục xóa trực tiếp ${randomUUID().slice(0, 8)}`;
  await page.getByRole("textbox", { name: "Tên danh mục" }).fill(directDeleteTitle);
  await page.getByRole("button", { name: "Lưu danh mục" }).click();
  await confirmSave(page);
  const directDeleteRow = table.getByRole("row").filter({ has: page.getByRole("link", { name: directDeleteTitle, exact: true }) });
  await expect(directDeleteRow.getByRole("button", { name: "Xóa danh mục", exact: true })).toBeVisible();
  await directDeleteRow.getByRole("button", { name: "Xóa danh mục", exact: true }).click();
  const directDeleteDialog = page.getByRole("dialog", { name: "Xóa danh mục", exact: true });
  await expect(directDeleteDialog).toContainText(`Xóa danh mục “${directDeleteTitle}”?`);
  await directDeleteDialog.getByRole("button", { name: "Xóa danh mục", exact: true }).click();
  await expect(directDeleteRow).toHaveCount(0);
  await page.getByRole("link", { name: "Đóng biểu mẫu" }).click();

  const search = page.getByRole("searchbox", { name: "Tìm danh mục tin tức" });
  await search.fill("danh muc kiem thu");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=danh\+muc\+kiem\+thu/);
  await expect(table.getByRole("row")).toHaveCount(2);
  const desktop = page.viewportSize()!;
  const manage = row.getByRole("button", { name: `Quản lý danh mục ${title}` });
  for (const width of [desktop.width, 375]) {
    await page.setViewportSize({ ...desktop, width });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(manage).toHaveText("");
    const actions = row.getByRole("cell").last().getByRole("button");
    await expect(actions).toHaveCount(2);
    const [folder, trash] = await actions.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    expect(folder.top).toBe(trash.top);
    expect(folder.right).toBeLessThan(trash.left);
    await page.screenshot({ path: testInfo.outputPath(`news-categories-${width}.png`), animations: "disabled" });
  }
  await manage.click();
  const details = page.getByRole("dialog", { name: title, exact: true });
  const viewArticles = details.getByRole("link", { name: "Xem bài viết" });
  await expect(viewArticles).toHaveAttribute("href", /m=content&muc=/);
  for (const width of [desktop.width, 375]) {
    await page.setViewportSize({ ...desktop, width });
    const actions = details.getByRole("button", { name: /^(Quay lại|Lưu tên|Xóa danh mục)$/ });
    await expect(actions).toHaveCount(3);
    const linkHeight = (await viewArticles.boundingBox())!.height;
    expect(linkHeight).toBeGreaterThanOrEqual(44);
    for (const button of await actions.all()) {
      expect((await button.boundingBox())!.height).toBe(linkHeight);
    }
    await page.screenshot({ path: testInfo.outputPath(`news-category-dialog-${width}.png`), animations: "disabled" });
  }
  await details.getByRole("textbox", { name: "Tên danh mục" }).fill(renamed);
  await details.getByRole("button", { name: "Lưu tên" }).click();
  await confirmSave(page);
  const renamedLink = table.getByRole("link", { name: renamed, exact: true });
  await expect(renamedLink).toBeVisible();
  const renamedDetails = page.getByRole("dialog", { name: renamed, exact: true });
  if (!await renamedDetails.isVisible()) {
    await table.getByRole("button", { name: `Quản lý danh mục ${renamed}` }).click();
  }
  await page.setViewportSize(desktop);
  await renamedDetails.getByRole("link", { name: "Xem bài viết" }).click();
  await expect(page).toHaveURL(/m=content&muc=/);
  await expect(page.getByRole("heading", { name: `Bài viết trong ${renamed}` })).toBeVisible();
  await categoryNav.click();
  await search.fill(renamed);
  await search.press("Enter");
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(renamed);
  const selectAllCategories = table.getByRole("checkbox", { name: "Chọn tất cả kết quả" });
  const bulkDelete = page.getByRole("button", { name: "Xóa mục đã chọn" });
  await expect(bulkDelete).toBeDisabled();
  await expect(bulkDelete).toHaveText("");
  await selectAllCategories.check();
  await expect(selectAllCategories).toBeChecked();
  await expect(page.getByText("Đã chọn 1 / 1 danh mục")).toBeVisible();
  await expect(bulkDelete).toBeEnabled();
  await bulkDelete.click();
  const confirmDelete = page.getByRole("dialog", { name: "Xóa mục đã chọn" });
  await expect(confirmDelete).toContainText(`Xóa 1 danh mục đã chọn`);
  await confirmDelete.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(renamedLink).toHaveCount(0);
  await page.goto(path + "?m=news-categories");
  await expect(table.getByTitle("Danh mục bắt buộc")).toHaveCount(0);
});

test("manages multiple Medias files, filters, resources and stable links", async ({ page, request }, testInfo) => {
  await page.goto("/quyen-quan-tri-admin");
  await loginOwner(page);
  await page.getByRole("navigation", { name: "Chức năng quản trị" }).getByRole("link", { name: "Medias" }).click();
  const prefix = randomUUID().slice(0, 8);
  const buffer = await readFile("public/techfest/google-g.png");
  await page.getByRole("button", { name: "Tải tệp lên" }).click();
  await page.getByLabel("Chọn tệp", { exact: true }).setInputFiles([
    ...Array.from({length: 6}, (_, i) => ({ name: prefix + i + ".png", mimeType: "image/png", buffer })),
    { name: prefix + ".pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
  ]);
  await page.getByRole("button", { name: "Tải lên 7 tệp" }).click();
  const cards = page.locator(".library-grid article").filter({ hasText: prefix });
  await expect(cards).toHaveCount(7);
  const search = page.getByRole("searchbox", { name: "Tìm theo tên tệp" });
  await search.fill(prefix + "1.png");
  await expect(cards).toHaveCount(1);
  await search.clear();
  await page.setViewportSize({width: 1536, height: 850});
  await expect(cards.locator("img").first()).toHaveJSProperty("complete", true);
  await expect.poll(() => cards.locator("img").first().evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath("grid.png") });
  const dates = page.getByLabel("Ngày tải lên", { exact: true });
  await dates.selectOption("day");
  await page.getByLabel("Ngày cụ thể", {exact: true}).fill("2000-01-01");
  await expect(cards).toHaveCount(0);
  await dates.selectOption("range");
  await page.getByLabel("Từ ngày", {exact: true}).fill("2000-01-01");
  await page.getByLabel("Đến ngày", {exact: true}).fill("2099-01-01");
  await expect(cards).toHaveCount(7);
  await dates.selectOption("");
  await page.getByRole("checkbox", {name:/Chọn tất cả trang này/}).click();
  await page.getByRole("button", {name:"Bỏ chọn", exact:true}).click();
  await page.getByLabel("Định dạng", {exact: true}).selectOption("PDF");
  await expect(cards).toHaveCount(1);
  await cards.locator(".ml-card").click();
  const dialog = page.getByRole("dialog", { name: "Chi tiết tệp" });
  const url = await dialog.getByLabel("Đường dẫn tệp tin").inputValue();
  expect((await request.get(url)).headers()["content-type"]).toBe("application/pdf");
  await dialog.getByLabel(/Tên tệp tin/).fill(prefix + "-renamed");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", {name: "Lưu thay đổi"}).click();
  await confirmSave(page);
  await expect(dialog).toHaveCount(0);
  await expect(cards).toContainText("Tài nguyên");
  expect(await (await request.get("/trung-tam-tai-nguyen")).text()).toContain(prefix + "-renamed");
  await page.setViewportSize({width: 375,height: 850});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await cards.locator(".ml-card").click();
  await expect(dialog.getByLabel("Đường dẫn tệp tin")).toHaveValue(url);
  await page.screenshot({ path: testInfo.outputPath("detail.png") });
  await dialog.getByRole("button", { name: "Xóa tệp", exact: true }).click();
  const deletion = page.getByRole("dialog", { name: "Xác nhận xóa tệp" });
  await expect(deletion.getByRole("button", { name: "Hủy" })).toBeFocused();
  await expect(deletion).toContainText("Các liên kết đến tệp");
  const initialSize = page.viewportSize()!;
  for (const width of [1280, 375]) {
    await page.setViewportSize({ ...initialSize, width });
    await expect(deletion).toBeInViewport();
    expect(await deletion.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    await deletion.screenshot({ path: testInfo.outputPath(`delete-${width}.png`) });
  }
  await page.setViewportSize(initialSize);
  await page.keyboard.press("Escape");
  await expect(deletion).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Xóa tệp", exact: true }).click();
  await deletion.getByRole("button", { name: "Hủy" }).click();
  await expect(deletion).toHaveCount(0);
  await expect(dialog.getByLabel("Đường dẫn tệp tin")).toHaveValue(url);
  await dialog.getByRole("button", {name:"Trở lại",exact:true}).click();
  await confirmBack(page);
  await page.getByLabel("Định dạng", {exact: true}).selectOption("");
  await cards.first().locator(".ml-check").click();
  await cards.last().locator(".ml-check").click();
  await page.getByRole("button", {name:"Xóa đã chọn (2)"}).click();
  await page.getByRole("button", {name:"Xác nhận xóa"}).click();
  await expect(cards).toHaveCount(5);
});

test("copies a public Medias image into a new article", async ({ page, context, request }) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await page.getByRole("navigation", { name: "Chức năng quản trị" }).getByRole("link", { name: "Medias" }).click();
  const name = `media-${randomUUID()}.png`;
  await page.getByRole("button", { name: "Tải tệp lên" }).click();
  await page.getByLabel("Chọn tệp", { exact: true }).setInputFiles({
    name, mimeType: "image/png", buffer: await readFile("public/techfest/google-g.png"),
  });
  await page.getByRole("button", { name: "Tải lên 1 tệp", exact: true }).click();
  const card = page.locator(".library-grid article").filter({ hasText: name });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await card.locator(".ml-card").click();
  await expect(page.getByRole("dialog").getByRole("img", {name})).toBeVisible();
  await page.getByRole("button", { name: "Sao chép đường dẫn" }).click();
  await expect(page.getByText("Đã sao chép đường dẫn tệp.")).toBeVisible();
  const src = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(src).pathname.startsWith("/media-bai-viet/thu-vien/")).toBe(true);
  const response = await request.get(src);
  expect(response.headers()["content-type"]).toBe("image/png");
  await page.goto(path + "?m=content&bai=tao");
  await page.getByRole("button", { name: "Chèn ảnh", exact: true }).click();
  await page.getByRole("button", { name: /Liên kết HTTPS/ }).click();
  await page.getByLabel(/Liên kết HTTPS hoặc đường dẫn/).fill(src);
  await page.getByLabel("Mô tả ảnh", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Chèn vào bài" }).click();
  await expect(page.frameLocator(".tox-edit-area iframe").getByRole("img", { name })).toHaveAttribute("src", new URL(src).pathname);
});

test("authors can upload inline images without exposing unpublished articles", async ({ page }) => {
  const desktop = page.viewportSize()!;
  const title = `Kiểm thử ảnh bài viết ${randomUUID()}`;
  const path = "/quyen-quan-tri-admin";
  const content = `${path}?m=content`;
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(`${content}&bai=tao`);
  await expect(page.getByRole("heading", { name: "Tạo bài viết mới" })).toBeVisible();
  await expect(page.locator(".article-editor-breadcrumb").getByRole("link", { name: "Bài viết", exact: true })).toBeVisible();
  await expect(page.locator(".article-editor-status")).toHaveText("Bản nháp");
  await expect(page.getByRole("button", { name: "Tạo bài viết", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Hủy", exact: true })).toBeVisible();
  await expect(page.locator(".article-compose-sidebar").getByRole("group", { name: "Ảnh đại diện (thumbnail)" })).toBeVisible();
  const actionBox = await page.locator(".article-editor-page .ops-submit").boundingBox();
  const composeBox = await page.locator(".article-compose").boundingBox();
  if (!actionBox || !composeBox) throw new Error("Article editor action bar and form must be visible.");
  expect(actionBox.y).toBeLessThan(composeBox.y);
  for (const width of [desktop.width, 375]) {
    await page.setViewportSize({ ...desktop, width });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const columns = await page.locator(".article-compose").evaluate(element => getComputedStyle(element).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(width >= 760 ? 2 : 1);
  }
  await page.setViewportSize(desktop);
  await page.getByLabel("Tiêu đề", { exact: true }).fill(title);
  await page.frameLocator(".tox-edit-area iframe").getByRole("textbox", { name: "Nội dung bài viết" }).fill("Nội dung bài viết có ảnh.");
  const center = page.getByRole("button", { name: "Align center", exact: true });
  if (!await center.isVisible()) await page.getByRole("button", { name: "Reveal or hide additional toolbar items" }).click();
  await center.click();
  await expect(page.frameLocator(".tox-edit-area iframe").locator("p")).toHaveCSS("text-align", "center");
  await page.getByRole("button", { name: "Chèn ảnh", exact: true }).click();
  const imageBytes = await readFile("public/techfest/google-g.png");
  const cover = page.getByLabel("Chọn ảnh đại diện", { exact: true });
  const coverFile = { name: "bia.png", mimeType: "image/png", buffer: imageBytes };
  await cover.setInputFiles(coverFile);
  await page.getByLabel("Mô tả ảnh bìa").fill("Ảnh bìa thử nghiệm");
  await expect(page.locator(".article-cover-dropzone img")).toBeVisible();
  await cover.setInputFiles({ ...coverFile, buffer: Buffer.alloc(750_001) });
  await expect(page.locator(".article-cover-card [role=alert]")).toContainText("750 KB");
  expect(await cover.evaluate(input => (input as HTMLInputElement).files?.[0]?.size)).toBe(imageBytes.length);
  await cover.setInputFiles(coverFile);
  await page.getByLabel("Tệp ảnh", { exact: true }).setInputFiles(["a.png", "b.png"].map(name => ({
    name, mimeType: "image/png", buffer: imageBytes,
  })));
  await page.getByLabel("Mô tả ảnh", { exact: true }).fill("Ảnh kiểm thử");
  await page.getByRole("button", { name: "Chèn vào bài" }).click();
  const editorImages = page.frameLocator(".tox-edit-area iframe").getByRole("img", { name: "Ảnh kiểm thử" });
  await expect(editorImages).toHaveCount(2);
  const editorImage = editorImages.first();
  await expect(editorImage).toHaveAttribute("src", /^blob:/);
  await expect(page.getByLabel("Đường dẫn tĩnh (slug)")).toHaveValue(/^kiem-thu-anh-bai-viet-/);
  await page.getByLabel("Mô tả ngắn").fill("Bản tóm tắt để xem trước.");
  await page.getByRole("button", { name: "Xem trước" }).click();
  const preview = page.getByRole("dialog", { name: "Xem trước bài viết" });
  await expect(preview.getByRole("heading", { name: title })).toBeVisible();
  await expect(preview.getByText("Bản tóm tắt để xem trước.")).toBeVisible();
  await expect(preview.getByText("Nội dung bài viết có ảnh.", { exact: true })).toHaveCSS("text-align", "center");
  await expect(preview.getByRole("img", { name: "Ảnh kiểm thử" })).toHaveCount(2);
  await expect(preview.getByRole("img", { name: "Ảnh kiểm thử" }).first()).toHaveAttribute("src", /^blob:/);
  const loadedImages = () => preview.locator("img").evaluateAll(images =>
    images.filter(image => image instanceof HTMLImageElement && image.complete &&
      image.naturalWidth > 0 && image.getBoundingClientRect().height > 0).length);
  await expect(preview.getByRole("img", { name: "Ảnh bìa thử nghiệm" })).toBeVisible();
  await expect.poll(loadedImages).toBe(3);
  await preview.getByRole("button", { name: "Đóng xem trước" }).click();
  await page.getByRole("button", { name: "Tạo bài viết", exact: true }).click();
  await expect(page).toHaveURL(content);
  const row = page.getByRole("row").filter({ hasText: title });
  await expect(row).toBeVisible();
  const articleLink = row.getByRole("link", { name: title, exact: true });
  const articleHref = await articleLink.getAttribute("href");
  if (!articleHref) throw new Error("Created article must have an editor link.");
  const articleId = new URL(articleHref, page.url()).searchParams.get("bai");
  if (!articleId) throw new Error("Created article editor link must include its article ID.");
  await articleLink.click();
  await expect(page.locator(".article-editor-page")).toBeVisible();
  await page.getByRole("button", { name: "Xem trước" }).click();
  await expect.poll(loadedImages).toBe(3);
  await preview.getByRole("button", { name: "Đóng xem trước" }).click();
  await page.getByRole("button", { name: "Bỏ ảnh bìa" }).click();
  await expect(page.locator(".article-cover-dropzone img")).toHaveCount(0);
  await page.getByRole("button", { name: "Xem trước" }).click();
  await expect.poll(loadedImages).toBe(2);
  await preview.getByRole("button", { name: "Đóng xem trước" }).click();
  await page.getByRole("button", { name: "Khôi phục ảnh đã lưu" }).click();
  await expect(page.locator(".article-cover-dropzone img")).toBeVisible();
  const privateSrc = (await editorImage.getAttribute("src"))!;
  expect(privateSrc).toMatch(/^\/quyen-quan-tri-admin\/media-bai-viet\/noi-dung\//);
  const publicSrc = privateSrc.slice(path.length);
  expect((await page.request.get(privateSrc)).headers()["content-type"]).toBe("image/webp");
  expect((await page.request.get(publicSrc)).status()).toBe(404);
  expect((await page.request.get(privateSrc, { headers: { "x-real-ip": "192.0.2.11" } })).status()).toBeGreaterThanOrEqual(400);

  await page.goto(content);
  const publish = row.getByRole("button", { name: "Xuất bản", exact: true });
  const draftActions = row.locator(".article-list-actions");
  for (const width of [desktop.width, 375]) {
    await page.setViewportSize({ ...desktop, width });
    const sizes = await draftActions.getByRole("link", { name: "Sửa", exact: true })
      .or(publish).or(row.getByRole("button", { name: "Xóa", exact: true }))
      .evaluateAll(actions => actions.map(action => {
        const { width, height, top } = action.getBoundingClientRect();
        return { width, height, top };
      }));
    expect(sizes).toHaveLength(3);
    expect(sizes.every(size => size.width === sizes[0].width && size.height === sizes[0].height)).toBe(true);
    if (width === desktop.width) expect(sizes.map(size => size.top)).toEqual(Array(3).fill(sizes[0].top));
    await expect(publish).toHaveText("");
    await expect(publish).toHaveAttribute("title", "Xuất bản");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize(desktop);
  await publish.click();
  await page.getByRole("button", { name: "Xác nhận công bố", exact: true }).click();
  await expect(row.locator(".article-row-date time")).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
  await expect(row.getByRole("button", { name: "Lưu trữ", exact: true })).toBeVisible();
  const archive = await row.getByRole("button", { name: "Lưu trữ", exact: true }).boundingBox();
  const remove = await row.getByRole("button", { name: "Xóa", exact: true }).boundingBox();
  expect(archive?.width).toBe(remove?.width);
  expect(archive?.height).toBe(remove?.height);
  expect(archive?.y).toBe(remove?.y);
  expect((await page.request.get(publicSrc)).headers()["content-type"]).toBe("image/webp");
  await page.goto(`/tin-tuc/${articleId}`);
  await expect(page.getByText("Nội dung bài viết có ảnh.", { exact: true })).toHaveCSS("text-align", "center");
  await expect(page.getByRole("img", { name: "Ảnh kiểm thử" })).toHaveCount(2);
  await expect(page.getByRole("img", { name: "Ảnh kiểm thử" }).first()).toHaveAttribute("src", publicSrc);

  await page.goto(content);
  const articleFilters = page.getByRole("search", { name: "Lọc bài viết" });
  const filterButton = articleFilters.getByRole("button", { name: "Lọc", exact: true });
  const filterControls = articleFilters.locator("label").or(filterButton);
  for (const width of [desktop.width, 375]) {
    await page.setViewportSize({ ...desktop, width });
    const boxes = await filterControls.evaluateAll(controls => controls.map(control => {
      const { height, top } = control.getBoundingClientRect();
      return { height, top };
    }));
    expect(boxes).toHaveLength(4);
    expect(boxes.every(box => box.height === boxes[0].height)).toBe(true);
    expect(new Set(boxes.map(box => box.top)).size).toBe(width === desktop.width ? 1 : 4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize(desktop);
  await articleFilters.getByRole("searchbox", { name: "Tìm theo tiêu đề" }).fill("kiem thu anh bai viet");
  const statusFilter = articleFilters.getByRole("combobox", { name: "Trạng thái bài viết" });
  const statusFrame = articleFilters.locator("label").filter({ has: page.getByRole("combobox", { name: "Trạng thái bài viết" }) });
  const restingBackground = await statusFrame.evaluate(label => getComputedStyle(label).backgroundColor);
  await statusFrame.hover({ position: { x: 12, y: 20 } });
  await expect(statusFrame).not.toHaveCSS("background-color", restingBackground);
  await statusFilter.click({ position: { x: 12, y: 20 } });
  await expect(statusFilter).toHaveCSS("appearance", "base-select");
  await expect.poll(() => statusFilter.evaluate(select => select.matches(":open"))).toBe(true);
  await statusFilter.press("Escape");
  await expect.poll(() => statusFilter.evaluate(select => select.matches(":open"))).toBe(false);
  await statusFilter.selectOption("published");
  await filterButton.click();
  await expect(page).toHaveURL(/loai=published/);
  await expect(row).toBeVisible();
  await expect(row.getByRole("link", { name: "Xem bài viết", exact: true })).toHaveText("");
  await page.getByRole("link", { name: "Xóa bộ lọc bài viết" }).click();
  await expect(page).toHaveURL(content);
  await row.getByRole("button", { name: "Lưu trữ", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận lưu trữ", exact: true }).click();
  await expect(row.getByText("Đã lưu trữ", { exact: true })).toBeVisible();
  expect((await page.request.get(publicSrc)).status()).toBe(404);

  await page.goto(content);
  const filters = page.getByRole("search", { name: "Lọc bài viết" });
  await filters.getByRole("searchbox", { name: "Tìm theo tiêu đề" }).fill(title);
  await filters.getByRole("button", { name: "Lọc", exact: true }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(title);
  const table = page.getByRole("table", { name: "Danh sách bài viết" });
  const articleRow = table.getByRole("row").filter({ hasText: title });
  await expect(table.getByRole("columnheader")).toHaveText([
    "", "STT", ...["Bài viết", "Danh mục", "Tác giả", "Trạng thái", "Ngày xuất bản", "Thao tác"],
  ]);
  await expect(articleRow.getByRole("rowheader")).toHaveText(title);
  await expect(articleRow.getByRole("cell").nth(1)).toHaveText("1");
  const selectAllArticles = table.getByRole("checkbox", { name: "Chọn tất cả kết quả" });
  await selectAllArticles.check();
  await expect(selectAllArticles).toBeChecked();
  const selected = page.getByText("Đã chọn 1 / 1 bài viết");
  await expect(selected).toBeVisible();
  const heading = (await page.getByRole("heading", { name: "Danh sách bài viết", exact: true }).boundingBox())!;
  const count = (await selected.boundingBox())!;
  expect(count.x).toBeGreaterThan(heading.x + heading.width);
  expect(count.y + count.height / 2).toBeCloseTo(heading.y + heading.height / 2, 0);
  expect((await filters.boundingBox())!.y).toBeGreaterThan(count.y + count.height);
  await page.getByRole("button", { name: "Xóa mục đã chọn" }).click();
  const deleteDialog = page.getByRole("dialog", { name: "Xóa mục đã chọn" });
  await expect(deleteDialog).toContainText("Xóa vĩnh viễn 1 bài viết");
  await deleteDialog.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(articleRow).toHaveCount(0);
});

test("keeps advanced article formatting in preview and on the public page", async ({ page }) => {
  const path = "/quyen-quan-tri-admin";
  const title = `Soạn bài có bảng ${randomUUID().slice(0, 8)}`;
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(`${path}?m=content&bai=tao`);
  await page.getByLabel("Tiêu đề", { exact: true }).fill(title);
  const editor = page.frameLocator(".tox-edit-area iframe").getByRole("textbox", { name: "Nội dung bài viết" });
  await editor.fill("Thông tin sự kiện");
  await page.evaluate(() => {
    const editor = (window as unknown as { tinymce: { activeEditor: import("tinymce").Editor } }).tinymce.activeEditor;
    editor.setContent('<p style="padding-left:24px"><a href="https://example.com/event"><span style="color:#164492;background-color:#ffefb4">Thông tin sự kiện</span></a></p><table><tbody><tr><th>Hoat dong</th><th>Thoi gian</th></tr><tr><td>Mo cua</td><td>9:00</td></tr><tr><td>Ket thuc</td><td>17:00</td></tr></tbody></table>');
    editor.dispatch("change");
  });
  await expect(editor.getByRole("table").getByRole("row")).toHaveCount(3);
  await page.getByRole("button", { name: "Xem trước" }).click();
  const preview = page.getByRole("dialog", { name: "Xem trước bài viết" });
  await expect(preview.getByRole("columnheader", { name: "Hoat dong" })).toBeVisible();
  await expect(preview.locator("[data-article-ink=blue][data-article-highlight=amber]")).toHaveText("Thông tin sự kiện");
  await preview.getByRole("button", { name: "Đóng xem trước" }).click();
  await page.getByRole("radio", { name: "Xuất bản", exact: true }).check();
  await page.getByRole("button", { name: "Tạo bài viết", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận công bố" }).click();
  await expect(page).toHaveURL(`${path}?m=content`);
  await page.goto("/tin-tuc");
  await page.getByRole("link", { name: title, exact: true }).click();
  await expect(page.getByRole("link", { name: "Thông tin sự kiện" })).toHaveAttribute("href", "https://example.com/event");
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(3);
});

test("keeps focus on the rounded staff search and role filter frames", async ({ page }) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(path + "?m=staff");
  const search = page.getByRole("searchbox", { name: "Tìm tài khoản" });
  await search.click();
  await expect(search).toHaveCSS("outline-style", "none");
  await expect(search.locator("..")).toHaveCSS("outline-style", "solid");
  await search.press("Tab");
  const role = page.getByRole("combobox", { name: "Lọc vai trò" });
  await expect(role).toBeFocused();
  await expect(role).toHaveCSS("outline-style", "none");
  await expect(role.locator("..")).toHaveCSS("outline-style", "solid");
});

test("reviews and publishes articles from the news review queue", async ({ page }, testInfo) => {
  const path = "/quyen-quan-tri-admin";
  const title = `Đợt duyệt tin ${randomUUID().slice(0, 8)}`;
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(`${path}?m=content&bai=tao`);
  await page.getByLabel("Tiêu đề", { exact: true }).fill(title);
  await page.getByLabel("Mô tả ngắn").fill("Bài gửi duyệt từ trang soạn tin.");
  await page.frameLocator(".tox-edit-area iframe").getByRole("textbox", { name: "Nội dung bài viết" }).fill("Nội dung sẽ được đọc trong trang Duyệt Tin.");
  await page.getByRole("radio", { name: "Gửi duyệt" }).check();
  await page.getByRole("switch", { name: /Tin nổi bật/ }).check();
  await page.locator(".article-editor-page").screenshot({ path: testInfo.outputPath("article-compose.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Tạo bài viết" }).click();
  await page.getByRole("button", { name: "Xác nhận gửi" }).click();
  await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
  await page.getByRole("navigation", { name: "Chức năng quản trị" }).getByRole("link", { name: "Duyệt Tin" }).click();
  const reviewTable = page.getByRole("table", { name: "Hàng chờ duyệt" });
  await expect(reviewTable.getByRole("columnheader")).toHaveText(["STT", "Bài viết và chuyên mục", "Tác giả và thời gian", "Trạng thái", "Thao tác"]);
  await expect(page.getByRole("navigation", { name: "Trạng thái duyệt tin" }).getByRole("link")).toHaveCount(4);
  const desktop = page.viewportSize()!;
  for (const width of [desktop.width, 375]) {
    await page.setViewportSize({ ...desktop, width });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: testInfo.outputPath(`news-review-${width}.png`), animations: "disabled" });
  }
  await page.setViewportSize(desktop);
  await page.getByRole("link", { name: title, exact: true }).click();
  await expect(page.getByRole("button", { name: "Duyệt và xuất bản" })).toBeVisible();

  const reviewUrl = new URL(page.url());
  const id = reviewUrl.searchParams.get("bai")!;
  const returnId = randomUUID();
  const reviewCategory = randomUUID();
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    database.prepare("INSERT INTO ops_article_categories(id,name,name_key) VALUES (?,?,?)")
      .run(reviewCategory,"Tin hàng chờ " + reviewCategory,reviewCategory);
    database.prepare("INSERT INTO ops_article_category_links(article_id,category_id) VALUES (?,?)").run(id,reviewCategory);
    database.prepare("INSERT INTO ops_content(id,title,body,author,status) VALUES (?,?,?,?,'review')")
      .run(returnId,"Bài phải chỉnh sửa " + returnId,"Nội dung cần bổ sung.","e2e-editor");
  } finally {
    database.close();
  }
  await page.reload();
  await expect(page.getByText("Nội dung sẽ được đọc trong trang Duyệt Tin.")).toBeVisible();
  await page.getByRole("button", { name: "Duyệt và xuất bản" }).click();
  await page.getByRole("dialog", { name: "Duyệt và xuất bản" }).getByRole("button", { name: "Xác nhận xuất bản" }).click();
  await expect(page.getByRole("table", { name: "Bài đã xuất bản" }).getByRole("link", { name: title, exact: true })).toBeVisible();
  const filters = page.getByRole("search", { name: "Tìm bài duyệt" });
  await filters.getByRole("searchbox").fill(title);
  await filters.getByRole("combobox", { name: "Danh mục bài duyệt" }).selectOption(reviewCategory);
  await filters.getByRole("combobox", { name: "Tác giả bài duyệt" }).selectOption("administrator");
  await filters.getByRole("button", { name: "Lọc" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("tac-gia")).toBe("administrator");
  await expect(page.getByRole("table", { name: "Bài đã xuất bản" }).getByRole("link", { name: title, exact: true })).toBeVisible();
  await page.goto(path + "?m=news-review");
  const pendingRow = page.getByRole("row").filter({ hasText: returnId });
  await pendingRow.getByRole("link", { name: "Bài phải chỉnh sửa " + returnId, exact: true }).click();
  const reason = page.getByLabel("Lý do trả bài");
  await expect(reason).toHaveAttribute("required", "");
  await reason.fill("Vui lòng bổ sung nguồn trích dẫn cho bài viết.");
  await page.getByRole("button", { name: "Trả về bản nháp" }).click();
  await page.getByRole("dialog", { name: "Trả về bản nháp" }).getByRole("button", { name: "Trả về bản nháp" }).click();
  await expect(page.getByRole("table", { name: "Bài bị từ chối" }).getByRole("row").filter({ hasText: returnId }))
    .toContainText("Bị từ chối");
  await page.goto("/tin-tuc");
  const publishedLink = page.getByRole("link", { name: title });
  await expect(publishedLink).toHaveAttribute("href", new RegExp(`^/tin-tuc/dot-duyet-tin-.+--${id}$`));
  await publishedLink.click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("publishes uploaded article files and edits the display date and byline", async ({ page }, testInfo) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  const clip = await readFile("tests/fixtures/blue.webm");
  for (const { type, field, name, mimeType, buffer } of [
    { type: "Tài liệu (PDF/Doc)", field: "Tải tài liệu", name: "tài liệu.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n") },
    { type: "Video", field: "Tải video", name: "video.webm", mimeType: "video/webm", buffer: clip },
  ]) {
    const title = `Định dạng ${type} ${randomUUID().slice(0, 8)}`;
    await page.goto(`${path}?m=content&bai=tao`);
    await page.getByLabel("Tiêu đề", { exact: true }).fill(title);
    await page.getByRole("radio", { name: type, exact: true }).check();
    if (type === "Video") {
      await page.getByLabel(field, { exact: true }).setInputFiles({ name, mimeType, buffer });
    } else {
      const transfer = await page.evaluateHandle(({ name, mimeType, bytes }) => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array(bytes)], name, { type: mimeType }));
        return data;
      }, { name, mimeType, bytes: Array.from(buffer) });
      await page.locator(".article-media-dropzone").dispatchEvent("drop", { dataTransfer: transfer });
      await transfer.dispose();
    }
    await expect(page.locator(".article-editor-shell")).toBeHidden();
    await page.getByRole("radio", { name: "Văn bản", exact: true }).check();
    await page.getByRole("radio", { name: type, exact: true }).check();
    await expect(page.locator(".article-media-selected")).toContainText(name);
    await page.getByLabel("Ngày xuất bản", { exact: true }).fill("2026-11-19");
    await page.getByLabel("Tác giả biên tập").fill("Ban biên tập TechFest");
    await page.getByRole("switch", { name: /Tin nổi bật/ }).check();
    if (type !== "Video") await page.getByRole("radio", { name: "Xuất bản", exact: true }).check();
    await page.getByRole("button", { name: "Xem trước" }).click();
    const preview = page.getByRole("dialog", { name: "Xem trước bài viết" });
    if (type === "Video") await expect(preview.locator("video")).toHaveAttribute("src", /^blob:/);
    else await expect(preview.getByRole("link", { name })).toHaveAttribute("href", /^blob:/);
    await page.getByRole("button", { name: "Đóng xem trước" }).click();
    if (type === "Video") await page.locator(".article-editor-page").screenshot({ path: testInfo.outputPath("article-media-editor.png"), animations: "disabled" });
    await page.getByRole("button", { name: "Tạo bài viết", exact: true }).click();
    if (type !== "Video") await page.getByRole("button", { name: "Xác nhận công bố" }).click();
    const articleLink = page.getByRole("table", { name: "Danh sách bài viết" }).getByRole("link", { name: title, exact: true });
    if (type === "Video") {
      await articleLink.click();
      await page.getByRole("button", { name: "Xem trước" }).click();
      const privateFile = await page.getByRole("dialog", { name: "Xem trước bài viết" }).locator("video").getAttribute("src");
      expect(privateFile).toMatch(/^\/quyen-quan-tri-admin\/media-bai-viet\/tep\//);
      expect((await page.request.head(privateFile!)).status()).toBe(200);
      expect((await page.request.get(privateFile!.slice(path.length))).status()).toBe(404);
      await page.goto(path + "?m=content");
      const draft = page.getByRole("table", { name: "Danh sách bài viết" }).getByRole("row")
        .filter({ has: page.getByRole("link", { name: title, exact: true }) });
      await draft.getByRole("button", { name: "Xuất bản", exact: true }).click();
      await page.getByRole("button", { name: "Xác nhận công bố", exact: true }).click();
      await expect(draft.getByText("Đã công bố", { exact: true })).toBeVisible();
    }
    await articleLink.click();
    await expect(page.getByLabel("Ngày xuất bản", { exact: true })).toHaveValue("2026-11-19");
    await page.getByLabel("Ngày xuất bản", { exact: true }).fill("2026-11-21");
    await page.getByLabel("Tác giả biên tập").fill("Nhóm nội dung TechFest");
    await page.getByRole("button", { name: "Lưu thông tin xuất bản" }).click();
    await confirmSave(page);
    await expect(page.getByRole("status")).toContainText("Đã");
    await page.goto("/");
    const homeArticle = page.locator(".home-news-grid").getByText(title, { exact: true });
    await expect(homeArticle).toHaveCount(0);
    await page.goto("/trai-nghiem");
    await expect(page.locator(".site-news")).toHaveCount(0);
    await page.goto("/tin-tuc");
    await page.getByRole("link", { name: title, exact: true }).click();
    const media = type === "Video" ? page.locator("video.article-video") : page.getByRole("link", { name, exact: true });
    const url = await media.getAttribute(type === "Video" ? "src" : "href");
    expect(url).toMatch(/^\/media-bai-viet\/tep\//);
    const response = await page.request.get(url!, { headers: { range: "bytes=1-8" } });
    expect(response.status()).toBe(206);
    expect(response.headers()["content-type"]).toBe(mimeType);
    expect(await response.body()).toEqual(buffer.subarray(1, 9));
    if (type === "Video") {
      await media.scrollIntoViewIfNeeded();
      await media.evaluate(async element => {
        const video = element as HTMLVideoElement;
        video.muted = true;
        await video.play();
      });
      await expect.poll(() => media.evaluate(video => (video as HTMLVideoElement).readyState)).toBeGreaterThan(0);
    }
    else expect(response.headers()["content-disposition"]).toMatch(/^attachment;/);
    await expect(page.getByText("Nhóm nội dung TechFest", { exact: true })).toBeVisible();
    await expect(page.locator(".news-article-heading time")).toHaveAttribute("datetime", /^2026-11-21T/);
  }
});

test("admin can close and delete an unused delegation and rename and delete its school", async ({ page }, testInfo) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  const id = randomUUID();
  const school = `Trường kiểm thử ${id}`;
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000");
  database.prepare("INSERT INTO ops_schools VALUES(?,?)").run(id, school);
  database.prepare("INSERT INTO ops_sites VALUES(?,?,'Hội trường','2099-06-03',3,'draft')").run(id, "Ngày hội kiểm thử");
  database.prepare("INSERT INTO ops_groups VALUES(?,?,?,1,'pending')").run(id, id, id);
  database.close();

  await page.goto(`${path}?m=schools`);
  const schoolRow = page.getByRole("row").filter({ has: page.getByRole("cell", { name: school, exact: true }) });
  await expect(schoolRow.getByText("Còn đoàn đã đăng ký")).toBeVisible();
  await expect(schoolRow.getByRole("button", { name: "Xóa", exact: true })).toBeDisabled();
  const delegation = page.getByRole("row").filter({ hasText: school }).filter({ hasText: "Ngày hội kiểm thử" });
  const viewDelegation = delegation.getByRole("button", { name: /^Xem chi tiết đoàn/ });
  const delegationDetails = delegation.getByRole("dialog", { name: "Chi tiết đoàn", exact: true });
  await expect(viewDelegation).toHaveText("");
  await viewDelegation.click();
  await delegationDetails.getByRole("button", { name: "Duyệt đoàn", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận duyệt", exact: true }).click();
  await expect(delegation.getByRole("cell", { name: "Đã xác nhận", exact: true })).toBeVisible();
  await expect(delegationDetails).toBeHidden();
  const closeButton = delegationDetails.getByRole("button", { name: "Đóng cấp suất", exact: true });
  const closeDialog = page.getByRole("dialog", { name: "Đóng cấp suất", exact: true });
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const delegationTable = page.locator(".ops-delegation-table");
    await expect(delegationTable).toBeVisible();
    expect(await delegationTable.evaluate(table => table.scrollWidth <= table.parentElement!.clientWidth)).toBe(true);
    const height = (await delegation.boundingBox())?.height;
    await delegationTable.screenshot({ path: testInfo.outputPath(`delegations-${width}.png`), animations: "disabled" });
    await viewDelegation.click();
    await closeButton.click();
    await expect(closeDialog).toContainText(school);
    expect((await delegation.boundingBox())?.height).toBe(height);
    await closeDialog.getByRole("button", { name: "Hủy" }).click();
    await delegationDetails.getByRole("button", { name: "Đóng chi tiết" }).click();
  }
  await viewDelegation.click();
  await closeButton.click();
  await closeDialog.getByRole("button", { name: "Xác nhận đóng" }).click();
  await expect(delegation.getByRole("cell", { name: "Đã đóng", exact: true })).toBeVisible();
  await expect(delegationDetails).toBeHidden();
  const dialog = page.getByRole("dialog", { name: "Xóa đoàn" });
  const deleteDelegation = delegationDetails.getByRole("button", { name: "Xóa đoàn", exact: true });
  await viewDelegation.click();
  await deleteDelegation.click();
  await expect(dialog).toContainText(school);
  await dialog.getByRole("button", { name: "Hủy" }).click();
  await expect(delegation).toBeVisible();
  await deleteDelegation.click();
  await dialog.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(delegation).toHaveCount(0);
  await expect(page.getByRole("cell", { name: school, exact: true })).toBeVisible();

  await page.setViewportSize({ width: 375, height: 800 });
  const directory = page.locator(".school-directory-table");
  expect(await directory.evaluate(table => table.scrollWidth <= table.parentElement!.clientWidth)).toBe(true);
  const rowHeight = (await schoolRow.boundingBox())?.height;
  await schoolRow.getByRole("button", { name: "Sửa", exact: true }).click();
  const editSchool = page.getByRole("dialog", { name: "Sửa tên trường hoặc đơn vị" });
  const nameInput = editSchool.getByLabel("Tên trường hoặc đơn vị", { exact: true });
  await expect(nameInput).toHaveValue(school);
  expect((await schoolRow.boundingBox())?.height).toBe(rowHeight);
  const renamed = "Trường đã đổi tên";
  await nameInput.fill(renamed);
  await editSchool.getByRole("button", { name: "Lưu tên" }).click();
  await confirmSave(page);
  await expect(editSchool).not.toBeVisible();
  const renamedRow = page.getByRole("row").filter({ has: page.getByRole("cell", { name: renamed, exact: true }) });
  await renamedRow.getByRole("button", { name: "Xóa", exact: true }).click();
  const deleteSchool = page.getByRole("dialog", { name: "Xóa", exact: true });
  await expect(deleteSchool).toContainText(renamed);
  await deleteSchool.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(renamedRow).toHaveCount(0);
});

test("admin enforces the IP allowlist and retired Microsoft endpoints stay unavailable", async ({ request, baseURL }) => {
  const blocked = { origin: baseURL!, "x-real-ip": "192.0.2.11" };
  expect((await request.get("/quyen-quan-tri-admin", { headers: blocked })).status()).toBe(403);
  expect((await request.post("/auth/microsoft", {
    headers: blocked, form: { area: "admin" }, maxRedirects: 0,
  })).status()).toBe(404);

  const participantStart = await request.post("/auth/google", {
    headers: blocked, form: {}, maxRedirects: 0,
  });
  expect(participantStart.status()).toBe(303);
  expect(participantStart.headers().location).toMatch(googleAuthorization);

  expect((await request.get("/auth/microsoft/callback",{headers:blocked,maxRedirects:0})).status()).toBe(404);
  expect((await request.get("/quyen-quan-tri-admin/bao-cao/csv",{headers:blocked,maxRedirects:0})).status()).toBe(403);
});

test("Gemini preview requires review before saving imported questions", async ({page}) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", {name:"Tổng quan"})).toBeVisible();
  await page.goto(path + "/bai-danh-gia/tao");
  const title = "Đề AI " + randomUUID();
  await page.getByLabel("Tên bộ đề").fill(title);
  await page.getByRole("radio", {name:"Nghề nghiệp"}).check();
  const ai = page.getByRole("tab",{name:"Tải file lên"});
  await expect(page.getByRole("tab",{name:"Nhận diện bằng AI"})).toHaveCount(0);
  await ai.click();
  await page.setViewportSize({width:375,height:850});
  await expect(page.getByText("Tối đa 50 câu hỏi", {exact:true})).toBeVisible();
  const recognize = page.getByRole("button",{name:"Nhận diện câu hỏi"});
  await page.getByLabel("Tệp đề bài").setInputFiles({name:"long.txt",mimeType:"text/plain",buffer:Buffer.from("overflow")});
  await recognize.click();
  await expect(page.getByText("Hãy chia đề thành tệp tối đa 50 câu.")).toBeVisible();
  await page.getByLabel("Tệp đề bài").setInputFiles({name:"de.txt",mimeType:"text/plain",buffer:Buffer.from("Câu hỏi")});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await recognize.click();
  const panel = page.getByRole("tabpanel", {name:"Tải file lên"});
  await expect(panel.locator("textarea")).toHaveCount(50);
  await expect(panel.getByRole("button",{name:"Thêm câu hỏi"})).toBeDisabled();
  const first = panel.getByRole("group",{name:"Câu 1",exact:true});
  await expect(first.getByLabel("Đáp án đúng")).toHaveValue("");
  await first.getByLabel("Đáp án đúng").selectOption("A");
  await first.getByLabel("Câu hỏi").fill("Nội dung đã sửa");
  await page.getByRole("tab",{name:"Soạn câu trắc nghiệm"}).click();
  await ai.click();
  await expect(first.getByLabel("Câu hỏi")).toHaveValue("Nội dung đã sửa");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.setViewportSize({width:1280,height:850});
  await page.getByRole("button",{name:"Lưu",exact:true}).click();
  await confirmSave(page);
  await expect(page.getByRole("row").filter({hasText:title})).toBeVisible();
});

test("authors multiple-choice assessments and keeps inputs when switching tabs", async ({ page }, testInfo) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(path + "/bai-danh-gia/tao");
  await page.setViewportSize({ width: 375, height: 850 });
  const title = `Đề trắc nghiệm ${randomUUID()}`;
  await page.getByLabel("Tên bộ đề").fill(title);
  await page.getByRole("radio", { name: "Nghề nghiệp" }).check();
  const upload = page.getByRole("tab", { name: "Tải file lên" });
  await page.getByLabel("Tệp đề bài").setInputFiles({
    name: "de-cu.txt", mimeType: "text/plain", buffer: Buffer.from("Tệp này thuộc tab tải lên"),
  });
  const manual = page.getByRole("tab", { name: "Soạn câu trắc nghiệm" });
  await upload.focus();
  await upload.press("ArrowRight");
  await expect(manual).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: "Tải file mẫu Excel" })).toHaveCount(0);
  const first = page.getByRole("group", { name: "Câu 1", exact: true });
  await first.getByLabel("Câu hỏi").fill("Câu hỏi 1");
  await upload.click();
  await expect(page.getByText("de-cu.txt")).toBeVisible();
  await page.getByRole("button", { name: "Bỏ tệp đã chọn" }).click();
  await expect(page.getByText("de-cu.txt")).toHaveCount(0);
  await page.getByLabel("Tệp đề bài").setInputFiles({
    name: "de-cu.txt", mimeType: "text/plain", buffer: Buffer.from("Tệp này thuộc tab tải lên"),
  });
  await manual.click();
  await expect(first.getByLabel("Câu hỏi")).toHaveValue("Câu hỏi 1");
  await first.getByRole("button", { name: "Thu gọn" }).click();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(first.getByRole("textbox", { name: "Đáp án A" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  for (let index = 1; index <= 12; index++) {
    if (index > 1) await page.getByRole("button", { name: "Thêm câu hỏi" }).click();
    const card = page.getByRole("group", { name: `Câu ${index}`, exact: true });
    await card.getByLabel("Câu hỏi").fill(`Câu hỏi ${index}`);
    for (const letter of ["A", "B", "C", "D"]) await card.getByRole("textbox", { name: `Đáp án ${letter}` }).fill(`Nội dung ${letter}`);
    if (index === 1) {
      await card.getByRole("button", { name: "Thêm đáp án" }).click();
      await card.getByLabel("Đáp án E", { exact: true }).fill("Nội dung E");
      await card.getByRole("button", { name: "Thêm đáp án" }).click();
      await card.getByLabel("Đáp án đúng").selectOption("F");
      await card.getByRole("button", { name: "Bỏ đáp án F" }).click();
      await expect(card.getByLabel("Đáp án đúng")).toHaveValue("");
      await card.screenshot({ path: testInfo.outputPath("answers.png"), animations: "disabled" });
    }
    await card.getByLabel("Đáp án đúng").selectOption(index === 1 ? "E" : "C");
    await card.getByRole("button", { name: "Thu gọn" }).click();
    await expect(card.getByRole("textbox")).toHaveCount(0);
    await expect(card.getByText(`Câu hỏi ${index}`, { exact: true }).filter({ visible: true })).toHaveCount(1);
    if (index === 2) {
      await first.getByRole("button", { name: "Mở rộng" }).click();
      await expect(first.getByLabel("Câu hỏi")).toHaveValue("Câu hỏi 1");
      await expect(first.getByLabel("Đáp án E", { exact: true })).toHaveValue("Nội dung E");
      await expect(first.getByLabel("Đáp án đúng")).toHaveValue("E");
      await expect(card.getByRole("button", { name: "Mở rộng" })).toBeVisible();
      await first.getByRole("button", { name: "Thu gọn" }).click();
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await first.screenshot({ path: testInfo.outputPath("collapsed.png") });
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await confirmSave(page);
  const assessment = page.getByRole("row").filter({ hasText: title });
  await expect(assessment).toContainText("Đã duyệt");
  const read = assessment.getByRole("button", { name: "Đọc câu hỏi" });
  await expect(read).toHaveText("");
  await read.click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog.getByText("Câu hỏi 12", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng chi tiết" }).click();
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    const answerKey = database.prepare("SELECT answers FROM ops_bank_answer_keys k JOIN ops_banks b ON b.id=k.bank_id WHERE b.title=?").get(title);
    expect(JSON.parse(String(answerKey?.answers))).toEqual(["E", ...Array(11).fill("C")]);
  } finally {
    database.close();
  }
  await page.getByRole("link", { name: "Ngân hàng bộ đề", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ngân hàng bộ đề" })).toBeVisible();
  const link = page.getByRole("link", { name: title, exact: true });
  const href = await link.getAttribute("href");
  await page.goto(href!);
  await expect(page.locator('select[name="key"]')).toHaveCount(12);
  await expect(page.locator('select[name="key"]').first()).toHaveValue("E");
  await page.getByRole("button", { name: "Tạo bản nháp tự chấm" }).click();
  await expect(page).toHaveURL(/danh-gia-truc-tuyen[/][a-f0-9-]{36}/);
  await page.goto("/quyen-quan-tri-admin/danh-gia-truc-tuyen");
  await expect(page.locator(".version-list tbody tr").filter({ hasText: title })
    .getByRole("link", { name: `Xem câu hỏi và đáp án của ${title}` })).toBeVisible();
});

test("downloads import templates from assessment and enrolment screens", async ({ page }, testInfo) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(path + "/bai-danh-gia/tao");
  await expect(page.getByRole("link", { name: "Tải file mẫu Excel" })).toHaveCount(0);
  const upload = page.locator(".assessment-files");
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await upload.screenshot({ path: testInfo.outputPath(`upload-${width}.png`), animations: "disabled" });
    const heading = await upload.getByRole("heading").boundingBox();
    for (const link of await upload.getByRole("link").all()) {
      const button = await link.boundingBox();
      expect(button!.x).toBeGreaterThan(heading!.x + heading!.width);
      expect(button!.y + button!.height / 2).toBeCloseTo(heading!.y + heading!.height / 2, 0);
    }
    const drop = await upload.locator(".assessment-drop").boundingBox();
    expect(drop!.width).toBeCloseTo((await upload.boundingBox())!.width, 0);
    expect(drop!.height).toBeGreaterThanOrEqual(180);
  }
  await page.setViewportSize({ width: 1280, height: 850 });
  for (const format of ["DOCX", "PDF"]) {
    const pending = page.waitForEvent("download");
    await page.getByRole("link", { name: "Tải file mẫu " + format }).click();
    const download = await pending;
    const filename = "mau-de-danh-gia." + format.toLowerCase();
    expect(download.suggestedFilename()).toBe(filename);
    expect(await readFile((await download.path())!)).toEqual(await readFile("public/techfest/" + filename));
  }
  await page.goto(path + "?m=schools");
  const link = page.getByRole("link", { name: "Tải file mẫu Excel" });
  await expect(link).toBeVisible();
  const response = await page.request.get((await link.getAttribute("href"))!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"]).toMatch(/\.xlsx"/);
  expect(await response.body()).toEqual(await readFile("lib/templates/Mau_cap_suat_techfest.xlsx"));
  const { readSheet } = await import("read-excel-file/node");
  expect((await readSheet(await response.body(), 1))[4]).toEqual(["STT", "Họ và tên", "Ngày tháng năm sinh", "Mã số học sinh/sinh viên", "Số điện thoại", "Email", "Ghi chú"]);
});

test("records on-site assessment progress with only the relevant fields", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(path + "?m=tests");
  const banks = page.getByRole("table", { name: "Bài đánh giá", exact: true });
  const progress = page.getByRole("table", { name: "Ghi nhận bài đánh giá" });
  await expect(banks.getByRole("columnheader")).toHaveText(["STT", "Tên bài", "Loại bài", "Phiên bản", "Trạng thái", "Thao tác"]);
  await expect(progress.getByRole("columnheader")).toHaveText(["STT", "Mã tham gia", "Điểm tổ chức", "Năng lực số", "Nghề nghiệp", "Thao tác"]);
  await page.screenshot({ path: testInfo.outputPath("tables.png") });
  const id = randomUUID();
  const code = "TF-" + id.slice(0, 8);
  const email = id + "@example.com";
  const db = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  db.exec("PRAGMA busy_timeout=5000");
  try {
    db.prepare("INSERT INTO ops_sites VALUES(?,'Ngày hội kiểm tra','Hội trường','2099-06-03',3,'published')").run(id);
    db.prepare("INSERT INTO ops_schools VALUES(?,?)").run(id, "Trường " + id);
    db.prepare("INSERT INTO ops_groups VALUES(?,?,?,1,'approved')").run(id, id, id);
    db.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,delivery_mode)
      VALUES(?,'An','Lê','2000-01-01','+84901234567',?,1,'preview')`).run(email, code);
    db.prepare("INSERT INTO ops_roster VALUES(?,?,?,?,?,1)").run(id, id, id, email, code);
    await page.reload();
    const form = page.locator(".assessment-progress-form");
    await page.getByRole("searchbox", { name: "Tìm mã tham gia hoặc điểm tổ chức" }).fill(code);
    const row = progress.getByRole("row").filter({ hasText: code });
    const record = row.getByRole("button", { name: "Ghi nhận" });
    await expect(row.getByText("Chưa ghi nhận", { exact: true })).toHaveCount(2);
    await page.screenshot({ path: testInfo.outputPath("checked-in.png") });
    const save = form.getByRole("button", { name: "Lưu", exact: true });
    const score = form.locator('[name="score"]');
    const answers = form.locator("textarea");
    await record.click();
    await expect(form).toContainText(code);
    await expect(score).toHaveCount(0);
    await expect(answers).toHaveCount(0);
    await form.getByText("Thiết bị", { exact: true }).click();
    await expect(form.getByLabel("Trạng thái")).toHaveValue("done");
    await score.fill("95");
    await form.getByRole("button", { name: "Hủy" }).click();
    await page.getByRole("button", { name: "Bỏ thay đổi", exact: true }).click();
    await expect(form).toHaveCount(0);
    await record.click();
    await save.click();
    await confirmSave(page);
    await expect(row).toContainText("Phiếu giấy chờ nhập");
    await record.click();
    await expect(form.getByText("Đã lưu tiến độ tại điểm.")).toHaveCount(0);
    await score.fill("88");
    await form.screenshot({ path: testInfo.outputPath("progress.png") });
    await save.click();
    await confirmSave(page);
    await expect(row).toContainText("Hoàn tất");
    await record.click();
    await expect(form.getByLabel("Bài đánh giá")).toHaveValue("career");
    await form.getByLabel("Trạng thái").selectOption("done");
    await expect(score).toHaveCount(0);
    await answers.fill("A\n\nB");
    await expect(save).toBeDisabled();
    await expect(form.getByText(/Kiểm tra dòng 2/)).toBeVisible();
    await answers.fill(Array(12).fill("A").join("\n"));
    await page.setViewportSize({ width: 375, height: 840 });
    expect(await form.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await form.screenshot({ path: testInfo.outputPath("progress-mobile.png"), animations: "disabled" });
    await save.click();
    await confirmSave(page);
    await expect(row.getByText("Hoàn tất", { exact: true })).toHaveCount(2);
    await expect(record).toHaveCount(0);
    expect(db.prepare("SELECT score FROM ops_progress WHERE member_id=? AND track='digital'").get(id)?.score).toBe(88);
  } finally {
    db.prepare("DELETE FROM ops_career_paper_answers WHERE history_id IN (SELECT id FROM ops_progress_history WHERE member_id=?)").run(id);
    db.prepare("DELETE FROM ops_progress_history WHERE member_id=?").run(id);
    db.prepare("DELETE FROM ops_progress WHERE member_id=?").run(id);
    db.prepare("DELETE FROM ops_roster WHERE id=?").run(id);
    db.prepare("DELETE FROM ops_groups WHERE id=?").run(id);
    db.prepare("DELETE FROM ops_schools WHERE id=?").run(id);
    db.prepare("DELETE FROM ops_site_versions WHERE site_id=?").run(id);
    db.prepare("DELETE FROM ops_sites WHERE id=?").run(id);
    db.prepare("DELETE FROM registrations WHERE email=?").run(email);
    db.close();
  }
});

test("previews the school roster table and saves only after confirmation", async ({ page }) => {
  const path = "/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  const id = randomUUID();
  const code = `00${id.slice(0, 8).toUpperCase()}`;
  const email = `cap-suat-${id}@example.com`;
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000");
  try {
    database.prepare("INSERT INTO ops_sites VALUES(?,'Ngày hội nhập danh sách','Hội trường','2099-06-03',3,'published')").run(id);
    database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
      VALUES(?,1,'Ngày hội nhập danh sách','Hội trường','2099-06-03',3,1)`).run(id);
    database.prepare("INSERT INTO ops_schools VALUES(?,?)").run(id, `Trường nhập danh sách ${id}`);
    database.prepare("INSERT INTO ops_groups VALUES(?,?,?,1,'approved')").run(id, id, id);
    database.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,delivery_mode)
      VALUES(?,'An','Lê','2000-01-01','+84901234567',?,1,'preview')`).run(email, code);
    const { default: writeXlsxFile } = await import("write-excel-file/node");
    const rows = [
      ["Chương trình"], [], [], [], ["STT", "Họ và tên", "Ngày tháng năm sinh", "Mã số học sinh/sinh viên", "Số điện thoại", "Email", "Ghi chú"],
      ["1", "Lê An", "01/01/2000", "", "0901234567", email, ""],
    ];
    const buffer = await writeXlsxFile(rows.map(row => row.map(value => ({ type: String, value })))).toBuffer();
    await page.goto(path + "?m=schools#cap-suat-hoc-sinh");
    const section = page.locator("#cap-suat-hoc-sinh");
    const group = section.getByLabel("Đoàn đã duyệt");
    const upload = section.getByLabel("Nhập danh sách từ Excel");
    const save = section.getByRole("button", { name: "Lưu", exact: true });
    const count = section.getByText("1 học sinh/sinh viên", { exact: true });
    const preview = section.getByRole("table", { name: "Danh sách suất tham gia đã tải lên" });
    const roster = database.prepare("SELECT email FROM ops_roster WHERE group_id=?");
    await expect(section.getByRole("textbox")).toHaveCount(0);
    await expect(save).toBeDisabled();
    await group.selectOption(id);
    await upload.setInputFiles({ name: "cap-suat.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer });
    await expect(count).toBeVisible();
    await expect(preview.getByRole("columnheader")).toHaveText([
      "STT", "Họ và tên", "Ngày tháng năm sinh", "Mã số học sinh/sinh viên", "Số điện thoại", "Email", "Ghi chú",
    ]);
    await expect(preview.getByRole("row").nth(1).getByRole("cell")).toHaveText(["1", "Lê An", "01/01/2000", "", "0901234567", email, ""]);
    expect(roster.all(id)).toHaveLength(0);
    await section.getByRole("button", { name: "Quay lại" }).click();
    await page.getByRole("button", { name: "Bỏ thay đổi", exact: true }).click();
    await expect(count).toHaveCount(0);
    await expect(preview).toHaveCount(0);
    await expect(upload).toHaveValue("");
    await expect(save).toBeDisabled();
    expect(roster.all(id)).toHaveLength(0);

    await group.selectOption(id);
    await upload.setInputFiles({ name: "cap-suat.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer });
    await expect(count).toBeVisible();
    await save.click();
    await confirmSave(page);
    await expect.poll(() => roster.get(id)?.email).toBe(email);
  } finally {
    database.prepare("DELETE FROM ops_roster WHERE group_id=?").run(id);
    database.prepare("DELETE FROM ops_school_members WHERE school_id=?").run(id);
    database.prepare("DELETE FROM registrations WHERE email=?").run(email);
    database.prepare("DELETE FROM ops_groups WHERE id=?").run(id);
    database.prepare("DELETE FROM ops_site_versions WHERE site_id=?").run(id);
    database.prepare("DELETE FROM ops_sites WHERE id=?").run(id);
    database.prepare("DELETE FROM ops_schools WHERE id=?").run(id);
    database.close();
  }
});

test("admin uploads and publishes an assessment document without a separate review", async ({ page, request }, testInfo) => {
  const admin = "/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto(`${admin}?m=tests`);
  await expect(page.getByRole("heading", { name: "Đánh giá năng lực", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tạo bộ đề tài liệu" }).click();
  await expect(page).toHaveURL(`${admin}/bai-danh-gia/tao`);
  await expect(page.getByRole("heading", { name: "Tạo bộ đề tài liệu", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ghi nhận bài đánh giá" })).toHaveCount(0);

  const title = "Đề đánh giá năng lực kiểm thử";
  const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");
  await page.getByLabel("Tên bộ đề").fill(title);
  await page.getByRole("radio", { name: "Năng lực số" }).check();
  const transfer = await page.evaluateHandle(bytes => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], "de-bai.pdf", { type: "application/pdf" }));
    return data;
  }, Array.from(pdf));
  await page.locator(".assessment-drop").dispatchEvent("drop", { dataTransfer: transfer });
  await transfer.dispose();
  await expect(page.getByText("de-bai.pdf", { exact: true })).toBeVisible();
  await page.locator("#tao-bai-danh-gia").screenshot({ path: testInfo.outputPath("assessment-upload-desktop.png"), animations: "disabled" });
  await page.setViewportSize({ width: 375, height: 850 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.locator("#tao-bai-danh-gia").screenshot({ path: testInfo.outputPath("assessment-upload-mobile.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await confirmSave(page);
  await expect(page).toHaveURL(`${admin}?m=tests`);
  const assessment = page.getByRole("row").filter({ hasText: title });
  await expect(assessment.getByText("Đã duyệt", { exact: true })).toBeVisible();
  await expect(assessment.getByRole("button", { name: "Duyệt bài" })).toHaveCount(0);
  const previewUrl = (await assessment.getByRole("link", { name: "Tải PDF" }).getAttribute("href"))!;
  const file = await page.request.get(previewUrl);
  expect(await file.body()).toEqual(pdf);
  expect((await request.get(previewUrl)).status()).toBe(404);

  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000");
  const id = database.prepare("SELECT id FROM ops_banks WHERE title=?").get(title)!.id;
  database.close();
  const publicPath = `/danh-gia/bai/${id}`;
  expect((await request.get(`${publicPath}/tai-ve`)).status()).toBe(404);

  await page.reload();
  await assessment.getByRole("button", { name: "Công bố", exact: true }).click();
  await page.getByRole("dialog", { name: "Công bố", exact: true }).getByRole("button", { name: "Công bố bài" }).click();
  await expect(assessment.getByText("Đang công bố", { exact: true })).toBeVisible();
  const viewport = page.viewportSize()!;
  await assessment.getByRole("button", {name:/Hiện QR bài đánh giá/}).click();
  const qr = page.getByRole("dialog", {name:"Mã QR bài đánh giá"});
  await expect(qr.getByRole("img")).toBeVisible();
  for (const width of [1280, 320]) {
    await page.setViewportSize({width, height:800});
    await expect.poll(() => qr.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    await qr.screenshot({path:testInfo.outputPath("qr-" + width + ".png")});
  }
  await qr.getByRole("button",{name:"Đóng",exact:true}).click();
  await page.setViewportSize(viewport);

  await page.goto("/danh-gia");
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tải đề bài PDF" })).toHaveAttribute("href", `${publicPath}/tai-ve`, { timeout: 15_000 });
  expect(await (await request.get(`${publicPath}/tai-ve`)).body()).toEqual(pdf);
  // The home card prefers online quizzes. Exercise the document fallback even
  // when an earlier test published a digital quiz in the shared test database.
  const db = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    const quizzes = db.prepare(`UPDATE ops_assessment_versions SET state='closed'
      WHERE track='digital' AND state='published' RETURNING id`).all();
    try {
      await page.goto("/");
      await expect(page.locator(".home-assessment").getByRole("link", { name: /^Kiểm tra năng lực/ }).first()).toHaveAttribute("href", publicPath);
    } finally {
      const restore = db.prepare("UPDATE ops_assessment_versions SET state='published' WHERE id=?");
      for (const quiz of quizzes) restore.run(quiz.id);
    }
  } finally {
    db.close();
  }
  await page.goto(`${admin}?m=tests`);
  const actions = assessment.locator(".assessment-actions");
  const buttons = await actions.locator("a:visible, button[aria-label]:visible").evaluateAll(nodes => nodes.map(node => {
    const { width, height, top } = node.getBoundingClientRect();
    return { width, height, top, text: node.textContent };
  }));
  await expect(actions.getByRole("button",{name:/Hiện QR bài đánh giá/})).toBeVisible();
  await expect(actions.getByRole("link", { name: "Thiết lập tự chấm" })).toBeVisible();
  expect(buttons).toHaveLength(7);
  expect(buttons[0].width).toBeGreaterThanOrEqual(40);
  expect(buttons[0].width).toBe(buttons[0].height);
  expect(buttons.every(button => button.text === "" && button.width === buttons[0].width &&
    button.height === buttons[0].height && button.top === buttons[0].top)).toBe(true);
  const remove = actions.getByRole("button", { name: "Xóa bài đánh giá" });
  const dialog = page.getByRole("dialog", { name: "Xóa bài đánh giá" });
  await remove.click();
  await expect(dialog).toContainText(title);
  await dialog.getByRole("button", { name: "Hủy" }).click();
  await remove.click();
  await dialog.getByRole("button", { name: "Xóa bài" }).click();
  await expect(assessment).toHaveCount(0);
  expect((await request.get(`${publicPath}/tai-ve`)).status()).toBe(404);
});

test("organizer records entry and exit in separate program QR panels", async ({ page }, testInfo) => {
  const admin = "/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  const id = randomUUID();
  const code = randomUUID().replaceAll("-", "");
  const email = `${id}@gmail.com`;
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000");
  try {
    database.prepare("INSERT INTO ops_sites VALUES(?,'Ngày hội điểm danh','Hội trường','2000-06-03',3,'published')").run(id);
    database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
      VALUES(?,1,'Ngày hội điểm danh','Hội trường','2000-06-03',3,1)`).run(id);
    database.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,delivery_mode)
      VALUES(?,'An','Lê','2000-01-01','+84901234567','',1,'preview')`).run(email);
    database.prepare(`INSERT INTO ops_program_registrations(site_id,email,participant_name,answers,submitted_at,registration_code)
      VALUES(?,?,'Lê An','[]',1,?)`).run(id, email, code);
    const cameraQr = await QRCode.toDataURL(programAttendancePayload(code), { width: 384, margin: 4 });
    await mockQrCamera(page);
    await page.goto(`${admin}/chuong-trinh/ngay-hoi/${id}`);
    const checkIn = page.getByRole("form", { name: "Check-in", exact: true });
    const checkOut = page.getByRole("form", { name: "Check-out", exact: true });
    await expect(page.getByRole("heading", { name: "Ghi nhận có mặt" })).toHaveCount(0);
    const outField = checkOut.getByRole("textbox", { name: "Mã tham gia hoặc mã QR đăng ký" });
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 850 });
      const entry = (await checkIn.boundingBox())!;
      const exit = (await checkOut.boundingBox())!;
      if (width === 375) {
        expect(exit.x).toBeCloseTo(entry.x, 1);
        expect(exit.y).toBeGreaterThanOrEqual(entry.y + entry.height);
      } else {
        expect(exit.y).toBeCloseTo(entry.y, 1);
        expect(exit.x).toBeGreaterThanOrEqual(entry.x + entry.width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.locator(".ops-program-scan-grid").screenshot({ path: testInfo.outputPath(`attendance-panels-${width}.png`) });
    }
    await outField.fill(programAttendancePayload(code));
    await checkOut.getByRole("button", { name: "Ghi nhận check-out" }).click();
    await expect(checkOut.getByRole("alert")).toContainText("Lê An chưa check-in.");

    await checkOut.getByRole("button", { name: "Quét bằng camera" }).click();
    await expect(checkOut.getByRole("button", { name: "Đóng camera" })).toBeVisible();
    await page.evaluate(value => sessionStorage.setItem("e2e-camera-qr", value), cameraQr);
    await checkIn.getByRole("button", { name: "Quét bằng camera" }).click();
    await expect(checkOut.locator("video")).toHaveCount(0);
    await expect(checkIn.getByRole("status")).toContainText("Lê An đã check-in.");

    await outField.fill(programAttendancePayload(code));
    await outField.press("Enter");
    await expect(checkOut.getByRole("status")).toContainText("Lê An đã check-out.");
    await expect(checkIn.getByRole("status")).toContainText("Lê An đã check-in.");
    expect(database.prepare("SELECT checked_in_at,checked_out_at FROM ops_program_attendance WHERE registration_code=?").get(code))
      .toMatchObject({ checked_in_at: expect.any(Number), checked_out_at: expect.any(Number) });

    await page.getByRole("link", { name: "Điểm danh", exact: true }).click();
    await expect(page).toHaveURL(`${admin}/chuong-trinh/ngay-hoi/${id}/diem-danh`, { timeout: 15_000 });
    const table = page.getByRole("table", { name: "Danh sách điểm danh" });
    const row = table.getByRole("row").filter({ hasText: email });
    await expect(row.locator("time")).toHaveCount(2);
    database.prepare("DELETE FROM ops_program_attendance WHERE registration_code=?").run(code);
    await page.getByRole("button", { name: "Làm mới" }).click();
    await expect(row.getByText("Chưa check-in")).toBeVisible({ timeout: 15_000 });
    await row.getByRole("button", { name: "Check-in cho Lê An" }).click();
    await expect(row.locator("time")).toHaveCount(1);
    const views = page.getByRole("navigation", { name: "Trạng thái điểm danh" });
    await views.getByRole("link", { name: "Đã check-out (0)" }).click();
    await expect(page.getByText("Chưa có ai check-out.")).toBeVisible();
    await views.getByRole("link", { name: "Đã check-in (1)" }).click();
    await expect(row.locator("time")).toHaveCount(1);
    await row.getByRole("button", { name: "Check-out cho Lê An" }).click();
    await expect(row.locator("time")).toHaveCount(2);
    await views.getByRole("link", { name: "Đã check-out (1)" }).click();
    await expect(views.getByRole("link", { name: "Đã check-out (1)" })).toHaveAttribute("aria-current", "page");
    await page.reload();
    await expect(row.locator("time")).toHaveCount(2);
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await table.locator("xpath=ancestor::section[1]").screenshot({
        path: testInfo.outputPath(`program-attendance-list-${width}.png`), animations: "disabled",
      });
    }
    await page.getByRole("searchbox", { name: "Tìm người tham gia" }).fill("khong-co-trong-danh-sach");
    await page.getByRole("button", { name: "Tìm", exact: true }).click();
    await expect(page.getByText("Không tìm thấy người tham gia phù hợp.")).toBeVisible();
    await page.getByRole("link", { name: "Xóa tìm kiếm" }).click();
    await expect(row.locator("time")).toHaveCount(2);
    await expect(page).toHaveURL(/trang-thai=check-out$/);
    await page.getByRole("searchbox", { name: "Tìm người tham gia" }).fill("le an");
    await page.getByRole("button", { name: "Tìm", exact: true }).click();
    await expect(page).toHaveURL(/tim=le\+an$/);
    await expect(row.locator("time")).toHaveCount(2);

    database.prepare("UPDATE ops_site_versions SET day='2099-06-03' WHERE site_id=?").run(id);
    await page.reload();
    await expect(page.getByText("Chưa tới thời gian bắt đầu chương trình.", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Xóa tìm kiếm" }).click();
    const remove = row.getByRole("button", { name: "Xóa điểm danh", exact: true });
    const confirmation = page.getByRole("dialog", { name: "Xóa điểm danh" });
    await remove.click();
    await expect(confirmation).toContainText(email);
    await confirmation.getByRole("button", { name: "Hủy" }).click();
    await expect(row.locator("time")).toHaveCount(2);
    await remove.click();
    await confirmation.getByRole("button", { name: "Xác nhận xóa" }).click();
    await expect(page.getByText("Chưa có ai check-out.")).toBeVisible();
    await expect(views.getByRole("link", { name: "Đã check-in (0)" })).toBeVisible();
    expect(database.prepare("SELECT 1 FROM ops_program_attendance WHERE registration_code=?").get(code)).toBeUndefined();
    expect(database.prepare("SELECT 1 FROM ops_program_registrations WHERE registration_code=?").get(code)).toBeDefined();
    expect(database.prepare("SELECT 1 FROM registrations WHERE email=?").get(email)).toBeDefined();

    database.prepare("UPDATE ops_site_versions SET day='2000-06-03' WHERE site_id=?").run(id);
    database.prepare("DELETE FROM ops_program_registrations WHERE site_id=?").run(id);
    database.prepare("INSERT INTO ops_schools VALUES(?,'Trường kiểm thử điểm danh')").run(id);
    database.prepare("INSERT INTO ops_groups VALUES(?,?,?,1,'approved')").run(id, id, id);
    const passCode = `TF-${code.slice(0, 18).toUpperCase()}`;
    database.prepare("INSERT INTO ops_roster VALUES(?,?,?,?,?,NULL)").run(id, id, id, email, passCode);
    await page.getByRole("link", { name: "Chi tiết chương trình" }).click();
    await confirmBack(page);
    const inField = checkIn.getByRole("textbox", { name: "Mã tham gia hoặc mã QR đăng ký" });
    await inField.fill(passCode);
    await inField.press("Enter");
    await expect(checkIn.getByRole("status")).toContainText("Lê An đã check-in.");
    const passQr = await QRCode.toDataURL(passCode, { width: 384, margin: 4 });
    await page.evaluate(value => sessionStorage.setItem("e2e-camera-qr", value), passQr);
    await checkOut.getByRole("button", { name: "Quét bằng camera" }).click();
    await expect(checkOut.getByRole("status")).toContainText("Lê An đã check-out.");
    expect(database.prepare("SELECT checked_in_at,checked_out_at FROM ops_program_guest_attendance WHERE email=?").get(email))
      .toMatchObject({ checked_in_at: expect.any(Number), checked_out_at: expect.any(Number) });
  } finally {
    database.prepare("DELETE FROM ops_program_attendance WHERE registration_code=?").run(code);
    database.prepare("DELETE FROM ops_program_registrations WHERE site_id=?").run(id);
    database.prepare("DELETE FROM ops_roster WHERE site_id=?").run(id);
    database.prepare("DELETE FROM ops_groups WHERE site_id=?").run(id);
    database.prepare("DELETE FROM ops_schools WHERE id=?").run(id);
    database.prepare("DELETE FROM registrations WHERE email=?").run(email);
    database.prepare("DELETE FROM ops_site_versions WHERE site_id=?").run(id);
    database.prepare("DELETE FROM ops_sites WHERE id=?").run(id);
    database.close();
  }
});

test("opens registration responses from the program header and paginates the list", async ({ page }, testInfo) => {
  const admin = "/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  const id = randomUUID();
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000");
  try {
    database.prepare("INSERT INTO ops_sites(id,label,venue,day,capacity) VALUES(?,'Ngày hội phân trang','Hội trường','2099-06-03',100)").run(id);
    database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity)
      VALUES(?,1,'Ngày hội phân trang','Hội trường','2099-06-03',100)`).run(id);
    database.prepare("INSERT INTO ops_site_editorial VALUES(?,1,?)").run(id, JSON.stringify({ registrationMode: "internal" }));
    const insertAccount = database.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,delivery_mode)
      VALUES(?,'An','Lê','2000-01-01','+84901234567','',1,'preview')`);
    const insertResponse = database.prepare(`INSERT INTO ops_program_registrations(site_id,email,participant_name,answers,submitted_at,registration_code)
      VALUES(?,?,?,?,?,?)`);
    function register(index: number) {
      const email = `${id}-${index}@gmail.com`;
      insertAccount.run(email);
      insertResponse.run(id, email, `Người tham gia ${index}`, JSON.stringify([{ label: "Ghi chú", answer: `Phản hồi ${index}` }]), index, randomUUID().replaceAll("-", ""));
    }
    const programPath = `${admin}/chuong-trinh/ngay-hoi/${id}`;
    await page.goto(programPath);
    const viewAll = page.locator(".admin-page-intro").getByRole("link", { name: "Danh sách đăng ký", exact: true });
    await expect(viewAll).toBeVisible();
    await expect(viewAll.locator("svg")).toBeVisible();
    const viewport = page.viewportSize()!;
    await page.setViewportSize({ width: 375, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    await page.locator(".admin-page-intro").screenshot({ path: testInfo.outputPath("program-responses-link-mobile.png") });
    await page.setViewportSize(viewport);
    const table = page.getByRole("table", { name: "Phản hồi đăng ký" });
    const people = table.locator("tbody tr");
    await viewAll.click();
    await expect(page).toHaveURL(`${programPath}/phan-hoi`, { timeout: 15_000 });
    await expect(page.getByText("0 người đã đăng ký", { exact: true })).toBeVisible();
    await expect(page.getByText("Chưa có phản hồi đăng ký.")).toBeVisible();
    await expect(table).toHaveCount(0);

    for (let index = 1; index <= 11; index++) register(index);
    await page.getByRole("link", { name: "Chi tiết chương trình" }).click();
    await confirmBack(page);
    await expect(page.getByRole("group", { name: "11 người đã đăng ký trên sức chứa 100" })).toHaveText("11 / 100");
    await expect(table).toHaveCount(0);
    await viewAll.click();
    await expect(page).toHaveURL(`${programPath}/phan-hoi`, { timeout: 15_000 });
    await expect(page.getByText("11 người đã đăng ký", { exact: true })).toBeVisible();
    await expect(people).toHaveCount(10);
    await expect(people.first()).toContainText("Người tham gia 11");
    await expect(table.getByRole("columnheader", { name: "Ghi chú" })).toBeVisible();
    await page.getByRole("link", { name: "Trang sau" }).click();
    await expect(page).toHaveURL(/\/phan-hoi\?trang=2$/, { timeout: 15_000 });
    await expect(people).toHaveCount(1);
    await expect(people.first()).toContainText("Phản hồi 1");
    await expect(page.getByRole("link", { name: "Xuất Excel" })).toHaveAttribute("href", `${programPath}/phan-hoi/xlsx`);

    const track = randomUUID();
    database.prepare("INSERT INTO ops_tracks(id,title,rules,quota) VALUES(?,'Cuộc thi thử','Thể lệ',10)").run(track);
    const trackPath = `${admin}/chuong-trinh/cuoc-thi/${track}`;
    await page.goto(trackPath);
    await viewAll.click();
    await expect(page).toHaveURL(`${trackPath}/phan-hoi`, { timeout: 15_000 });
    await expect(page.getByText("0 người đã đăng ký", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Chi tiết chương trình" }).click();
    await confirmBack(page);
    await page.getByRole("link", { name: "Điểm danh", exact: true }).click();
    await expect(page).toHaveURL(`${trackPath}/diem-danh`, { timeout: 15_000 });
    await expect(page.getByText("Chưa có người tham gia chương trình này.")).toBeVisible();
  } finally {
    database.close();
  }
});

test("schedules a festival and uses shared and activity QR codes through participant sign-in", async ({ page, browser, baseURL, request }, testInfo) => {
  test.setTimeout(120_000);
  const admin = "/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  const id = randomUUID();
  const email = `${id}@gmail.com`;
  const database = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  database.exec("PRAGMA busy_timeout=5000");
  const participant = await browser.newContext({ baseURL, viewport: { width: 375, height: 850 } });
  try {
    database.prepare("INSERT INTO ops_sites(id,label,venue,day,capacity) VALUES(?,'Ngày hội QR chung','Hội trường','2099-06-03',3)").run(id);
    database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity)
      VALUES(?,1,'Ngày hội QR chung','Hội trường','2099-06-03',3)`).run(id);
    database.prepare("INSERT INTO ops_site_editorial VALUES(?,1,?)").run(id, JSON.stringify({
      summary: "Mô tả", description: "Giới thiệu ngày hội", organizer: "TechFest", audience: "Học sinh",
      agenda: "08:00|Cụm A", participation: "Hướng dẫn tham gia",
    }));
    database.prepare("INSERT INTO ops_tracks(id,title,rules,quota) VALUES(?,'Hạng mục kiểm thử','Thể lệ',12)").run(id);
    try {
      await page.goto(`${admin}?m=contests`);
      const contests = page.getByRole("table", { name: "Danh sách hạng mục thi" });
      await expect(contests.getByRole("columnheader")).toHaveText(["STT", "Hạng mục thi", "Hạn nộp", "Suất chung kết", "Trạng thái", "Chi tiết"]);
      await expect(contests.getByRole("row").filter({ hasText: "Hạng mục kiểm thử" }).getByRole("cell").first()).toHaveText("1");
      await expect(contests.getByRole("link", { name: "Xem chi tiết hạng mục Hạng mục kiểm thử" })).toHaveAttribute("href", `${admin}/chuong-trinh/cuoc-thi/${id}`);
    } finally {
      database.prepare("DELETE FROM ops_tracks WHERE id=?").run(id);
    }
    await page.goto(`${admin}/chuong-trinh/tao/ngay-hoi`);
    await page.getByRole("link", { name: "Quay lại", exact: true }).click();
    await confirmBack(page);
    await expect(page).toHaveURL(`${admin}?m=events`);
    const events = page.getByRole("table", { name: "Danh sách ngày hội" });
    await expect(events.getByRole("columnheader")).toHaveText([
      "STT", "Ngày hội", "Ngày tổ chức", "Địa điểm", "Đăng ký / Sức chứa", "Trạng thái", "Chi tiết",
    ]);
    const eventRow = events.getByRole("row").filter({ hasText: "Ngày hội QR chung" });
    await expect(eventRow.getByRole("cell", { name: "03/06/2099" })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    const detail = eventRow.getByRole("link", { name: "Xem chi tiết ngày hội Ngày hội QR chung" });
    await expect(detail).toHaveText("");
    await detail.click();
    await expect(page).toHaveURL(`${admin}/chuong-trinh/ngay-hoi/${id}`);
    await page.setViewportSize({ width: 1280, height: 850 });
    const programCard = page.locator(".ops-program-card").first();
    await expect(programCard.getByRole("heading", { name: "Mô tả" })).toHaveCSS("font-weight", "800");
    await expect(programCard.getByRole("group", { name: "0 người đã đăng ký trên sức chứa 3" })).toHaveText("0 / 3");
    await expect(page.getByRole("link", { name: "Danh sách ngày hội" })).toHaveCSS("text-decoration-line", "none");
    await page.getByText("Hẹn giờ công bố", { exact: true }).click();
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    await confirmBack(page);
    await expect(page.getByRole("button", { name: "Lưu lịch công bố" })).toBeHidden();
    await page.getByText("Hẹn giờ công bố", { exact: true }).click();
    await page.getByRole("button", { name: /Ngày giờ công bố/ }).click();
    const picker = page.getByRole("dialog", { name: "Ngày giờ công bố (giờ Việt Nam)" });
    await picker.getByLabel("Năm").selectOption("2099");
    await picker.getByLabel("Tháng").selectOption("6");
    await picker.getByRole("button", { name: "03/06/2099" }).click();
    await picker.getByRole("textbox", { name: /Giờ/ }).fill("08:30");
    await picker.getByRole("button", { name: "Xác nhận" }).click();
    await page.getByRole("button", { name: "Lưu lịch công bố" }).click();
    await confirmSave(page);
    await expect(page.getByRole("button", { name: "Hủy lịch công bố" })).toBeVisible();
    const attendeePage = await participant.newPage();
    await mockQrCamera(attendeePage);
    expect((await attendeePage.request.get(`/ngay-hoi/${id}`)).status()).toBe(404);
    const qrButton = programCard.getByRole("button", { name: /Hiện QR chương trình/ });
    await expect(qrButton).toHaveCount(0);

    const token = id.replaceAll("-", "").padEnd(48, "a");
    const unusedToken = id.replaceAll("-", "").padEnd(48, "b");
    database.prepare(`INSERT INTO ops_program_qr(id,site_id,check_in_token,check_out_token)
      VALUES(?,?,?,?)`).run(id, id, token, unusedToken);
    database.prepare("UPDATE ops_site_versions SET published_at=? WHERE site_id=?").run(Date.now() - 1, id);
    await attendeePage.goto(`/diem-danh-chuong-trinh/check-in/${token}`);
    await expect(attendeePage).toHaveURL(/\/dang-nhap\?chuyen-den=diem-danh/);
    await mockSignIn(attendeePage, { email, objectId: randomUUID() });
    await attendeePage.getByRole("button", { name: googleButton }).click();
    await completeAccount(attendeePage);
    await expect(attendeePage.getByRole("heading", { name: "Check-in thất bại" })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: "QR tự điểm danh của chương trình" })).toHaveCount(0);
    await expect(qrButton).toHaveText("");
    await qrButton.click();
    const dialog = page.getByRole("dialog", { name: "Mã QR chương trình" });
    async function scan() {
      const image = await dialog.getByRole("img").getAttribute("src");
      const { data, info } = await sharp(Buffer.from(image!.split(",")[1], "base64")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return decodeQr(new Uint8ClampedArray(data), info.width, info.height)!.data;
    }
    const inUrl = await scan();
    await dialog.getByRole("button", { name: "Check-out", exact: true }).click();
    await expect(dialog.getByRole("img")).toHaveAccessibleName(/check-out/);
    const outUrl = await scan();
    expect(inUrl).toContain("/diem-danh-chuong-trinh/check-in/");
    expect(outUrl).toContain("/diem-danh-chuong-trinh/check-out/");
    await dialog.getByLabel("Mã QR hoạt động").selectOption("0");
    await expect(dialog.getByRole("img")).toHaveAccessibleName(/Cụm A/);
    const activityUrl = await scan();
    expect(activityUrl).toContain("/diem-danh-chuong-trinh/activity/");
    const earlyMessage = "Chưa tới thời gian bắt đầu chương trình.";
    const anonymousScan = await request.get(outUrl, { maxRedirects: 0 });
    expect(anonymousScan.status()).toBe(200);
    expect(await anonymousScan.text()).toContain(earlyMessage);
    await page.setViewportSize({ width: 375, height: 850 });
    await dialog.screenshot({ path: testInfo.outputPath("shared-program-qr.png") });

    const details = `/ngay-hoi/${id}`;
    const scanButton = attendeePage.getByRole("button", { name: /Quét QR/i });
    expect((await attendeePage.goto(details))?.status()).toBe(200);
    await expect(scanButton).toHaveCount(0);
    await attendeePage.goto(inUrl);
    await expect(attendeePage.getByRole("dialog").getByRole("alert")).toHaveText(earlyMessage);
    await attendeePage.goto(outUrl);
    await expect(attendeePage.getByRole("dialog").getByRole("alert")).toHaveText(earlyMessage);
    expect(database.prepare("SELECT checked_in_at FROM ops_program_guest_attendance WHERE email=?").get(email)).toBeUndefined();

    database.prepare("UPDATE ops_site_versions SET day='2000-06-03' WHERE site_id=?").run(id);
    await attendeePage.goto(inUrl);
    await expect(attendeePage.getByRole("heading", { name: "Check-in thành công" })).toBeVisible();
    await attendeePage.goto("/tai-khoan");
    const cameraQr = await QRCode.toDataURL(activityUrl, { width: 384, margin: 4 });
    await attendeePage.evaluate(value => sessionStorage.setItem("e2e-camera-qr", value), cameraQr);
    await attendeePage.getByRole("button", { name: "Quét QR", exact: true }).click();
    const personal = attendeePage.getByRole("dialog", { name: "Quét QR" });
    await expect(personal.getByRole("img", { name: "Mã QR cá nhân" })).toBeVisible();
    await personal.screenshot({ path: testInfo.outputPath("personal-qr.png") });
    await personal.getByRole("button", { name: "Quét QR" }).click();
    await expect(personal.getByRole("status")).toContainText("hoàn thành chương trình");
    await personal.getByRole("button", { name: "Đóng" }).click();
    await attendeePage.getByText("Hoàn thành chương trình · 1/1").click();
    await expect(attendeePage.locator(".profile-activities")).toContainText("Cụm A");
    await attendeePage.locator(".profile-pass").first().screenshot({ path: testInfo.outputPath("activity-progress.png") });
    await attendeePage.goto(outUrl);
    await expect(attendeePage.getByRole("heading", { name: "Check-out thành công" })).toBeVisible();
    await attendeePage.getByRole("dialog").screenshot({ path: testInfo.outputPath("shared-attendance-success.png") });
    expect(database.prepare("SELECT checked_in_at,checked_out_at FROM ops_program_guest_attendance WHERE email=?").get(email))
      .toMatchObject({ checked_in_at: expect.any(Number), checked_out_at: expect.any(Number) });
    await page.goto(`/quyen-quan-tri-admin/chuong-trinh/ngay-hoi/${id}/diem-danh`);
    const guestRow = page.getByRole("row").filter({ hasText: email });
    await expect(guestRow.locator("time")).toHaveCount(2);
    await guestRow.getByRole("button", { name: "Xóa điểm danh", exact: true }).click();
    await page.getByRole("dialog", { name: "Xóa điểm danh" }).getByRole("button", { name: "Xác nhận xóa" }).click();
    await expect(guestRow).toHaveCount(0);
    expect(database.prepare("SELECT 1 FROM ops_program_guest_attendance WHERE email=?").get(email)).toBeUndefined();
    expect(database.prepare("SELECT 1 FROM registrations WHERE email=?").get(email)).toBeDefined();
  } finally {
    await participant.close();
    database.close();
  }
});

test("Missing assessment rosters work after removing the digital activity", async ({page}) => {
  const root = "/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading", {name:"Tổng quan"})).toBeVisible();
  const db = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const removed = JSON.stringify({removed:true});
  try {
    db.prepare("INSERT INTO ops_experiences(id,config) VALUES('digital',?)").run(removed);
    await page.goto(root + "?m=tests&missing=digital#experiences");
    const panel = page.locator("#experiences");
    await expect(panel.locator("h3")).toContainText("Năng lực số");
    await panel.getByRole("link",{name:"Thiếu bài nghề nghiệp"}).click();
    await expect(panel.locator("h3")).toContainText("Nghề nghiệp");
    await panel.getByRole("link",{name:"Thiếu bài năng lực số"}).click();
    await expect(panel.locator("h3")).toContainText("Năng lực số");
  } finally {
    db.prepare("DELETE FROM ops_experiences WHERE id='digital' AND config=?").run(removed);
    db.close();
  }
});

test("Experience listing controls and settings", async ({page}) => {
  const db = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  expect(db.prepare("SELECT 1 FROM ops_experiences WHERE id='prompt'").get()).toBeUndefined();
  try {
    const root = "/quyen-quan-tri-admin";
    await page.goto(root);
    await loginOwner(page);
    await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
    const url = root+"?m=experiences#experiences";
    await page.goto(url);
    const row = page.locator("#experiences tr").filter({hasText:"Prompt Lab"});
    const button = (name:string) => row.getByRole("button",{name,exact:true});
    const dialog = page.getByRole("dialog");
    await button("Cấu hình").click();
    await dialog.getByLabel("Tên hoạt động").fill("Bỏ qua");
    await dialog.getByRole("button",{name:"Hủy"}).click();
    await button("Cấu hình").click();
    await expect(dialog.getByLabel("Tên hoạt động")).toHaveValue("Prompt Lab");
    await dialog.getByLabel("Tên hoạt động").fill("Prompt Lab thử nghiệm");
    await dialog.getByRole("button",{name:"Lưu",exact:true}).click();
    await expect(dialog).toHaveCount(0);
    await expect(row).toContainText("Prompt Lab thử nghiệm");
    for (const name of ["Công khai","Gỡ công khai"]) {
      await button(name).click();
      await dialog.getByRole("button",{name,exact:true}).click();
      await expect(button(name === "Công khai" ? "Gỡ công khai" : "Công khai")).toBeVisible();
      await page.goto("/danh-gia");
      await expect(page.locator("#bai-thuc-hanh h3").filter({hasText:"Prompt Lab thử nghiệm"})).toHaveCount(name === "Công khai" ? 1 : 0);
      await page.goto(url);
    }
    await button("Xóa Prompt Lab thử nghiệm").click();
    await dialog.getByRole("button",{name:"Xóa",exact:true}).click();
    await expect(row).toHaveCount(0);
  } finally {
    db.prepare("DELETE FROM ops_experiences WHERE id='prompt'").run();
    db.close();
  }
});

test("AI Quest creates one draft only after confirmation", async ({ page }) => {
  const root = "/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
  await page.goto(root+"?m=experiences#experiences");
  const db = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const drafts = () => db.prepare("SELECT id FROM ops_assessment_versions WHERE title=? AND state='draft'").all("AI Quest · Năng lực số");
  const before = drafts();
  try {
    const create = page.getByRole("button",{name:/Tạo đề AI Quest/});
    await create.click();
    const dialog = page.getByRole("dialog",{name:"Tạo đề AI Quest?"});
    await dialog.getByRole("button",{name:"Hủy"}).click();
    expect(drafts()).toHaveLength(before.length);
    await create.click();
    await dialog.getByRole("button",{name:"Tạo bản nháp"}).click();
    const view = page.locator(".xp-quiz").getByRole("link",{name:"Xem bản nháp"});
    await expect(view).toBeVisible();
    await expect(create).toHaveCount(0);
    const after = drafts();
    expect(after).toHaveLength(before.length+1);
    const id = after.find(row=>!before.some(old=>old.id===row.id))!.id;
    await expect(view).toHaveAttribute("href",root+"/danh-gia-truc-tuyen/"+id);
    await view.click();
    await expect(page).toHaveURL(root+"/danh-gia-truc-tuyen/"+id);
    // Simulate an approved version in the isolated Playwright database.
    db.prepare("UPDATE ops_assessment_versions SET state='published', published_at=? WHERE id=?").run(Date.now(),id);
    try {
      await page.goto(root+"?m=experiences#experiences");
      const row = page.locator("#experiences tr").filter({hasText:"Bài test năng lực số"});
      const config = row.getByRole("button",{name:"Cấu hình"});
      await config.click();
      const dialog = page.getByRole("dialog");
      await dialog.locator("select[name=quiz]").selectOption(String(id));
      await dialog.getByRole("button",{name:"Lưu",exact:true}).click();
      await expect(dialog).toHaveCount(0);
      await config.click();
      await dialog.getByRole("button",{name:"Tạo bản nháp để sửa câu hỏi"}).click();
      await expect(page.getByRole("heading",{name:"Sửa bản nháp"})).toBeVisible();
      expect(new URL(page.url()).searchParams.get("sua")).not.toBe(id);
    } finally {
      db.prepare("DELETE FROM ops_experiences WHERE id='digital' AND version_id=?").run(id);
      db.prepare("UPDATE ops_assessment_versions SET state='draft',published_at=NULL WHERE id=?").run(id);
    }
  } finally { db.close(); }
});

test("experience photo upload, draft, review and release",async({page,browser,baseURL},info)=>{
  test.setTimeout(200000);
  const email=randomUUID()+"@gmail.com";
  await page.setViewportSize({width:375,height:830});
  await page.goto("/trai-nghiem/qr/prompt");
  await expect(page).toHaveURL(/dang-nhap.*nop-bai.*prompt/);
  await mockSignIn(page,{email,objectId:randomUUID()});
  await page.getByRole("button",{name:googleButton}).click();
  await completeAccount(page);
  await expect(page).toHaveURL(/trai-nghiem\/qr\/prompt/);
  await expect(page.getByText("Bạn cần đăng ký hoạt động này trước khi nộp bài.")).toBeVisible();
  await page.goto("/ngay-hoi");
  await expect(page.locator("#chuong-trinh-noi-bat")).toHaveCount(0);
  await page.locator(".home-zone-a").getByRole("link",{name:"Khám phá"}).click();
  await expect(page).toHaveURL(/trai-nghiem#cum-A$/);
  const task=page.locator(".xp-task").filter({hasText:"Prompt Lab"});
  await task.getByText("Đăng ký tham gia").click();
  await task.getByText("Xác nhận đăng ký").click();
  await task.getByText("Xem nhiệm vụ").click();
  const work=page.locator("#task-prompt");
  await expect(work.getByRole("button",{name:/^Xem kết quả/})).toHaveCount(0);
  await work.getByRole("link",{name:/^Nộp bài · Cụm A · Prompt Lab/}).click();
  await expect(page).toHaveURL(/\/trai-nghiem\/nop-bai\//);
  const submissionURL = page.url();
  for (const id of ["verify","delivery","poster"]) {
    await page.goto("/trai-nghiem/qr/"+id);
    await expect(page.getByRole("link",{name:"Xem hoạt động",exact:true})).toHaveAttribute("href","/trai-nghiem#experience-"+id);
    await expect(page.locator("textarea[name=note]")).toHaveCount(0);
  }
  await page.goto("/trai-nghiem/qr/prompt");
  await expect(page).toHaveURL(submissionURL);
  await expect(work.getByLabel("Ghi chú bài làm")).toBeVisible();
  for (const width of [1366,375]) {
    await page.setViewportSize({width,height:830});
    expect(await work.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await work.screenshot({path:info.outputPath("submission-"+width+".png")});
  }
  await expect(work.locator('input[type="url"]')).toHaveCount(0);
  await work.getByRole("button",{name:"Nộp bài",exact:true}).click();
  await expect(work.getByText("Chọn ít nhất một ảnh minh chứng trước khi nộp.")).toBeVisible();
  const buffer=await sharp({create:{width:120,height:130,channels:3,background:"blue"}}).png().toBuffer();
  const file={name:"proof.png",mimeType:"image/png",buffer};
  await page.context().setOffline(true);
  await work.locator("input[capture]").setInputFiles(file);
  await expect(work.getByRole("button",{name:"Thử lại"})).toBeVisible();
  await page.context().setOffline(false);
  await work.getByRole("button",{name:"Thử lại"}).click();
  await expect(work.getByText("Đã tải",{exact:false})).toHaveCount(1);
  await work.locator("input[multiple]").setInputFiles([file,file]);
  await expect(work.locator(".xp-gallery img")).toHaveCount(3);
  await work.getByRole("button",{name:"Xóa",exact:true}).first().click();
  await work.locator(".xp-bar input[type=file]:not([capture]):not([multiple])").first().setInputFiles(file);
  await expect(work.locator(".xp-gallery img")).toHaveCount(2);
  await work.locator('textarea[name="note"]').evaluate(node => {
    const field = document.createElement("input");
    field.name = "link";
    field.value = "https://example.org/proof";
    node.closest("form")!.append(field);
  });
  await work.locator('button[value="draft"]').click();
  await expect(work.getByText("Chỉ nhận ảnh tải lên từ thiết bị.")).toBeVisible();
  await work.locator('input[name="link"]').evaluate(node => node.remove());
  await work.getByLabel("Ghi chú bài làm").fill("Sản phẩm AI");
  await work.getByText("Lưu bản nháp").click();
  await expect(work).toContainText("Bản nháp");
  await page.reload();
  await expect(work.getByLabel("Ghi chú bài làm")).toHaveValue("Sản phẩm AI");
  const src=await work.locator("img").first().getAttribute("src");
  expect((await page.request.get(src!)).status()).toBe(200);
  const staff=await browser.newContext({baseURL});
  try{
    expect((await staff.request.get(src!)).status()).toBe(404);
    await work.screenshot({path:info.outputPath("xp-mobile.png")});
    await work.getByRole("button",{name:"Nộp bài",exact:true}).click();
    const confirmation = work.getByRole("dialog",{name:"Nộp bài?"});
    await confirmation.getByRole("button",{name:"Hủy"}).click();
    await expect(work.getByLabel("Ghi chú bài làm")).toHaveValue("Sản phẩm AI");
    await work.getByRole("button",{name:"Nộp bài",exact:true}).click();
    await confirmation.getByRole("button",{name:"Xác nhận nộp"}).click();
    await expect(work).toContainText("Đã nộp bài");
    await expect(work.getByRole("button",{name:/^Nộp bài/})).toHaveCount(0);
    await expect(work.getByText("Ảnh minh chứng (2)")).toBeVisible();
    await work.screenshot({path:info.outputPath("submitted-mobile.png")});
    const admin=await staff.newPage();
    const path="/quyen-quan-tri-admin";
    await admin.goto(path);
    await loginOwner(admin);
    await expect(admin.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
    await admin.goto(path+"?m=experiences");
    await admin.getByRole("button",{name:"QR nộp bài · Prompt Lab"}).click();
    const qr=admin.getByRole("dialog",{name:"Cụm A · Prompt Lab"});
    await expect(qr.getByRole("link",{name:"Tải mã QR"})).toHaveAttribute("href",/^data:image\/png/);
    await expect(qr.getByRole("link",{name:"Mở liên kết nộp bài"})).toHaveAttribute("href","/trai-nghiem/qr/prompt");
    for (const width of [375,1366]) {
      await admin.setViewportSize({width,height:830});
      expect(await qr.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    }
    await qr.getByLabel("Đóng chi tiết").click();
    await admin.locator("#experiences").getByRole("row").filter({hasText:"Prompt Lab"}).getByRole("button",{name:"Cấu hình"}).click();
    const settings=admin.getByRole("dialog",{name:"Prompt Lab"});
    await expect(settings.getByLabel("Hướng dẫn nhiệm vụ")).toBeVisible();
    await expect(settings.locator("select[name=site] option").first()).toHaveText("Mọi tài khoản");
    const rule = settings.locator("select[name=rule]");
    await rule.scrollIntoViewIfNeeded();
    const ruleBox = await rule.boundingBox();
    const mentorBox = await settings.locator(".work-add").boundingBox();
    expect(Math.abs(ruleBox!.y-mentorBox!.y)).toBeLessThan(3);
    expect(Math.abs(ruleBox!.height-mentorBox!.height)).toBeLessThan(3);
    await settings.getByRole("switch",{name:"Mở đăng ký"}).scrollIntoViewIfNeeded();
    await settings.screenshot({path:info.outputPath("activity-options.png")});
    await settings.getByLabel("Đóng chi tiết").click();
    await admin.getByRole("link",{name:"Danh sách bài nộp · Prompt Lab"}).click();
    await expect(admin.getByRole("heading",{name:"Prompt Lab · Danh sách bài nộp"})).toBeVisible();
    const filters=admin.locator(".xp-filters");
    await filters.screenshot({path:info.outputPath("activity-filters.png")});
    const top = await filters.locator("button,.xp-clear").evaluateAll(items=>items.map(item=>item.getBoundingClientRect().top));
    expect(top).toHaveLength(2);
    expect(Math.abs(top[0]-top[1])).toBeLessThan(3);
    const exportLink=await admin.getByText("Xuất Excel theo bộ lọc").getAttribute("href");
    const sheet=await staff.request.get(exportLink!);
    expect(sheet.status()).toBe(200);
    expect((await sheet.body()).subarray(0,2).toString()).toBe("PK");
    await admin.locator("#experiences").getByRole("button",{name:/^Chấm điểm · /}).first().click();
    const dialog=admin.getByRole("dialog",{name:"Xem và chấm bài"});
    await expect(dialog).toContainText("Sản phẩm AI");
    await dialog.locator("img").first().evaluate(img=>(img as HTMLImageElement).decode());
    await dialog.getByRole("button",{name:"Xem ảnh 1"}).click();
    await dialog.getByAltText("Ảnh bài làm").evaluate(img=>(img as HTMLImageElement).decode());
    await dialog.getByLabel("Phóng to").click();
    await dialog.getByText("Xoay").click();
    await dialog.getByText("Đóng ảnh").click();
    await admin.setViewportSize({width:820,height:1000});
    await dialog.screenshot({path:info.outputPath("xp-tablet.png")});
    await admin.setViewportSize({width:1366,height:900});
    await dialog.screenshot({path:info.outputPath("xp-desktop.png")});
    await dialog.locator("[name=feedback]").fill("Bổ sung ví dụ");
    await dialog.getByRole("button",{name:"Yêu cầu bổ sung"}).click();
    await expect(dialog.locator("strong").filter({hasText:/^Yêu cầu bổ sung$/})).toBeVisible();
    await page.goto("/tai-khoan");
    await work.getByRole("link",{name:/^Nộp bài · Cụm A · Prompt Lab/}).click();
    await expect(work).toContainText("Bổ sung ví dụ");
    await work.getByLabel("Ghi chú bài làm").fill("Sản phẩm AI có ví dụ");
    await work.getByRole("button",{name:"Nộp bài",exact:true}).click();
    await work.getByRole("dialog",{name:"Nộp bài?"}).getByRole("button",{name:"Xác nhận nộp"}).click();
    await expect(work).toContainText("Đã nộp bài");
    await expect(work.getByRole("button",{name:/^Nộp bài/})).toHaveCount(0);
    const reviewer = await browser.newContext({baseURL});
    try {
      const mentor = await reviewer.newPage();
      const username = randomUUID().slice(0,8);
      const password = randomUUID();
      const db = new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
      const accountId = randomUUID(), unit = randomUUID();
      db.prepare("INSERT INTO ops_schools VALUES(?,?)").run(unit,unit);
      db.prepare("INSERT INTO ops_school_members VALUES(?,?)").run(email,unit);
      db.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,?,1)").run(accountId,username,"Mentor An",await hashPassword(password),"mentor",unit);
      db.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES(?,?)").run(accountId,"A".repeat(32));
      db.close();
      await mentor.goto(path);
      const counter=Buffer.alloc(8);
      counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
      const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
      const pin=(mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000;
      await mentor.fill("[name=username]", username);
      await mentor.fill("[name=password]", password);
      await mentor.fill("[name=code]",String(pin).padStart(6,"0"));
      await mentor.getByRole("button",{name:"Đăng nhập",exact:true}).click();
      await mentor.locator("nav a[href$='?m=experiences']").first().click();
      await expect(mentor.locator("#experiences")).toBeVisible();
      await expect(mentor.locator("#experiences .xp-title")).toHaveCount(0);
      expect((await reviewer.request.get(exportLink!)).status()).toBe(403);
      await admin.reload();
      await admin.getByRole("button",{name:"Phân công Mentor"}).click();
      const picker = admin.getByRole("dialog",{name:"Prompt Lab"});
      await picker.getByText("Chọn người").click();
      await picker.getByText("Mentor An",{exact:true}).click();
      await picker.getByRole("button",{name:"Lưu",exact:true}).click();
      await expect(picker).not.toBeVisible();
      await mentor.reload();
      await expect(mentor.locator("#experiences .xp-title")).toHaveCount(1);
      await mentor.getByRole("link",{name:"Danh sách bài nộp · Prompt Lab"}).click();
      await mentor.setViewportSize({width:375,height:830});
      await expect(mentor.locator(".xp-participants")).toBeVisible();
      expect(await mentor.locator(".xp-participants .table-scroll").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await mentor.locator("#experiences").getByRole("button",{name:/^Chấm điểm · /}).first().click();
      const marking = mentor.getByRole("dialog",{name:"Xem và chấm bài"});
      await expect(marking).toContainText("Sản phẩm AI có ví dụ");
      await expect(marking).toContainText("Lần nộp 1");
      await marking.locator("[name=score0]").fill("40");
      await marking.locator("[name=score1]").fill("23");
      await marking.locator("[name=score2]").fill("18");
      await marking.locator("[name=feedback]").fill("Lập luận rõ");
      await marking.getByText("Hoàn tất chấm điểm").click();
      await expect(marking.getByText("Đã chấm điểm",{exact:true})).toBeVisible();
      await expect(marking.getByText("Công bố kết quả")).toHaveCount(0);
    } finally { await reviewer.close(); }
    await page.reload();
    await expect(work).not.toContainText("Lập luận rõ");
    await admin.reload();
    await admin.locator("#experiences").getByRole("button",{name:/^Chấm điểm · /}).first().click();
    await dialog.getByRole("button",{name:"Công bố kết quả",exact:true}).click();
    await dialog.getByRole("button",{name:"Hủy",exact:true}).click();
    await dialog.getByRole("button",{name:"Công bố kết quả",exact:true}).click();
    await dialog.getByRole("button",{name:"Công bố",exact:true}).click();
    await expect(dialog).toContainText("Đã công bố kết quả");
    await dialog.getByRole("button",{name:"Đóng",exact:true}).click();
    await expect(admin.locator("#experiences").getByRole("button",{name:/^Xem bài · /}).first()).toBeVisible();
    await page.goto("/tai-khoan");
    await work.getByRole("button",{name:/^Xem kết quả/}).click();
    await expect(work.locator(".xp-work-body > *")).toHaveCount(1);
    await expect(work.locator(".xp-work-body .xp-work-part, .xp-work-body form")).toHaveCount(0);
    await expect(work.locator(".xp-result")).toBeVisible();
    await expect(work.locator(".xp-result")).toContainText("81/100");
    await expect(work.locator(".xp-result")).toContainText("Lập luận rõ");
  }finally{await staff.close();}
});

test("staff signs in with TOTP and sees only personal Mentor tools", async ({page},info)=>{
  const path="/quyen-quan-tri-admin";
  await page.goto(path);
  const database=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const username="ops-"+randomUUID();
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:800});
    await page.locator(".admin-login-card").screenshot({path:info.outputPath("login-"+width+".png")});
    expect(await page.locator("html").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  const password=randomUUID();
  const input=page.getByLabel("Mật khẩu",{exact:true});
  await input.fill(password);
  await page.getByRole("button",{name:"Hiện mật khẩu"}).click();
  await expect(input).toHaveAttribute("type","text");
  await page.getByRole("button",{name:"Ẩn mật khẩu"}).click();
  await expect(input).toHaveAttribute("type","password");
  await page.fill("[name=username]",username);
  await page.fill("[name=code]","000000");
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
  await expect(page.locator(".admin-totp [role=alert]")).toBeVisible({timeout:30000});
  try {
    database.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,?,1)").run(username,username,"Nhân sự",await hashPassword(password),"mentor",null);
    database.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES(?,?)").run(username,"A".repeat(32));
  } finally { database.close(); }
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
  const pin=(mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000;
  await page.fill("[name=username]",username);
  await input.fill(password);
  await page.fill("[name=code]",String(pin).padStart(6,"0"));
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
  await expect(page.locator("nav a[href$='?m=my-mentor']")).toBeVisible({timeout:30000});
  await expect(page.locator("a[href$='?m=mentor'], a[href$='?m=participants']")).toHaveCount(0);
  await expect(page.locator("nav a[href$='?m=news-categories'], nav a[href$='?m=news-review']")).toHaveCount(0);
  for (const key of ["news-review","news-categories"]) {
    await page.goto(path+"?m="+key);
    await expect(page.getByRole("alert").filter({hasText:"Bạn không có quyền"})).toBeVisible();
  }
  await page.goto(path+"?m=reports");
  await expect(page.getByText(/Bạn không có quyền truy cập mục này/)).toBeVisible();
  expect((await page.request.get(path+"/bao-cao/csv")).status()).toBe(403);
  await page.goto(path+"?m=content&bai=tao");
  await expect(page.getByRole("radio",{name:"Xuất bản",exact:true})).toHaveCount(0);
  await expect(page.getByText(/Bạn không có quyền truy cập mục này/)).toBeVisible();
  await page.goto(path+"?m=my-mentor");
  await expect(page.locator(".mentor-form [name=name]")).toHaveValue("Nhân sự");
  await page.fill("[name=specialty]","Robot");
  await page.fill("[name=bio]","Hỗ trợ dự án");
  await page.setInputFiles("[name=photo]",{
    name:"profile.png",mimeType:"image/png",
    buffer:await sharp({create:{width:32,height:32,channels:3,background:"blue"}}).png().toBuffer()
  });
  await page.locator(".mentor-form button[value=create]").click();
  await confirmSave(page);
  await expect(page.locator(".mentor-notice")).toContainText("Đã lưu");
  await page.goto(path+"?m=mentor");
  await expect(page.locator(".mentor-admin")).toHaveCount(0);
  await page.goto(path+"/mentor/lich-hen");
  await expect(page).not.toHaveURL(path+"/mentor/lich-hen");
  expect((await page.request.get(path+"/mentor/xlsx")).status()).toBe(403);
});

test("booking guide and activity controls adapt to the viewport", async ({page},info)=>{
  const path="/quyen-quan-tri-admin";
  await page.goto("/dat-lich");
  const guide=page.locator(".booking-how");
  await expect(guide.locator("li")).toHaveCount(3);
  for(const width of [1500,375]){
    await page.setViewportSize({width,height:900});
    await guide.screenshot({path:info.outputPath("guide-"+width+".png")});
    expect(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  await page.setViewportSize({width:1500,height:900});
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible({timeout:30000});
  await page.goto(path+"?m=experiences#experiences");
  const panel=page.locator("#experiences");
  await expect(panel.locator(".xp-title")).toHaveCount(10);
  for(const width of [1500,1300,960,375]){
    await page.setViewportSize({width,height:900});
    await panel.scrollIntoViewIfNeeded();
    await panel.screenshot({path:info.outputPath("activities-"+width+".png")});
    expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  await panel.getByRole("link",{name:"Trang sau"}).click();
  await expect(panel.locator(".xp-pages")).toContainText("Trang 2");
  await panel.getByRole("searchbox").fill("Prompt Lab");
  await panel.getByRole("button",{name:"Lọc",exact:true}).click();
  await expect(panel.locator(".xp-title")).toHaveCount(1);
  await panel.getByRole("button",{name:"Cấu hình"}).click();
  await expect(page.getByRole("dialog",{name:"Prompt Lab"})).toBeVisible();
  await page.keyboard.press("Escape");
  await panel.getByRole("link",{name:"Xóa lọc"}).click();
  await expect(panel.locator(".xp-title")).toHaveCount(10);
  await panel.getByRole("link",{name:"Thiếu bài năng lực số"}).click();
  await expect(panel.locator("h3")).toContainText("Năng lực số");
});

test("staff dialog creates and edits an account with a local TOTP QR",async({page},info)=>{
  const path="/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible({timeout:30000});
  await page.goto(path+"?m=staff");
  const add=page.getByRole("button",{name:"Thêm tài khoản",exact:true});
  await add.click();
  const dialog=page.getByRole("dialog",{name:"Thêm tài khoản quản trị",exact:true});
  await expect(dialog.locator('[name="phone"]')).toHaveAttribute("required","");
  await expect(dialog.locator('[name="otp"]')).toHaveAttribute("required","");
  await expect(dialog.getByRole("button",{name:"Gửi mã",exact:true})).toBeDisabled();
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:810});
    await dialog.screenshot({path:info.outputPath("staff-"+width+".png")});
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  const username="writer-"+randomUUID().slice(0,8);
  await dialog.locator("[name=label]").fill("Biên tập thử");
  await dialog.locator("[name=username]").fill(username);
  const phone = dialog.locator("[name=phone]");
  await expect(dialog.getByText("+84",{exact:true})).toBeVisible();
  for (const value of ["0901234567","+84 901 234 567","901234567"]) {
    await phone.fill(value);
    await expect(phone).toHaveValue("901234567");
  }
  await dialog.getByRole("button",{name:"Gửi mã",exact:true}).click();
  await expect(dialog.getByText(/Đã gửi mã qua SMS/)).toBeVisible();
  await dialog.locator("[name=otp]").fill("000000");
  await dialog.locator("[name=role]").selectOption("editor");
  await expect(dialog.locator("[name=scope]")).not.toBeVisible();
  await dialog.locator("[name=password]").fill(randomUUID());
  await dialog.getByRole("button",{name:"Tạo khóa TOTP"}).click();
  await dialog.getByRole("button",{name:"Xem mã QR"}).click();
  await expect(dialog.locator("canvas")).toBeVisible();
  await dialog.getByRole("button",{name:"Tạo tài khoản",exact:true}).click();
  await page.getByRole("button",{name:"Xác nhận tạo"}).click();
  await expect(dialog.getByText(/Mã SMS không đúng/).first()).toBeVisible({timeout:10000});
  await dialog.locator("[name=otp]").fill("123456");
  await dialog.getByRole("button",{name:"Tạo tài khoản",exact:true}).click();
  await page.getByRole("button",{name:"Xác nhận tạo"}).click();
  await expect(dialog).not.toBeVisible({timeout:15000});
  await expect(page.locator(".staff-success")).toContainText("Đã tạo");
  await expect(page.getByRole("columnheader",{name:/Tên đăng nhập|Cập nhật gần nhất/})).toHaveCount(0);
  await page.getByRole("row").filter({hasText:"Biên tập thử"}).getByRole("button",{name:"Sửa",exact:true}).click();
  const edit=page.getByRole("dialog",{name:"Sửa tài khoản quản trị",exact:true});
  await expect(edit.locator("[name=totpSecret]")).toHaveValue("");
  await expect(edit.locator("[name=password]")).toHaveValue("");
  await edit.locator("[name=label]").fill("Biên tập mới");
  await edit.getByRole("button",{name:"Lưu thay đổi"}).click();
  await confirmSave(page);
  await expect(edit).not.toBeVisible();
  await expect(page.getByRole("row").filter({hasText:"Biên tập mới"})).toHaveCount(1);
  await add.click();
  await expect(dialog.locator("[name=totpSecret]")).toHaveValue("");
  await expect(dialog.locator("[name=username]")).toHaveValue("");
});

test("ADMIN01 editing keeps the login fixed and protects security changes",async({page},info)=>{
  const path="/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible({timeout:30000});
  await page.goto(path+"?m=staff");
  const row=page.getByRole("row").filter({has:page.getByRole("cell",{name:"Quản trị viên",exact:true})});
  await expect(row.getByRole("button",{name:"Xóa"})).toHaveCount(0);
  await row.getByRole("button",{name:"Sửa",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Sửa tài khoản quản trị",exact:true});
  await expect(dialog.locator(".owner-account strong")).toHaveText("ADMIN01");
  await dialog.getByRole("switch",{name:"Đổi mật khẩu"}).click();
  await dialog.screenshot({path:info.outputPath("password-only.png")});
  await dialog.getByRole("switch",{name:"Đổi khóa TOTP"}).click();
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:920});
    await dialog.screenshot({path:info.outputPath("owner-"+width+".png")});
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  await dialog.getByRole("button",{name:"Tạo khóa TOTP"}).click();
  await dialog.getByRole("button",{name:"Xem mã QR"}).click();
  await expect(dialog.locator("canvas")).toBeVisible();
  await expect(dialog.locator("[name=currentCode]")).toBeVisible();
  await expect(dialog.locator("[name=newCode]")).toBeVisible();
  await dialog.getByText("Đổi khóa TOTP",{exact:true}).click();
  await dialog.getByText("Đổi mật khẩu",{exact:true}).click();
  await expect(dialog.locator("[name=totpSecret]")).toHaveCount(0);
  await dialog.locator("[name=label]").fill("Admin thử nghiệm");
  await dialog.getByRole("button",{name:"Lưu thay đổi"}).click();
  await confirmSave(page);
  await expect(row).toContainText("Admin thử nghiệm",{timeout:15000});
  await row.getByRole("button",{name:"Sửa",exact:true}).click();
  await dialog.locator("[name=label]").fill("ADMIN01");
  await dialog.getByRole("button",{name:"Lưu thay đổi"}).click();
  await confirmSave(page);
  await expect(dialog).not.toBeVisible();
});

test("admin hides site configuration and displays operations at mobile widths",async({page})=>{
  const admin="/quyen-quan-tri-admin";
  await page.goto(admin);
  await loginOwner(page);
  await page.goto(admin+"?m=news-categories");
  await expect(page.locator(".site-settings")).toHaveCount(0);
  for(const tab of ["schools","tests","reports","news-categories"]){
    await page.goto(admin+"?m="+tab);
    for(const width of [320,390,768,1366]){
      await page.setViewportSize({width,height:880});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth),{timeout:3000,message:tab+" "+width}).toBeLessThanOrEqual(width);
    }
  }
});

test("staff action errors leave account rows aligned", async ({page}, info)=>{
  const root="/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const account=randomUUID();
  try {
    db.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,'super',NULL,1)").run(account,account,"Test Admin",await hashPassword(randomUUID()));
    db.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES(?,?,1)").run(account,"A".repeat(32));
    await page.goto(root+"?m=staff");
    const row=page.getByRole("row").filter({hasText:"Test Admin"});
    const alert=page.locator(".staff-notice");
    for(const [width,label] of [[1366,"Khóa"],[375,"Xóa"]] as const){
      await page.setViewportSize({width,height:850});
      const button=row.getByRole("button",{name:label,exact:true});
      await button.scrollIntoViewIfNeeded();
      const before=await row.boundingBox();
      await button.click();
      if(label==="Xóa") await page.getByRole("dialog").getByRole("button",{name:"Xóa tài khoản"}).click();
      await expect(alert).toContainText("Super Admin cuối cùng",{timeout:10000});
      await expect(row.locator(".form-error")).toHaveCount(0);
      expect((await row.boundingBox())!.height).toBe(before!.height);
      await alert.screenshot({animations:"disabled",path:info.outputPath("notice-"+width+".png")});
      await alert.getByLabel("Đóng thông báo").click();
      await expect(alert).toHaveCount(0);
    }
  } finally {
    db.prepare("DELETE FROM ops_super_admins WHERE staff_id=?").run(account);
    db.prepare("DELETE FROM ops_staff WHERE id=?").run(account);
    db.close();
  }
});

test("school zone creation and manager assignment restrict the next login", async ({page}, testInfo)=>{
  const root="/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const account=randomUUID(), school=randomUUID(), outside=randomUUID(), zone=randomUUID();
  const password=randomUUID();
  try {
    db.prepare("INSERT INTO ops_schools VALUES(?,?),(?,?)").run(school,school,outside,outside);
    db.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,'operations',NULL,1)").run(account,account,"Manager",await hashPassword(password));
    db.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES(?,?,1)").run(account,"A".repeat(32));
    await page.goto(root+"?m=staff");
    const row = page.getByRole("row").filter({hasText:"Manager"});
    await expect(row.getByRole("button",{name:"Khóa",exact:true})).toBeVisible();
    await row.getByRole("button",{name:"Sửa",exact:true}).click();
    const edit = page.getByRole("dialog",{name:"Sửa tài khoản quản trị"});
    const passwordBox = await edit.locator("input[name=password]").boundingBox();
    const scope = await edit.locator("select[name=scope]").boundingBox();
    expect(scope!.x).toBeGreaterThan(passwordBox!.x);
    expect(Math.abs(scope!.y-passwordBox!.y)).toBeLessThan(3);
    await edit.locator("select[name=scope]").selectOption(school);
    await edit.getByRole("button",{name:"Lưu thay đổi"}).click();
    await confirmSave(page);
    await expect(edit).not.toBeVisible();
    await expect(row).toContainText(school);
    await page.goto(root+"?m=schools");
    await page.getByRole("link",{name:"Vùng quản lý"}).click();
    const panel=page.locator("#vung-quan-ly");
    await panel.getByRole("link",{name:"Tạo vùng quản lý",exact:true}).click();
    await expect(page).toHaveURL(/them=vung/);
    const infoTab=panel.getByRole("tab",{name:"Thông tin vùng mới"});
    const assignTab=panel.getByRole("tab",{name:"Gán tài khoản vào vùng"});
    await expect(infoTab).toHaveAttribute("aria-selected","true");
    await panel.getByLabel("Tên vùng").fill(zone);
    await panel.getByLabel(school).check();
    await panel.screenshot({path:testInfo.outputPath("zone-create.png")});
    await assignTab.click();
    await infoTab.click();
    await expect(panel.getByLabel(school)).toBeChecked();
    await panel.getByRole("button",{name:"Tạo vùng",exact:true}).click();
    await expect(assignTab).toHaveAttribute("aria-selected","true");
    await expect(panel.locator("select[name=zone] option:checked")).toHaveText(zone);
    for (const width of [375,1280]) {
      await page.setViewportSize({width,height:850});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await panel.getByRole("button",{name:"Chọn người"}).click();
    const search = panel.getByRole("searchbox");
    await search.fill(account);
    await expect(search).toHaveCSS("outline-style","none");
    await expect(panel.locator(".work-search")).toHaveCSS("outline-style","solid");
    await panel.locator(".work-options button").filter({hasText:account}).click();
    await panel.getByRole("button",{name:"Gán vùng",exact:true}).click();
    await page.getByRole("button",{name:"Xác nhận gán vùng"}).click();
    const zoneRow=panel.getByRole("row").filter({hasText:zone});
    await expect(zoneRow.getByRole("cell").nth(2)).toHaveText("Tài khoản1");
    await panel.screenshot({path:testInfo.outputPath("zone-list.png")});
    await zoneRow.getByRole("button",{name:"Xem vùng "+zone}).click();
    await expect(page.getByRole("dialog")).toContainText(school);
    await page.keyboard.press("Escape");
    await zoneRow.getByRole("button",{name:"Sửa vùng "+zone}).click();
    await expect(page.getByRole("dialog").getByLabel(school)).toBeChecked();
    await page.keyboard.press("Escape");
    await page.setViewportSize({width:375,height:850});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await panel.screenshot({path:testInfo.outputPath("zone-mobile.png"),animations:"disabled"});
    await page.setViewportSize({width:1280,height:850});
    await zoneRow.getByRole("link",{name:"Gán tài khoản vào "+zone}).click();
    await expect(panel.locator("select[name=zone] option:checked")).toHaveText(zone);
    await page.context().clearCookies();
    await page.goto(root);
    const counter=Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
    const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
    const code=String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0");
    await page.locator("#login-name").fill(account);
    await page.locator("#login-password").fill(password);
    await page.locator("#login-code").fill(code);
    await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
    await expect(page.getByRole("link",{name:"Công việc chương trình"})).toHaveCount(0);
    for (const section of ["events","schools","tests","experiences","contests","content","reports"]) {
      await expect(page.locator("nav a[href$='?m="+section+"']").first()).toHaveCount(1);
    }
    await page.goto(root+"?m=schools");
    await expect(page.getByText(school,{exact:true})).toBeVisible();
    await expect(page.getByText(outside,{exact:true})).toHaveCount(0);
    await expect(page.getByText("Tài khoản tạo",{exact:true})).toHaveCount(0);
    await expect(panel).toHaveCount(0);
  } finally {
    db.prepare("DELETE FROM ops_staff_sessions WHERE staff_id=?").run(account);
    db.prepare("DELETE FROM ops_super_admins WHERE staff_id=?").run(account);
    db.prepare("DELETE FROM ops_staff WHERE id=?").run(account);
    db.prepare("DELETE FROM ops_zones WHERE label=?").run(zone);
    db.prepare("DELETE FROM ops_schools WHERE id IN (?,?)").run(school,outside);
    db.close();
  }
});

test("program work is scoped to a program and assigns only selected people",async({page})=>{
  const root="/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const id=randomUUID();
  try {
    db.prepare("INSERT INTO ops_staff(id,username,label,password_hash,role,active) VALUES(?,?,?,'x','mentor',1)").run(id,id,"Nhân sự thử nghiệm");
    await expect(page.getByRole("link",{name:"Công việc chương trình"})).toHaveCount(0);
    async function choose(label:string) {
      const picker=page.getByRole("group",{name:label,exact:true});
      await picker.getByRole("button",{name:"Chọn người"}).click();
      await picker.getByRole("searchbox").fill("nhan su thu nghiem");
      await picker.getByRole("button").filter({hasText:id}).click();
      await expect(picker.locator(".work-person")).toHaveCount(1);
    }
    for(const path of ["/chuong-trinh/tao/ngay-hoi","/chuong-trinh/tao/cuoc-thi","/bai-danh-gia/tao"]) {
      await page.goto(root+path);
      const tab=page.getByRole("button",{name:"Phân quyền công việc"});
      if(!path.endsWith("/ngay-hoi")) {
        await expect(page.locator("main")).toBeVisible();
        await expect(tab).toHaveCount(0);
        continue;
      }
      await tab.click();
      await expect(page.locator(".work-permissions")).not.toContainText(id);
      await choose("Giao việc");
      await choose("Duyệt công việc");
      await page.getByRole("button",{name:/Bỏ Nhân sự thử nghiệm khỏi Giao việc/}).click();
      await expect(page.locator(".work-person")).toHaveCount(1);
    }
    const program=randomUUID();
    db.prepare("INSERT INTO ops_sites(id,label,venue,day,capacity) VALUES(?,?,'Hội trường','2099-06-03',100)").run(program,"Ngày hội phân quyền");
    await page.goto(root+"/chuong-trinh/ngay-hoi/"+program);
    await page.getByRole("link",{name:"Công việc",exact:true}).click();
    const board=page.locator("#cong-viec");
    await expect(board).toContainText("Ngày hội phân quyền");
    await expect(board.locator('select[name="congViec"]')).toHaveCount(0);
    await board.getByText("Phân quyền công việc",{exact:true}).click();
    await choose("Duyệt công việc");
    await board.getByRole("button",{name:"Lưu phân quyền"}).click();
    await confirmSave(page);
    await expect(board.locator(".ops-success")).toBeVisible();
    await page.reload();
    await page.setViewportSize({width:375,height:830});
    await board.getByText("Phân quyền công việc",{exact:true}).click();
    await expect(board.locator(".work-person")).toHaveCount(1);
    expect(await board.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await board.locator("summary").filter({hasText:"Giao việc"}).click();
    await choose("Người thực hiện");
    await board.getByLabel("Nội dung công việc").fill("Kiểm tra danh sách tham gia");
    await board.getByRole("button",{name:"Giao việc",exact:true}).click();
    await expect(board.getByRole("article").getByText("Kiểm tra danh sách tham gia")).toBeVisible();
    expect(db.prepare("SELECT program FROM ops_program_work WHERE assignee=?").get(id)?.program).toBe(program);
    await page.goto(root+"?congViec=all");
    await expect(page.locator("#cong-viec")).toHaveCount(0);
    await page.goto(root+"/chuong-trinh/cuoc-thi/"+program+"/cong-viec");
    await expect(page.locator("#cong-viec")).toHaveCount(0);
  } finally {
    db.prepare("DELETE FROM ops_program_work WHERE assignee=?").run(id);
    db.prepare("DELETE FROM ops_work_access WHERE staff=?").run(id);
    db.prepare("DELETE FROM ops_staff WHERE id=?").run(id);
    db.close();
  }
});

test("Admin grants and revokes access to one assessment draft", async ({page,browser,baseURL})=>{
  const root="/quyen-quan-tri-admin";
  const bank=root+"/danh-gia-truc-tuyen";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const user=randomUUID(), password=randomUUID(), id=randomUUID(), secret=randomUUID();
  const reviewer=await browser.newContext({baseURL});
  try {
    db.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,'operations',NULL,1)").run(user,user,"Reviewer",await hashPassword(password));
    db.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES(?,?,1)").run(user,"A".repeat(32));
    const demo=assessmentDemos[0];
    for(const key of [id,secret]) db.prepare("INSERT INTO ops_assessment_versions(id,family,version,title,track,definition,state,author,created_at) VALUES(?,?,1,?,?,?,'draft','administrator',?)")
      .run(key,key,key,demo.track,JSON.stringify({...demo,title:key}),Date.now());
    await page.goto(bank+"/"+id);
    const assign=async (value:string)=>{
      await page.getByLabel("Người thẩm định và công bố").selectOption(value);
      await page.getByRole("button",{name:"Lưu phân công"}).click();
      await confirmSave(page);
      await expect(page.getByText("Đã lưu thay đổi.",{exact:true})).toBeVisible();
    };
    await assign(user);
    const staff=await reviewer.newPage();
    await staff.goto(root);
    const counter=Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
    const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
    await staff.fill("[name=username]",user);
    await staff.fill("[name=password]",password);
    await staff.fill("[name=code]",String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0"));
    await staff.getByRole("button",{name:"Đăng nhập",exact:true}).click();
    await expect(staff.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
    await staff.goto(bank);
    await expect(staff.getByRole("link",{name:id,exact:true})).toBeVisible();
    await expect(staff.locator("body")).not.toContainText(secret);
    await staff.goto(bank+"/"+id);
    await expect(staff.getByRole("button",{name:"Công bố",exact:true})).toBeVisible();
    await expect(staff.getByText("Sửa bản nháp")).toHaveCount(0);
    await page.reload();
    await assign("");
    await staff.reload();
    await expect(staff.getByRole("button",{name:"Công bố",exact:true})).toHaveCount(0);
    await expect(staff.locator("body")).not.toContainText(id);
  } finally {
    await reviewer.close();
    db.prepare("DELETE FROM ops_assessment_versions WHERE id IN (?,?)").run(id,secret);
    db.prepare("DELETE FROM ops_staff_sessions WHERE staff_id=?").run(user);
    db.prepare("DELETE FROM ops_super_admins WHERE staff_id=?").run(user);
    db.prepare("DELETE FROM ops_staff WHERE id=?").run(user);
    db.close();
  }
});

test("all staff roles have scoped navigation and restricted report downloads", async({page})=>{
  test.setTimeout(360000);
  const root="/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
  await page.goto(root+"?m=staff");
  await expect(page.locator(".staff-extra-filters")).toBeVisible();
  await expect(page.getByRole("button",{name:"Thêm tài khoản",exact:true})).toBeVisible();
  const password=randomUUID(), encoded=await hashPassword(password);
  const database=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  try {
    for(const [role,main,canExport] of [
      ["super","staff",true],["administrator","events",true],["editor","content",false],
    ] as const) {
      const user=randomUUID();
      await page.context().clearCookies();
      database.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,?,1)").run(user,user,role,encoded,role,["super","operations"].includes(role) ? null : "scope-"+user);
      database.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES(?,?,1)").run(user,"A".repeat(32));
      await page.goto(root);
      const counter=Buffer.alloc(8);
      counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
      const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
      await page.fill("[name=username]",user);
      await page.fill("[name=password]",password);
      await page.fill("[name=code]",String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0"));
      await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
      await expect(page.locator("nav a[href$='?m="+main+"']").first(),role).toBeVisible();
      const directory = page.locator("nav a[href$='?m=schools']").first();
      if (role==="administrator" || role==="super") await expect(directory).toBeVisible();
      else await expect(directory).toHaveCount(0);
      expect((await page.request.get(root+"/bao-cao/csv")).status(),role).toBe(canExport?200:403);
      for(const width of [390,768,1366]){
        await page.setViewportSize({width,height:850});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),role+" "+width).toBe(true);
      }
      await page.goto(root+"?m="+main);
      await expect(page.locator("body")).not.toContainText("Application error");
      if(role==="editor"){
        await expect(page.locator("nav a[href$='?m=media']").first()).toBeVisible();
        await expect(page.locator("nav a[href$='?m=news-review'],nav a[href$='?m=reports']")).toHaveCount(0);
      }
      if(role!=="super"){
        await page.goto(root+"?m=staff");
        await expect(page.locator(".staff-extra-filters")).toBeVisible();
        await expect(page.locator("tbody tr button,tbody tr form")).toHaveCount(0);
      }
      database.prepare("DELETE FROM ops_staff_sessions WHERE staff_id=?").run(user);
      database.prepare("DELETE FROM ops_super_admins WHERE staff_id=?").run(user);
      database.prepare("DELETE FROM ops_staff WHERE id=?").run(user);
    }
  } finally {database.close();}
});

for(const role of ["super","administrator"]) test(role+" can manage another mentor profile", async ({page})=>{
  const root="/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await expect(page.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
  await page.context().clearCookies();
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const user=randomUUID(), password=randomUUID(), id=randomUUID(), owner=randomUUID();
  try {
    db.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,NULL,1)").run(user,user,"Viewer",await hashPassword(password),role);
    db.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES(?,?,1)").run(user,"A".repeat(32));
    db.prepare("INSERT INTO ops_staff VALUES(?,?,?,'x','mentor',NULL,1)").run(owner,owner,"Mentor");
    db.prepare("INSERT INTO ops_mentors(id,name,specialty,bio,photo) VALUES(?,?,'IT','Mentor IT','AA==')").run(id,"Mentor "+id.slice(0,6));
    db.prepare("INSERT INTO ops_mentor_owners(account,mentor) VALUES(?,?)").run(owner,id);
    const staff=page;
    await staff.goto(root);
    const counter=Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
    const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
    await staff.fill("[name=username]",user);
    await staff.fill("[name=password]",password);
    await staff.fill("[name=code]",String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0"));
    await staff.getByRole("button",{name:"Đăng nhập",exact:true}).click();
    await expect(staff.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
    for(const width of [1366,375]){
      await page.setViewportSize({width,height:820});
      await page.goto(root+"?m=mentor");
      const actions=page.locator(".mentor-row-actions").filter({has:page.locator('a[href*="'+id+'"]')});
      await expect(actions.locator("a,button")).toHaveCount(3);
      await expect(actions.locator("a").first()).toHaveAttribute("title","Xem hồ sơ");
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.goto(root+"/mentor/"+id);
      await expect(page.locator(".mentor-form [name=name]")).toBeVisible();
    }
  } finally {
    db.prepare("DELETE FROM ops_mentor_owners WHERE mentor=?").run(id);
    db.prepare("DELETE FROM ops_mentors WHERE id=?").run(id);
    db.close();
  }
});

test("Super Admin manages accounts and Admin has operational access only",async ({page})=>{
  const root="/quyen-quan-tri-admin";
  await page.goto(root);
  await loginOwner(page);
  await page.goto(root+"?m=staff");
  await expect(page.locator("nav a[href$='?m=staff']").first()).toBeVisible();
  await expect(page.locator(".staff-extra-filters")).toBeVisible();
  await expect(page.getByRole("button",{name:"Thêm tài khoản",exact:true})).toBeVisible();
  await expect(page.locator("tbody tr").filter({hasText:"Tài khoản của bạn"}).locator(".admin-role-badge")).toHaveText("Super Admin");
  await page.context().clearCookies();
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const user=randomUUID(),password=randomUUID();
  try {
    const zone=randomUUID(),unit=randomUUID(),event=randomUUID(),track=randomUUID(),peer=randomUUID();
    db.prepare("INSERT INTO ops_zones(id,label,kind) VALUES(?,'Vạn Tường','school')").run(zone);
    db.prepare("INSERT INTO ops_schools VALUES(?,'Trường cùng vùng')").run(unit);
    db.prepare("INSERT INTO ops_zone_schools VALUES(?,?)").run(zone,unit);
    db.prepare("INSERT INTO ops_staff VALUES(?,?,?,'x','operations',?,1)").run(peer,peer,"Peer",unit);
    db.prepare("INSERT INTO ops_sites VALUES(?,'Ngày hội cùng vùng','Hội trường','2099-06-03',3,'published')").run(event);
    db.prepare("INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,author,published_at) SELECT id,1,label,venue,day,capacity,'administrator',1 FROM ops_sites WHERE id=?").run(event);
    db.prepare("INSERT INTO ops_groups VALUES(?,?,?,2,'approved')").run(randomUUID(),event,unit);
    db.prepare("INSERT INTO ops_tracks VALUES(?,'Cuộc thi cùng vùng','Thể lệ',1)").run(track);
    db.prepare("INSERT INTO ops_audit(actor,role,action,target,recorded) VALUES('administrator','administrator','contests.track',?,?)").run(track,Date.now());
    db.prepare("INSERT INTO ops_work_access VALUES('contests',?,?,'assign')").run(track,peer);
    db.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,'super',?,1)").run(user,user,"Super Test",await hashPassword(password),zone);
    db.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES(?,?,1)").run(user,"A".repeat(32));
    db.prepare("INSERT INTO ops_audit(actor,role,action,target,recorded) VALUES('administrator','administrator','staff.add',?,?)").run(user,Date.now());
    const staff=page;
    await staff.goto(root);
    const counter=Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
    const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
    await staff.fill("[name=username]",user);
    await staff.fill("[name=password]",password);
    await staff.fill("[name=code]",String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0"));
    await staff.getByRole("button",{name:"Đăng nhập",exact:true}).click();
    await expect(staff.getByRole("heading",{name:"Tổng quan"})).toBeVisible();
    await expect(page.locator(".admin-scope-badge")).toHaveText("Vạn Tường (van-tuong)");
    await page.goto(root+"?m=schools");
    for(const width of [1366,375]){
      await page.setViewportSize({width,height:820});
      await expect(page.locator("select[name=group] option:enabled").filter({hasText:"Ngày hội cùng vùng"})).toHaveCount(1);
      await expect(page.locator(".ops-module-intro")).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    await page.goto(root+"?m=schools&view=vung");
    for(const width of [1366,375]){
      await page.setViewportSize({width,height:820});
      const row=page.locator(".zone-directory tbody tr").filter({hasText:"Vạn Tường"});
      await expect(row).toContainText(user);
      await expect(row.getByRole("button",{name:"Xóa vùng Vạn Tường",exact:true})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    await page.goto(root+"?m=events");
    await expect(page.getByText("Ngày hội cùng vùng",{exact:true}).first()).toBeVisible();
    await page.goto(root+"?m=contests");
    await expect(page.getByText("Cuộc thi cùng vùng",{exact:true}).first()).toBeVisible();
    await page.goto(root+"?m=staff");
  for(const width of [1366,375]){
    await page.setViewportSize({width,height:720});
    const arrows=page.locator(".staff-extra-filters .ops-select-control > svg");
    await expect(arrows).toHaveCount(2);
    for(const arrow of await arrows.all()){
      const offset=await arrow.evaluate(el=>{
        const field=el.parentElement!.querySelector("select")!.getBoundingClientRect();
        const icon=el.getBoundingClientRect();
        return [Math.round(field.right-icon.right),Math.round(icon.top+icon.height/2-field.top-field.height/2)];
      });
      expect(offset).toEqual([16,0]);
    }
    const filter=page.getByLabel("Lọc vai trò",{exact:true});
    await filter.click();
    await expect(filter).toHaveJSProperty("tagName","SELECT");
    await expect.poll(()=>filter.evaluate(el=>{
      const rect=el.getBoundingClientRect();
      const first=el.querySelector("option")!.getBoundingClientRect();
      return first.top>=rect.bottom && first.bottom<=innerHeight && first.right<=innerWidth;
    }),{timeout:3000}).toBe(true);
    await page.keyboard.press("Escape");
  }
  const own=page.locator("tbody tr").filter({hasText:"Tài khoản của bạn"});
  await expect(own).toBeVisible();
  await expect(own.getByRole("button",{name:"Xóa",exact:true})).toHaveCount(0);
    await expect(page.getByLabel("Lọc vai trò",{exact:true}).locator("option")).toHaveText(["Tất cả vai trò","Super Admin","Admin","Agency"]);
    for(const width of [1366,375]){
      await page.setViewportSize({width,height:820});
      await expect(own).toContainText("Super Test");
      await expect(own.getByRole("button",{name:/Xóa|Khóa/})).toHaveCount(0);
      const owner=page.locator("tbody tr").filter({hasText:"ADMIN01"});
      await expect(owner).toContainText("Super Admin");
      await expect(owner.getByRole("button",{name:"Sửa",exact:true})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
  } finally { db.close(); }
});

test("owner links a mobile number and resets password by SMS",async({page,browser,baseURL})=>{
  const path="/quyen-quan-tri-admin";
  await page.goto(path);
  await loginOwner(page);
  await page.getByRole("button",{name:"Hồ sơ cá nhân"}).first().click();
  const link=page.locator(".phone-recovery");
  await link.locator("[name=phone]").fill("0901234568");
  await link.getByText("Gửi mã SMS").click();
  await link.locator("[name=otp]").fill("123456");
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  db.prepare("DELETE FROM ops_totp WHERE account='administrator'").run();
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
  await link.locator("[name=code]").fill(String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0"));
  await link.getByText("Xác nhận mã").click();
  await expect(page.getByText(/Đã xác minh số khôi phục|Số khôi phục ·/)).toBeVisible({timeout:6000});
  const other=await browser.newPage({baseURL,extraHTTPHeaders:{"X-Real-IP":"192.0.2.10"}});
  try {
    await other.goto(path);
    await other.getByText("Quên mật khẩu?").click();
    const form=other.locator(".phone-recovery");
    for(const width of [1280,375]){
      await other.setViewportSize({width,height:810});
      expect(await form.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    }
    await form.locator("[name=phone]").fill("901234568");
    await form.getByText("Gửi mã SMS").click();
    await form.locator("[name=otp]").fill("000000");
    await expect(form.locator("[name=phone]")).toHaveCount(0);
    await expect(form.locator("small")).toContainText("+84 901 234 568");
    await form.getByText("Xác nhận mã").click();
    await expect(form.getByRole("alert")).toBeVisible();
    await form.locator("[name=otp]").fill("123456");
    await form.getByText("Xác nhận mã").click();
    const password=randomUUID();
    await form.locator("[name=next]").fill(password,{timeout:6000});
    await expect(form.locator("[name=phone]")).toHaveCount(0);
    await expect(form.locator("small")).toContainText("+84 901 234 568");
    await form.locator("[name=confirm]").fill(password);
    await form.getByText("Đổi mật khẩu và đăng nhập").click();
    await expect(other.getByRole("heading",{name:"Tổng quan"})).toBeVisible({timeout:10000});
    await page.reload();
    await expect(page.locator("#login-name")).toBeVisible();
  } finally {
    db.prepare("DELETE FROM ops_owner_phone WHERE account='administrator'").run();
    db.close();
    await other.close();
  }
});

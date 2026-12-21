import { randomUUID, createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "@playwright/test";
import { hashPassword } from "../../lib/password";

test("staff profile and private notifications work on mobile",async({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize({width:375,height:812});
  await page.goto("/");
  const db=new DatabaseSync(process.env.PLAYWRIGHT_DATABASE!);
  const id=randomUUID();
  const password=randomUUID();
  try {
    db.prepare("INSERT INTO ops_staff(id,username,label,password_hash,role) VALUES(?,?,?,?,?)")
      .run(id,id,"Test",await hashPassword(password),"operations");
    db.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES(?,?)").run(id,"A".repeat(32));
    const insert=db.prepare("INSERT INTO ops_notifications(id,recipient,message,created) VALUES(?,?,?,?)");
    insert.run(randomUUID(),id,"Tin cá nhân",Date.now());
    insert.run(id,"another","Tin riêng khác",Date.now());
    await page.goto("/quyen-quan-tri-admin");
    const recovery=page.getByRole("button",{name:"Mất thiết bị hoặc TOTP"});
    const home=await page.getByRole("link",{name:"Về trang chủ"}).boundingBox();
    expect((await recovery.boundingBox())!.y).toBeGreaterThanOrEqual(home!.y+home!.height);
    await recovery.click();
    await expect(page.getByLabel("Mã dự phòng")).toBeVisible();
    await page.getByText("Quay lại đăng nhập").click();
    await page.locator("#login-name").fill(id);
    await page.locator("#login-password").fill(password);
    const counter=Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
    const mac=createHmac("sha1",Buffer.alloc(20)).update(counter).digest();
    await page.locator("#login-code").fill(String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0"));
    await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
    await page.getByRole("button",{name:"Thông báo, 1 chưa đọc"}).click();
    await expect(page.getByText("Tin cá nhân")).toBeVisible();
    await expect(page.getByText("Tin riêng khác")).toHaveCount(0);
    await page.getByText("Đánh dấu tất cả đã đọc").click();
    await expect(page.getByText("Đánh dấu đã đọc")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button",{name:"Hồ sơ cá nhân"}).click();
    await page.getByLabel("Email liên hệ").fill("staff@example.org");
    await page.getByText("Lưu hồ sơ").click();
    await expect(page.getByText("Đã lưu hồ sơ.")).toBeVisible();
    expect(await page.getByRole("dialog").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    expect(db.prepare("SELECT email FROM ops_contacts WHERE account=?").get(id)?.email).toBe("staff@example.org");
    expect(db.prepare("SELECT seen FROM ops_notifications WHERE id=?").get(id)?.seen).toBe(0);
  } finally {
    db.prepare("DELETE FROM ops_notifications WHERE recipient=? OR id=?").run(id,id);
    db.prepare("DELETE FROM ops_contacts WHERE account=?").run(id);
    db.prepare("DELETE FROM ops_staff_sessions WHERE staff_id=?").run(id);
    db.prepare("DELETE FROM ops_super_admins WHERE staff_id=?").run(id);
    db.prepare("DELETE FROM ops_staff WHERE id=?").run(id);
    db.close();
  }
});

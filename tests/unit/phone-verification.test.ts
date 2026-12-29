import type { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { requestReset, verifyReset, resetByPhone } from "../../lib/admin-phone";
import { rows, adminViewer, startStaffSession } from "../../lib/admin-operations";
import { db, googleParticipantLogin } from "../../lib/store";
import { checkSms, sendSms, profileReady } from "../../lib/phone-verification";
import { saveParticipantProfile } from "../../lib/participant-profile";

const email = "otp-test@gmail.com";
const phone = "+84901234567";
const globals = globalThis as typeof globalThis & { techfestDb?: ReturnType<typeof db> };
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "otp-"));
  vi.stubEnv("DATABASE_PATH", join(dir,"test.sqlite"));
  vi.stubEnv("TECHFEST_DATABASE_URL", "");
  vi.stubEnv("GOOGLE_CLIENT_ID", "test");
  vi.stubEnv("TWILIO_ACCOUNT_SID", "test");
  vi.stubEnv("TWILIO_AUTH_TOKEN", "test");
  vi.stubEnv("TWILIO_VERIFY_SERVICE_SID", "VA" + "a".repeat(32));
  vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json({
    to: phone, sid: "VEtest", status: url.endsWith("/VerificationCheck") ? "approved" : "pending",
  })));
});
afterEach(() => {
  (globals.techfestDb as DatabaseSync | undefined)?.close();
  delete globals.techfestDb;
  rmSync(dir, { recursive:true });
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("binds SMS verification to a session and number and consumes it when saving", async () => {
  const token = googleParticipantLogin({ email, subject: "otp-test" }, "preview")!;
  const session = { token, email, mode: "preview" as const };
  expect(profileReady(email)).toBe(false);
  await expect(sendSms(session,phone)).resolves.toBeUndefined();
  await expect(sendSms(session,phone)).resolves.toContain("60");
  await expect(checkSms({...session,token:"another"}, phone,"123456")).resolves.toBeUndefined();
  await expect(checkSms(session, "+84901234568","123456")).resolves.toBeUndefined();
  const data = { firstName:"An", lastName:"Lê", phone, birthDate:"2000-01-01", gender:"female" as const, studentId:"HS123" };
  expect(saveParticipantProfile(session,data,undefined)).toBe("sms-required");
  const sid = await checkSms(session,phone,"123456");
  expect(saveParticipantProfile(session,data,undefined,sid)).toBe("saved");
  expect(profileReady(email)).toBe(true);
  await expect(checkSms(session,phone,"123456")).resolves.toBeUndefined();
  expect(saveParticipantProfile(session,{...data,phone:"+84901234568"},undefined,sid)).toBe("sms-required");
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("does not contact the provider without credentials", async () => {
  vi.stubEnv("TWILIO_AUTH_TOKEN", "");
  await expect(sendSms({email,token:"test"},phone)).resolves.toContain("chưa được cấu hình");
  expect(fetch).not.toHaveBeenCalled();
});

it("limits invalid codes and expires challenges", async () => {
  const token = googleParticipantLogin({ email, subject: "otp-test" }, "preview")!;
  const session = { token, email };
  await sendSms(session,phone);
  vi.mocked(fetch).mockImplementation(async () => Response.json({status:"pending"}));
  for (let i=0;i<6;i++) await expect(checkSms(session,phone,"000000")).resolves.toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(6);
  db().prepare("UPDATE participant_sms SET attempts=0,sent_at=0").run();
  await expect(checkSms(session,phone,"123456")).resolves.toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(6);
});

it("rejects an unlinked recovery number before contacting the SMS provider", async()=>{
  await expect(requestReset(phone,"first")).resolves.toContain("Không tìm thấy tài khoản quản trị");
  expect(fetch).not.toHaveBeenCalled();
});

it("binds staff password recovery to the browser and verified phone, and consumes it once", async()=>{
  rows("SELECT 1");
  const conn=db();
  conn.prepare("INSERT INTO ops_staff VALUES('a','staffA','Staff','old','administrator',NULL,1)").run();
  conn.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES('a',?)").run("A".repeat(32));
  conn.prepare("INSERT INTO ops_staff_phones VALUES('a',?,?)").run(phone,Date.now());
  const old=startStaffSession("a");
  await expect(requestReset(phone,"first")).resolves.toBeUndefined();
  expect(await resetByPhone(phone,"first","new-password")).toBeUndefined();
  expect(await verifyReset(phone,"wrong","123456","second")).toBe(false);
  expect(await verifyReset(phone,"first","123456","second")).toBe(true);
  expect(await resetByPhone(phone,"first","new-password")).toBeUndefined();
  const token=await resetByPhone(phone,"second","new-password");
  expect(adminViewer(token)?.id).toBe("a");
  expect(adminViewer(old)).toBeUndefined();
  expect(await resetByPhone(phone,"second","another-password")).toBeUndefined();
});

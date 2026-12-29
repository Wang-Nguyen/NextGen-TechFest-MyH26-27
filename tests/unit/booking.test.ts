import { consultationOptions, consultationList, requestConsultation, assignConsultation } from "../../lib/consultations";
import { sendBookingMail } from "../../lib/booking-mail";
import { changeStaffSecurity } from "../../lib/staff-security";
import { createHmac } from "node:crypto";
import { hashPassword } from "../../lib/password";
import { updateOwner, enrollOwner, signInWithTotp } from "../../lib/admin-totp";
import { unzipSync, strFromU8 } from "fflate";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncMentorDays, manageMentor, ownMentor, mentorList, mentorSlots, reserve, publicSlots } from "../../lib/booking";
import { bookingWorkbook } from "../../lib/mentor-workbook";
import { adminViewer, perform, rows, can } from "../../lib/admin-operations";
import { db, startAdminSession, administratorEmail, ownerUsername } from "../../lib/store";
import type { Viewer } from "../../lib/admin-operations";

const globals = globalThis as typeof globalThis & { techfestDb?: ReturnType<typeof db> };
const admin: Viewer = { id: "administrator", name: "Admin", role: "administrator", scope: null };
const root:Viewer={...admin,id:"root",role:"super"};
const other: Viewer = { id: "mentor", name: "Mentor", role: "mentor", scope: null };
const now = Date.UTC(2026, 11, 1, 0);
let directory: string;
let database: DatabaseSync;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "techfest-booking-"));
  vi.stubEnv("DATABASE_PATH", join(directory, "fixture.sqlite"));
  vi.stubEnv("TECHFEST_DATABASE_URL", "");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APP_URL", "http://127.0.0.1:3000");
  vi.stubEnv("MAIL_MODE", "preview");
  vi.spyOn(Date, "now").mockReturnValue(now);
  database = db() as DatabaseSync;
  rows("SELECT 1");
  database.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,
    delivery_mode) VALUES('student@example.com','An','Lê','2000-01-01','+84901234567','',1,'preview')`).run();
});

afterEach(() => {
  database.close();
  delete globals.techfestDb;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true });
});

it("limits foreign mentor profiles to viewing even for privileged operators",()=>{
  const creator:Viewer={...admin,role:"super",id:"creator"};
  const id=createMentor("QuangND","IT",creator);
  expect(createSlot(id,"09:00","10:00")).toBe(true);
  const slot=String(mentorSlots(id)[0].id);
  for(const role of ["editor","operations"] as const){
    const viewer={...creator,role,id:"another"};
    expect(mentorList(viewer).find(m=>m.id===id)?.editable).toBe(0);
    const form=new FormData();
    form.set("id",slot);
    form.set("action","remove");
    expect(manageMentor(viewer,form)).toBe(false);
    form.set("id",id);
    for(const action of ["hide","delete","edit"]){
      form.set("action",action);
      expect(manageMentor(viewer,form)).toBe(false);
    }
  }
  expect(mentorList(creator)[0].editable).toBe(1);
  expect(mentorList(root)[0].editable).toBe(1);
  const form=new FormData();
  form.set("id",id);
  form.set("action","delete");
  expect(manageMentor(admin,form)).toBe(true);
});

function createMentor(name: string, specialty: string, viewer=admin) {
  const form = new FormData();
  form.set("action", "create");
  form.set("name", name);
  form.set("specialty", specialty);
  form.set("bio", `${name} giới thiệu chuyên môn.`);
  expect(manageMentor(viewer, form, Buffer.from("photo").toString("base64"))).toBe(true);
  return mentorList().find(mentor => mentor.name === name)!.id as string;
}

function createSlot(mentor: string, start: string, end: string) {
  const form = new FormData();
  form.set("action", "slot");
  form.set("id", mentor);
  form.set("day", "2026-12-18");
  form.set("start", start);
  form.set("end", end);
  form.set("venue", "Trung tâm TechFest");
  return manageMentor(admin, form);
}

describe("Mentor booking", () => {
  it("saves a profile and optional slot together without partial updates", () => {
    const id = createMentor("Mentor An", "Robot");
    const form = new FormData();
    for (const [key, value] of Object.entries({
      action: "edit", id, name: "Mentor An", specialty: "AI", bio: "Tư vấn",
      day: "2026-12-18", start: "09:00", end: "10:00", venue: "Phòng A",
    })) form.set(key, value);
    expect(manageMentor(admin, form)).toBe(true);
    expect(mentorList()[0].specialty).toBe("AI");
    expect(mentorSlots()).toHaveLength(1);
    form.set("specialty", "Thiết kế");
    expect(manageMentor(admin, form)).toBe(false);
    form.set("end", "");
    expect(manageMentor(admin, form)).toBe(false);
    expect(mentorList()[0].specialty).toBe("AI");
    for (const key of ["day", "start", "end", "venue"]) form.set(key, "");
    expect(manageMentor(admin, form)).toBe(true);
    expect(mentorList()[0].specialty).toBe("Thiết kế");
    expect(mentorSlots()).toHaveLength(1);
  });

  it("only permits the program operator to create mentor profiles", () => {
    const form = new FormData();
    form.set("action", "create");
    form.set("name", "Không được phép");
    expect(manageMentor(other, form, "photo")).toBe(false);
    expect(mentorList()).toEqual([]);
  });

  it("creates non-overlapping slots and prevents duplicate or overlapping bookings", () => {
    const mentor = createMentor("Mentor An", "Robot sáng tạo");
    const secondMentor = createMentor("Mentor Bình", "Năng lực số");
    expect(createSlot(mentor, "09:00", "10:00")).toBe(true);
    expect(createSlot(mentor, "09:30", "10:30")).toBe(false);
    expect(createSlot(mentor, "10:00", "11:00")).toBe(true);
    expect(createSlot(secondMentor, "09:30", "10:30")).toBe(true);

    const slots = rows("SELECT id,mentor FROM ops_mentor_slots ORDER BY starts,mentor");
    const first = slots.find(slot => slot.mentor === mentor)!;
    const overlap = slots.find(slot => slot.mentor === secondMentor)!;
    expect(reserve(String(first.id), "student@example.com")).toBe(true);
    expect(reserve(String(first.id), "student@example.com")).toBe(false);
    expect(reserve(String(overlap.id), "student@example.com")).toBe(false);
    expect(publicSlots("student@example.com").find(slot => slot.id === first.id)).toMatchObject({ mine: 1, can_cancel: 1 });
    expect(reserve(String(first.id), "student@example.com", true)).toBe(true);
    expect(mentorSlots().filter(slot => slot.participant)).toEqual([]);
  });

  it("deletes only unbooked profiles and their slots with operator permission", () => {
    const id = createMentor("Mentor An", "Robot");
    expect(createSlot(id, "09:00", "10:00")).toBe(true);
    expect(createSlot(id, "10:00", "11:00")).toBe(true);
    const form = new FormData();
    form.set("action", "delete");
    form.set("id", id);
    expect(manageMentor(other, form)).toBe(false);
    const slot = String(mentorSlots()[0].id);
    expect(reserve(slot, "student@example.com")).toBe(true);
    expect(manageMentor(admin, form)).toBe(false);
    expect(mentorSlots()).toHaveLength(2);
    expect(reserve(slot, "student@example.com", true)).toBe(true);
    expect(manageMentor(admin, form)).toBe(true);
    expect(mentorSlots()).toHaveLength(0);
    expect(mentorList()).toHaveLength(0);
  });

  it("exports an aggregate workbook and a sheet for each mentor", async () => {
    const firstMentor = createMentor("Mentor An", "Robot sáng tạo");
    const secondMentor = createMentor("Mentor Bình", "Năng lực số");
    expect(createSlot(firstMentor, "09:00", "10:00")).toBe(true);
    expect(createSlot(secondMentor, "10:00", "11:00")).toBe(true);
    const [slot] = rows("SELECT id FROM ops_mentor_slots WHERE mentor=?", firstMentor);
    expect(reserve(String(slot.id), "student@example.com")).toBe(true);

    const workbook = await bookingWorkbook();
    const archive = unzipSync(workbook);
    const metadata = strFromU8(archive["xl/workbook.xml"]!);
    expect(metadata.match(/<sheet\b/g)).toHaveLength(3);
    expect(metadata).toContain("Tổng hợp");
    expect(metadata).toContain("Mentor An");
    expect(metadata).toContain("Mentor Bình");
    const strings = strFromU8(archive["xl/sharedStrings.xml"]!);
    expect(strings).toContain("student@example.com");
    expect(strFromU8(archive["xl/worksheets/sheet2.xml"]!)).toContain("<row r=\"2\">");
    expect(strFromU8(archive["xl/worksheets/sheet3.xml"]!)).not.toContain("<row r=\"2\">");
  });
});

function codeAt(time:number,byte=0) {
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time/30000)));
  const mac=createHmac("sha1",Buffer.alloc(20,byte)).update(counter).digest();
  return String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0");
}

const password="test-only-password";
it("activates owner TOTP after verification and consumes codes once",async()=>{
  vi.stubEnv("OWNER_PASSWORD_HASH",await hashPassword(password));
  vi.stubEnv("OWNER_TOTP_SECRET","");
  const session=startAdminSession("administrator");
  const key="A".repeat(32);
  expect(enrollOwner(session,key,"invalid")).toBeUndefined();
  expect(adminViewer(session)).toEqual(expect.objectContaining({role:"super"}));
  const token=enrollOwner(session,key,codeAt(now));
  expect(adminViewer(token)?.role).toBe("super");
  expect(adminViewer(session)).toBeUndefined();
  expect(await signInWithTotp(ownerUsername,password,codeAt(now))).toBeUndefined();
  vi.mocked(Date.now).mockReturnValue(now+30000);
  expect(adminViewer(await signInWithTotp(ownerUsername,password,codeAt(now+30000)))?.role).toBe("super");
});

it("uses the configured ADMIN01 authenticator without email login",async()=>{
  vi.stubEnv("OWNER_PASSWORD_HASH",await hashPassword(password));
  vi.stubEnv("OWNER_USERNAME","ADMIN01");
  vi.stubEnv("OWNER_TOTP_SECRET","A".repeat(32));
  expect(await signInWithTotp(administratorEmail,password,codeAt(now))).toBeUndefined();
  expect(await signInWithTotp("ADMIN01","",codeAt(now))).toBeUndefined();
  expect(await signInWithTotp("ADMIN01","wrong",codeAt(now))).toBeUndefined();
  expect(await signInWithTotp("ADMIN01",password,"invalid")).toBeUndefined();
  expect(adminViewer(await signInWithTotp("ADMIN01",password,codeAt(now)))?.role).toBe("super");
});

async function createVerifiedStaff(form: FormData) {
  const proof={phone:"+8490123456"+rows("SELECT staff_id FROM ops_staff_phones").length,sid:"VEtest",sessionHash:"test-session"};
  const hash=await hashPassword(password);
  await expect(perform(root,"staff",form,"preview",hash)).rejects.toThrow("xác minh số điện thoại");
  database.prepare("INSERT INTO ops_staff_sms VALUES(?,?,?,?,?,1)").run(root.id,proof.phone,proof.sessionHash,Date.now(),proof.sid);
  await perform(root,"staff",form,"preview",hash,undefined,proof);
  expect(rows("SELECT actor FROM ops_staff_sms WHERE actor=?",root.id)).toHaveLength(0);
  expect(rows("SELECT phone FROM ops_staff_phones p JOIN ops_staff s ON s.id=p.staff_id WHERE s.username=?",String(form.get("username")))[0].phone).toBe(proof.phone);
}

it("checks active status and TOTP for regular staff and requires Super Admin approval",async()=>{
  database.exec("INSERT INTO ops_schools VALUES('unit','Unit')");
  for(const role of ["editor","administrator","super"]) {
    const form=new FormData();
    for(const [key,value] of Object.entries({operation:"add",scope:"",role,label:role,username:"test-"+role,totpSecret:"A".repeat(32)})) form.set(key,value);
    await createVerifiedStaff(form);
    const id=String(rows("SELECT id FROM ops_staff WHERE role=?",role)[0].id);
    if(role==="super") {
      expect(await signInWithTotp("test-"+role,password,codeAt(now))).toBeUndefined();
      const approve=new FormData();
      approve.set("id",id);
      approve.set("operation","approve");
      await perform(root,"staff",approve,"preview");
    }
    expect(await signInWithTotp("test-"+role,"incorrect",codeAt(now))).toBeUndefined();
    const token=await signInWithTotp("test-"+role,password,codeAt(now));
    const viewer=adminViewer(token)!;
    expect(viewer.role).toBe(role);
    expect(can(viewer,"schools")).toBe(role!=="editor");
    expect(can(viewer,"staff")).toBe(role==="super");
    expect(can(viewer,"participants")).toBe(role!=="editor");
    expect(await signInWithTotp("test-"+role,password,codeAt(now))).toBeUndefined();
    database.prepare("UPDATE ops_staff SET active=0 WHERE id=?").run(id);
    expect(adminViewer(token)).toBeUndefined();
  }
});

it("requires a password for legacy staff, allows a reset and invalidates old sessions",async()=>{
  database.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,?,1)").run("legacy","legacy","Legacy","disabled","editor",null);
  database.prepare("INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES(?,?)").run("legacy","A".repeat(32));
  expect(await signInWithTotp("legacy","disabled",codeAt(now))).toBeUndefined();
  const form=new FormData();
  for(const [key,value] of Object.entries({operation:"edit",id:"legacy",username:"legacy",label:"Legacy"})) form.set(key,value);
  await perform(root,"staff",form,"preview",await hashPassword(password));
  const token=await signInWithTotp("legacy",password,codeAt(now));
  expect(adminViewer(token)?.id).toBe("legacy");
  await perform(root,"staff",form,"preview",await hashPassword("new-password"));
  expect(adminViewer(token)).toBeUndefined();
  vi.mocked(Date.now).mockReturnValue(now+30000);
  expect(await signInWithTotp("legacy",password,codeAt(now+30000))).toBeUndefined();
  expect(adminViewer(await signInWithTotp("legacy","new-password",codeAt(now+30000)))?.id).toBe("legacy");
});

it("publishes personal profiles once, isolates bookings and adds unique published event days atomically",()=>{
  for (const [id,day] of [["a","2026-12-18"],["b","2026-12-19"],["c","2026-12-18"]]) {
    database.prepare("INSERT INTO ops_sites VALUES(?,?,?,?,1,'published')").run(id,id,id,day);
    database.prepare("INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at) VALUES(?,1,?,?,?,1,1)").run(id,id,id,day);
  }
  database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES('a',1,?)")
    .run(JSON.stringify({endDay:"2026-12-20"}));
  const form=new FormData();
  for(const [key,value] of Object.entries({action:"create",name:"An",specialty:"AI",bio:"Bio",allDays:"1",start:"09:00",end:"10:00",venue:"A"})) form.set(key,value);
  expect(manageMentor(other,form,"photo",true)).toBe(true);
  expect(manageMentor(other,form,"photo",true)).toBe(false);
  const id=String(ownMentor(other).id);
  expect(mentorSlots(id)).toHaveLength(3);
  database.exec("INSERT INTO ops_sites VALUES('later','New','New','2026-12-25',1,'published'); INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at) VALUES('later',1,'New','New','2026-12-25',1,1)");
  expect(syncMentorDays()).toBe(1);
  expect(syncMentorDays()).toBe(0);
  expect(mentorSlots(id)).toHaveLength(4);
  const second={...other,id:"two",role:"mentor" as const};
  expect(manageMentor({...second,role:"auditor"},form,"photo",true)).toBe(false);
  expect(manageMentor(second,form,"photo")).toBe(false);
  expect(manageMentor(second,form,"photo",true)).toBe(true);
  const first=String(mentorSlots(id)[0].id);
  expect(reserve(first,"student@example.com")).toBe(true);
  expect(mentorSlots(String(ownMentor(second).id)).every(s=>!s.participant)).toBe(true);
  form.set("action","edit");
  form.set("id",id);
  form.set("name","Changed");
  expect(manageMentor(other,form,"",true)).toBe(false);
  for(const key of ["allDays","start","end","venue"]) form.delete(key);
  expect(manageMentor(second,form,"",true)).toBe(false);
  form.set("action","remove");
  form.set("id",String(mentorSlots(id)[1].id));
  expect(manageMentor(second,form,"",true)).toBe(false);
  expect(ownMentor(other).name).toBe("An");
  expect(mentorSlots(id)).toHaveLength(4);
  expect(manageMentor(other,form,"",true)).toBe(true);
  expect(syncMentorDays()).toBe(0);
  expect(mentorSlots(id)).toHaveLength(3);
});

it("only lets the owner rotate credentials, and never partially applies invalid changes",async()=>{
  vi.stubEnv("OWNER_USERNAME","ADMIN01");
  vi.stubEnv("OWNER_TOTP_SECRET","A".repeat(32));
  vi.stubEnv("OWNER_PASSWORD_HASH",await hashPassword(password));
  const owner=startAdminSession("administrator");
  const another=startAdminSession("administrator");
  const form=new FormData();
  form.set("label","Chủ tài khoản");
  expect((await updateOwner(startAdminSession("super"),form)).error).toBeTruthy();
  expect((await updateOwner(owner,form)).token).toBe(owner);
  expect(adminViewer(another)?.name).toBe("Chủ tài khoản");
  form.set("label","Quản trị TechFest");
  form.set("password","different-password");
  form.set("confirmPassword","different-password");
  form.set("totpSecret","7".repeat(32));
  form.set("currentCode",codeAt(now));
  form.set("newCode",codeAt(now,255));
  expect((await updateOwner(owner,form)).error).toBeTruthy();
  form.set("currentPassword",password);
  form.set("newCode","wrong");
  expect((await updateOwner(owner,form)).error).toBeTruthy();
  form.set("newCode",codeAt(now,255));
  form.set("currentCode","wrong");
  expect((await updateOwner(owner,form)).error).toBeTruthy();
  expect(adminViewer(another)?.name).toBe("Chủ tài khoản");
  form.set("currentCode",codeAt(now));
  const rotated=await updateOwner(owner,form);
  expect(adminViewer(rotated.token)?.name).toBe("Quản trị TechFest");
  expect(adminViewer(another)).toBeUndefined();
  expect(adminViewer(owner)).toBeUndefined();
  expect(await signInWithTotp("ADMIN01","different-password",codeAt(now,255))).toBeUndefined();
  const later=now+30000;
  vi.mocked(Date.now).mockReturnValue(later);
  expect(await signInWithTotp("ADMIN01",password,codeAt(later,255))).toBeUndefined();
  expect(await signInWithTotp("ADMIN01","different-password",codeAt(later))).toBeUndefined();
  expect(adminViewer(await signInWithTotp("ADMIN01","different-password",codeAt(later,255)))?.role).toBe("super");
},30000);

it("recovers staff TOTP once and revokes existing sessions",async()=>{
  const form=new FormData();
  database.exec("INSERT INTO ops_schools VALUES('unit','Unit')");
  for(const [key,value] of Object.entries({operation:"add",scope:"",role:"editor",label:"Ops",username:"recover-test",totpSecret:"A".repeat(32)})) form.set(key,value);
  await createVerifiedStaff(form);
  const token=await signInWithTotp("recover-test",password,codeAt(now));
  expect(adminViewer(token)).toBeDefined();
  vi.mocked(Date.now).mockReturnValue(now+30000);
  form.set("mode","backup");
  form.set("password",password);
  form.set("code",codeAt(now+30000));
  const {backup}=await changeStaffSecurity(token,form);
  expect(backup).toHaveLength(32);
  expect(rows("SELECT digest FROM ops_recovery")[0].digest).not.toBe(backup);
  form.set("mode","recover");
  form.set("backup",backup!);
  form.set("secret","7".repeat(32));
  form.set("newCode","invalid");
  expect((await changeStaffSecurity(undefined,form)).error).toBeTruthy();
  form.set("newCode",codeAt(now+30000,255));
  expect((await changeStaffSecurity(undefined,form)).error).toBeUndefined();
  expect(adminViewer(token)).toBeUndefined();
  form.set("secret","A".repeat(32));
  form.set("newCode",codeAt(now+30000));
  expect((await changeStaffSecurity(undefined,form)).error).toBeTruthy();
  vi.mocked(Date.now).mockReturnValue(now+60000);
  const fresh=await signInWithTotp("recover-test",password,codeAt(now+60000,255));
  expect(adminViewer(fresh)).toBeDefined();
  vi.mocked(Date.now).mockReturnValue(now+90000);
  form.set("mode","password");
  form.set("code",codeAt(now+90000,255));
  form.set("next",password+"2");
  form.set("confirm",password+"2");
  expect((await changeStaffSecurity(fresh,form)).error).toBeUndefined();
  expect(adminViewer(fresh)).toBeUndefined();
  vi.mocked(Date.now).mockReturnValue(now+120000);
  expect(await signInWithTotp("recover-test",password,codeAt(now+120000,255))).toBeUndefined();
  expect(await signInWithTotp("recover-test",password+"2",codeAt(now+120000,255))).toBeTruthy();
},15000);

it("moves an appointment atomically, sends one email and records consultation",async()=>{
  const id=createMentor("An","AI");
  createSlot(id,"09:00","10:00");
  createSlot(id,"10:00","11:00");
  const [a,b]=mentorSlots().map(row=>String(row.id));
  const email="student@example.com";
  expect(reserve(a,email)).toBe(true);
  expect(reserve("missing",email,false,a)).toBe(false);
  expect(mentorSlots()[0].participant).toBe(email);
  expect(reserve(b,email,false,a)).toBe(true);
  expect((await sendBookingMail()).sent).toBe(1);
  expect((await sendBookingMail()).sent).toBe(0);
  const action=new FormData();
  action.set("id",b);action.set("action","confirm");
  expect(manageMentor(admin,action)).toBe(true);
  action.set("action","done");
  expect(manageMentor(admin,action)).toBe(false);
  vi.mocked(Date.now).mockReturnValue(Number(mentorSlots()[1].starts));
  expect(manageMentor(admin,action)).toBe(true);
  expect(mentorSlots()[1].consultation).toBe("done");
});

it("books published activities without a mentor profile and protects assignments", async ()=>{
  const email="student@example.com";
  const site="test-event";
  const day="2027-04-17";
  database.prepare("INSERT INTO ops_sites VALUES(?,?,'Hall',?,1,'published')").run(site,"TechFest",day);
  database.prepare("INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at) VALUES(?,1,?,'Hall',?,1,1)").run(site,"TechFest",day);
  const agenda=JSON.stringify(["09:00","10:00"].map(time=>({day,time,title:"Robotics",location:"Hall A"})));
  database.prepare("INSERT INTO ops_site_editorial VALUES(?,1,?)").run(site,JSON.stringify({agenda}));
  const [a,b]=consultationOptions().filter(o=>o.site===site);
  expect(requestConsultation(email,"forged")).toBe(false);
  expect(requestConsultation(email,a.key)).toBe(true);
  expect(requestConsultation(email,a.key)).toBe(false);
  const id=String(consultationList(email)[0].id);
  expect(assignConsultation({...admin,role:"mentor"},id,0,"Alice",false)).toBe(false);
  expect(assignConsultation(admin,id,0,"Alice",false)).toBe(true);
  expect(assignConsultation(admin,id,0,"Bob",false)).toBe(false);
  expect(consultationList(email)[0].assigned).toBe("Alice");
  expect(requestConsultation(email,b.key,id)).toBe(true);
  expect(consultationList(email)).toHaveLength(1);
  expect(consultationList(email)[0].starts).toBe(b.starts);
  expect((await sendBookingMail()).sent).toBe(1);
  expect(requestConsultation(email,"",String(consultationList(email)[0].id),true)).toBe(true);
  expect(consultationList(email)).toHaveLength(0);
  expect(consultationOptions().filter(o=>o.site===site)).toHaveLength(2);
});

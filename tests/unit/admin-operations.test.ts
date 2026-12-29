import { assignReviewer, assessmentVersions, assessmentVersion, renameOnlineVersion, deleteOnlineVersion } from "../../lib/assessment-store";
import { protectedResource, programPreview, directoryScope } from "../../lib/admin-operations";
import { countVerified } from "../../lib/store";
import { adminViewer, startStaffSession, can, schoolsFor, reportFor, workStaff, workAccessAccounts, workAccessSnapshot, workPrograms, programTasks, workPermissions } from "../../lib/admin-operations";
import { siteSettings } from "../../lib/admin-operations";
import { defaults,campaignActive } from "../../lib/site-options";
import { generateEventReports } from "../../lib/event-reports";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import sharp from "sharp";
import { strToU8, zipSync } from "fflate";
import writeXlsxFile from "write-excel-file/node";
import { assessmentImportColumns, enrolmentImportColumns, legacyEnrolmentColumns } from "../../lib/admin-import-columns";
import { readAssessmentMcq } from "../../lib/assessment-mcq";
import { documentDefinition } from "../../lib/assessment-document";
import { closeExpiredAttempts, assessmentAttemptReview, onlineAssessmentAttempt, persistOnlineAssessment, saveOnlineDefinition, setOnlineState, startOnlineAssessment } from "../../lib/assessment-store";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { unitDetails, viewerRoleLabel, participantActivities, personalQrPayload, revealAssessmentQr, assessmentVisits, libraryFileBytes, libraryFiles, articleCategories, articleCategoryIds, participantPasses, perform, programRegistrationCode, publishedArticle, publishedAssessment, publishedAssessments, publishedCategoryArticles, publishedSites, publishedTracks, publicResults, recordProgramAttendance, recordSharedProgramAttendance, revealProgramQr, rows, submitProgramRegistration, type Module, type Viewer } from "../../lib/admin-operations";
import { programAttendancePayload } from "../../lib/program-attendance-code";
import { reportTable } from "../../lib/admin-reports";
import { readArticleDocument } from "../../lib/article-document";
import { db } from "../../lib/store";

const root: Viewer={id:"root",role:"super",name:"Super Admin",scope:null};
const admin: Viewer = { id: "administrator", name: "Admin", role: "administrator", scope: null };
const judge: Viewer = { id: "judge-a", name: "Judge A", role: "judge", scope: null };
const directory = mkdtempSync(join(tmpdir(), "techfest-admin-test-"));
const globals = globalThis as typeof globalThis & { techfestDb?: ReturnType<typeof db> };
let database: DatabaseSync;
let databaseNumber = 0;

beforeEach(() => {
  vi.stubEnv("TECHFEST_DATABASE_URL", "");
  vi.stubEnv("DATABASE_PATH", join(directory, `${++databaseNumber}.sqlite`));
  database = db() as DatabaseSync;
  rows("SELECT 1");
});

afterEach(() => {
  database.close();
  delete globals.techfestDb;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

afterAll(() => rmSync(directory, { recursive: true }));

function operate(module: Module, operation: string, values: Record<string, string | File> = {}, viewer = admin) {
  const form = new FormData();
  form.set("operation", operation);
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return perform(viewer, module, form, "smtp");
}

it.each(["operations"] as const)("keeps Admin originals protected for %s even with a direct ID", async role=>{
  const manager: Viewer={id:"manager",role,name:"Manager",scope:"school"};
  await operate("schools","school",{label:"Assigned"});
  const school=String(rows("SELECT id FROM ops_schools")[0].id);
  database.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,?,1)").run(manager.id,"manager","Manager","x",role,school);
  manager.scope=school;
  expect(schoolsFor(manager)[0]).toMatchObject({label:"Assigned",editable:0});
  await expect(operate("schools","school-edit",{id:school,label:"Changed"},manager)).rejects.toThrow();
  await operate("events","save",{label:"Private",venue:"Hall",day:"2099-06-03",capacity:"10"});
  const event=String(rows("SELECT id FROM ops_sites")[0].id);
  expect(programPreview(manager,"ngay-hoi",event)).toBeUndefined();
  expect(programPreview(admin,"ngay-hoi",event)?.label).toBe("Private");
  await expect(operate("events","save",{id:event,label:"Changed",venue:"Hall",day:"2099-06-03",capacity:"10"},manager)).rejects.toThrow();
  await operate("events","save",{label:"Own",venue:"Hall",day:"2099-06-03",capacity:"10"},manager);
  const own=String(rows("SELECT id FROM ops_sites WHERE label='Own'")[0].id);
  expect(programPreview(manager,"ngay-hoi",own)?.label).toBe("Own");
  await operate("content","draft",{title:"Admin draft",body:"Private"});
  const article=String(rows("SELECT id FROM ops_content")[0].id);
  for (const staff of [manager,{...manager,role:"editor" as const},{...manager,role:"approver" as const}]) {
    expect(protectedResource(staff,"articles",article)).toBe(true);
    await expect(operate("content","edit",{id:article,title:"Changed",body:"Changed"},staff)).rejects.toThrow();
  }
  addParticipant("user@example.com","0102");
  database.prepare("INSERT INTO ops_school_members(email,school_id) VALUES(?,?)").run("user@example.com",school);
  expect(countVerified("smtp","",directoryScope(manager))).toBe(1);
  database.exec("INSERT INTO ops_audit(recorded,actor,role,action,target) VALUES(1,'administrator','administrator','participants.invite','user@example.com')");
  expect(countVerified("smtp","",directoryScope(manager))).toBe(0);
  const version=saveOnlineDefinition(admin,experienceQuestions[0]);
  expect(assessmentVersions(manager)).toHaveLength(0);
  assignReviewer(admin,version,manager.id);
  expect(assessmentVersions(manager)).toHaveLength(1);
  expect(assessmentVersion(version,manager,true)?.reviewOnly).toBe(true);
  expect(assessmentVersion(version,manager)).toBeUndefined();
  expect(()=>renameOnlineVersion(manager,version,"Changed")).toThrow();
  expect(()=>deleteOnlineVersion(manager,version)).toThrow();
  assignReviewer(admin,version,"");
  expect(assessmentVersion(version,manager,true)).toBeUndefined();
  expect(()=>setOnlineState(manager,version,"published")).toThrow();
});

it("stores document settings and respects the Vietnam opening window", async () => {
  const values = { title: "Lịch đề", track: "career", minutes: "30", attemptLimit: "2", purpose: "Định hướng",
    questions: Array.from({ length: 12 }, (_, i) => `Câu ${i + 1}`).join("\n"),
    opensAt: "2030-01-01T07:00", closesAt: "2030-01-01T08:00", shuffleQuestions: "on" };
  await expect(operate("tests", "bank", { ...values, closesAt: values.opensAt })).rejects.toMatchObject({ field: "closesAt" });
  await operate("tests", "bank", values);
  const [doc] = rows("SELECT id,settings FROM ops_banks");
  expect(JSON.parse(String(doc.settings))).toMatchObject({ minutes: 30, attemptLimit: 2, timed: false, shuffleQuestions: true });
  const id = String(doc.id);
  await operate("tests", "bank-publish", { id });
  const now = vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2029, 11, 31, 23));
  expect(publishedAssessments()).toHaveLength(0);
  now.mockReturnValue(Date.UTC(2030, 0, 1));
  expect(publishedAssessment(id)?.title).toBe(values.title);
  now.mockReturnValue(Date.UTC(2030, 0, 1, 1));
  expect(publishedAssessment(id)).toBeUndefined();
});

it("allows privileged authors to approve their own articles and requires review for other authors", async () => {
  const superAdmin: Viewer = { ...admin, id: "super-a", role: "super" };
  const operator: Viewer = { ...admin, id: "ops-a", role: "operations" };
  const editor: Viewer = { ...admin, id: "editor-a", role: "editor" };
  for (const viewer of [admin, superAdmin, operator, editor]) {
    await operate("content", "draft", { title: viewer.id, body: "Tin nội bộ", articleIntent: "review" }, viewer);
    const id = String(rows("SELECT id FROM ops_content WHERE author=?", viewer.id)[0].id);
    if (viewer === operator || viewer === editor) {
      await expect(operate("content", "draft", { title: "Đăng ngay", body: "Tin nội bộ", articleIntent: "published" }, viewer))
        .rejects.toThrow("chưa có quyền");
      await expect(operate("content", "publish", { id }, admin)).rejects.toThrow("phải được duyệt");
      await expect(operate("content", "approve", { id }, viewer)).rejects.toThrow();
    }
    expect(publishedArticle(id)).toBeUndefined();
    await operate("content", "approve", { id }, viewer === operator || viewer === editor ? admin : viewer);
    expect(rows("SELECT status FROM ops_content WHERE id=?",id)[0].status).toBe("published");
    expect(publishedArticle(id)?.title).toBe(viewer.id);
    expect(rows("SELECT message FROM ops_notifications WHERE recipient=?",viewer.id)[0].message).toContain(viewer.id);
  }
});

it("isolates personal drafts and grants independent moderation to reviewers", async () => {
  const writer: Viewer={...admin,role:"editor",id:"writer"};
  await operate("content","draft",{title:"Bản nháp",body:"Nội dung"},writer);
  const id=String(rows("SELECT id FROM ops_content WHERE author=?",writer.id)[0].id);
  for(const role of ["operations","approver","editor"] as const) {
    const other={...admin,role,id:role};
    await expect(operate("content","edit",{id,title:"Sửa",body:"Khác"},other)).rejects.toThrow();
    await expect(operate("content","review",{id},other)).rejects.toThrow();
    await expect(operate("content","category-add",{categoryName:"Tin"},other)).rejects.toThrow();
    if(role==="operations") expect(reportTable(other,"cap-suat")).toBeDefined();
    else expect(reportTable(other,"cap-suat")).toBeUndefined();
  }
  await operate("content","edit",{id,title:"Bản sửa",body:"Nội dung",articleIntent:"review"},writer);
  expect(publishedArticle(id)).toBeUndefined();
  for(const role of ["operations","editor","judge"] as const) {
    for(const action of ["approve","return","publish"]) {
      await expect(operate("content",action,{id},{...admin,id:role,role})).rejects.toThrow();
    }
  }
  await operate("content","approve",{id},{...admin,id:"reviewer",role:"approver"});
  expect(publishedArticle(id)?.title).toBe("Bản sửa");
});

function addParticipant(email: string, studentId: string, locked = false) {
  database.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,delivery_mode,locked_at)
    VALUES(?,'An','Lê','2000-01-01','+84901234567',?,1,'smtp',?)`).run(email, studentId, locked ? 1 : null);
}

it.each(["administrator", "super"] as const)("lets %s publish new and legacy assessments without a separate review", async role => {
  const author = { ...admin, role, id: role };
  const assessmentFile = new File(["%PDF-1.4\n%%EOF"], "test.pdf");
  await operate("tests", "bank", { title: "Test", track: "digital", assessmentFile }, author);
  const [{ id, status }] = rows("SELECT id,status FROM ops_banks");
  expect(status).toBe("approved");
  expect(publishedAssessment(String(id))).toBeUndefined();
  database.prepare("UPDATE ops_banks SET status='review' WHERE id=?").run(id);
  await operate("tests", "bank-publish", { id: String(id) }, author);
  expect(publishedAssessment(String(id))?.title).toBe("Test");
});

it("imports assessment questions and lists every published assessment of the same type", async () => {
  const author: Viewer = { ...admin, id: "operator", role: "operations" };
  const reviewer: Viewer = { ...admin, id: "assessment-reviewer" };
  const questions = Array.from({ length: 12 }, (_, index) => `Câu hỏi ${index + 1}?`).join("\n");
  const file = new File([questions], "cau-hoi.txt", { type: "text/plain" });
  await operate("tests", "bank", { title: "Bài nghề đầu tiên", track: "career", assessmentFile: file, status: "approved" }, author);
  const first = String(rows("SELECT id FROM ops_banks WHERE version=1")[0].id);
  await expect(operate("tests", "bank-publish", { id: first })).rejects.toThrow("cần được duyệt");
  await expect(operate("tests", "approve", { id: first }, author)).rejects.toThrow("khác người soạn");
  await expect(operate("tests", "bank-publish", { id: first }, author)).rejects.toThrow("cần được duyệt");
  await operate("tests", "approve", { id: first }, reviewer);
  expect(publishedAssessment(first)).toBeUndefined();
  await operate("tests", "bank-publish", { id: first });
  expect(publishedAssessment(first)?.questions).toBe(questions);

  await operate("tests", "bank", { title: "Bài nghề phiên bản mới", track: "career", questions });
  const second = String(rows("SELECT id FROM ops_banks WHERE version=2")[0].id);
  await operate("tests", "bank-publish", { id: second });
  expect(publishedAssessments()).toHaveLength(2);
  expect(publishedAssessments()).toEqual(expect.arrayContaining([{ id: second, title: "Bài nghề phiên bản mới", track: "career" }]));
  expect(publishedAssessment(first)?.questions).toBe(questions);
  await operate("tests", "bank-unpublish", { id: second });
  expect(publishedAssessments()).toEqual([{ id: first, title: "Bài nghề đầu tiên", track: "career" }]);
});

function addEvent() {
  database.exec(`INSERT INTO ops_sites VALUES('site','Ngày hội','Hội trường','2099-06-03',3,'published');
    INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
    VALUES('site',1,'Ngày hội','Hội trường','2099-06-03',3,1);
    INSERT INTO ops_schools VALUES('school','Trường A');
    INSERT INTO ops_groups VALUES('group','site','school',1,'approved');`);
}

async function workbook(columns: readonly string[], values: string[][]) {
  const bytes = await writeXlsxFile([[...columns], ...values].map(row => row.map(value => ({ type: String, value }))))
    .toBuffer();
  return new File([new Uint8Array(bytes)], "mau.xlsx");
}

it.each([["digital", 1], ["digital", 3], ["career", 3], ["career", 20]] as const)(
  "accepts a Word title and %s questions with line breaks (count %i)", async (track, count) => {
    const paragraphs = Array.from({ length: count }, (_, i) =>
      `<w:p><w:r><w:t>Câu ${i + 1}: </w:t></w:r><w:r><w:t>Nội dung ${i + 1}</w:t>` +
      "<w:br/><w:t>A. 3</w:t><w:br/><w:t>B. 4</w:t><w:br/><w:t>C. 5</w:t><w:br/><w:t>D. 6</w:t></w:r></w:p>");
    const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      "<w:p><w:r><w:t>ĐỀ THỬ</w:t></w:r></w:p>" + paragraphs.join("") + "</w:body></w:document>";
    const assessmentFile = new File([new Uint8Array(zipSync({ "word/document.xml": strToU8(xml) }))], "de.docx");
    await operate("tests", "bank", { title: "Bài thử", track, assessmentFile });
    const saved = rows("SELECT questions,status FROM ops_banks")[0];
    expect(saved.status).toBe("approved");
    const items = readAssessmentMcq(String(saved.questions));
    expect(items).toHaveLength(count);
    expect(items?.at(-1)).toEqual({ prompt: `Nội dung ${count}`, options: ["3", "4", "5", "6"] });
  });

it("imports five-line Word questions without inventing an answer key", async () => {
  function upload(last: string, count = 12) {
    const lines = ["Câu hỏi: Chọn A &amp; B?", "A. Một", "B. Hai", "C. Ba", last];
    const body = lines.map(line => "<w:p><w:r><w:t>" + line + "</w:t></w:r></w:p>").join("");
    const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body.repeat(count) + "</w:body></w:document>";
    const file = new File([new Uint8Array(zipSync({ "word/document.xml": strToU8(xml) }))], "de.docx");
    return operate("tests", "bank", { title: "Đề Word", track: "career", assessmentFile: file });
  }
  await expect(upload("C. Bốn")).rejects.toThrow("Câu 1: thiếu hoặc sai lựa chọn D");
  await expect(upload("D. Bốn", 0)).rejects.toThrow("DOCX");
  await expect(upload("D. Bốn", 21)).rejects.toThrow("hơn 20 câu");
  await upload("D. Bốn");
  const questions = readAssessmentMcq(String(rows("SELECT questions FROM ops_banks")[0].questions));
  expect(questions).toHaveLength(12);
  expect(questions?.[0]).toEqual({ prompt: "Chọn A & B?", options: ["Một", "Hai", "Ba", "Bốn"] });
  expect(rows("SELECT answers FROM ops_bank_answer_keys")).toHaveLength(0);
});

it("grades an uploaded DOCX with shuffled options while keeping the key private", async () => {
  const content = "Câu 1: 2 + 2?\nA. 3\nB. 4\nC. 5\nD. 6\nĐáp án: B";
  const body = content.split("\n").map(text => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`).join("");
  const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
  const assessmentFile = new File([new Uint8Array(zipSync({ "word/document.xml": strToU8(xml) }))], "de.docx");
  await operate("tests", "bank", { title: "Bài tính", track: "digital", assessmentFile });
  const [bank] = rows("SELECT b.questions,k.answers FROM ops_banks b JOIN ops_bank_answer_keys k ON k.bank_id=b.id");
  expect(bank.questions).not.toContain("Đáp án");
  const keys = JSON.parse(String(bank.answers));
  expect(keys).toEqual(["B"]);
  const definition = documentDefinition("digital", "Thi thử", content.split("\nĐáp án")[0], keys, 15);
  const version = saveOnlineDefinition(admin, { ...definition, shuffleOptions: true });
  expect(()=>setOnlineState(admin,version,"published")).toThrow("Cần người khác");
  expect(()=>setOnlineState({id:"reviewer",role:"editor"},version,"published")).toThrow("không có quyền");
  assignReviewer(admin,version,"reviewer");
  setOnlineState({id:"reviewer",role:"super"},version,"published");
  const email = "an@example.com";
  addParticipant(email, "0101");
  addEvent();
  database.prepare("UPDATE ops_sites SET day=?").run(new Date(Date.now()+7*3600000).toISOString().slice(0,10));
  database.prepare("INSERT INTO ops_roster VALUES('online','group','site',?,'TF-ONLINE',1)").run(email);
  database.prepare("INSERT INTO ops_event_tests VALUES('site','digital',?)").run(version);
  const attempt = startOnlineAssessment(version, email);
  const question = onlineAssessmentAttempt(attempt, email)!.questions![0];
  const choice = question.options.find(option => option.label === "4")!;
  persistOnlineAssessment(attempt, email, 0, { answers: { [question.id]: [choice.id] }, flags: [], position: 0 }, true);
  expect(assessmentAttemptReview(version, attempt)?.result).toMatchObject({ total: 100, correct: 1 });
  expect(rows("SELECT track,score,source FROM ops_progress WHERE member_id='online'")).toEqual([{track:"digital",score:100,source:"online"}]);
  addParticipant("lost@example.com","0102");
  const lost=startOnlineAssessment(version,"lost@example.com");
  database.prepare("UPDATE ops_assessment_attempts SET deadline_at=? WHERE id=?").run(Date.now()-1,lost);
  expect(closeExpiredAttempts()).toBe(1);
  expect(closeExpiredAttempts()).toBe(0);
  expect(onlineAssessmentAttempt(attempt, email)?.result).toBeUndefined();
});

it("imports Excel questions with four choices and stores the answer key privately", async () => {
  const options = ["Lựa chọn thứ nhất", "Lựa chọn thứ hai", "Lựa chọn thứ ba", "Lựa chọn thứ tư"];
  const data = Array.from({ length: 12 }, (_, i) => [`Câu hỏi ${i + 1}`, ...options, "c"]);
  const wrong = await workbook(assessmentImportColumns, [["Câu hỏi lỗi", ...options, "E"], ...data.slice(1)]);
  await expect(operate("tests", "bank", { title: "Đề lỗi", track: "career", assessmentFile: wrong })).rejects.toThrow("Dòng 2");
  const file = await workbook(assessmentImportColumns, data);
  await operate("tests", "bank", { title: "Đề trắc nghiệm", track: "career", assessmentFile: file });
  const [bank] = rows("SELECT id,questions FROM ops_banks");
  expect(readAssessmentMcq(String(bank.questions))?.[0]).toEqual({ prompt: "Câu hỏi 1", options });
  expect(JSON.parse(String(rows("SELECT answers FROM ops_bank_answer_keys")[0].answers))).toEqual(Array(12).fill("C"));
  const id = String(bank.id);
  await operate("tests", "bank-publish", { id });
  expect(publishedAssessment(id)).not.toHaveProperty("answers");
  await expect(operate("tests", "bank-delete", { id }, { ...admin, role: "operations" })).rejects.toThrow();
  expect(publishedAssessment(id)).toBeDefined();
  await expect(operate("tests", "bank-delete", { id })).resolves.toBe("Đã xóa bài đánh giá.");
  expect(publishedAssessment(id)).toBeUndefined();
  expect(rows("SELECT bank_id FROM ops_bank_answer_keys")).toHaveLength(0);
  await expect(operate("tests", "bank-delete", { id })).rejects.toThrow("không còn tồn tại");
});

it("imports Excel enrolment atomically and preserves leading zeros in student codes", async () => {
  addEvent();
  addParticipant("student@example.com", "00123");
  addParticipant("other@example.com", "00456");
  const invalid = await workbook(legacyEnrolmentColumns, [
    ["1", "Lê An", "00123", "01/01/2000", ""], ["2", "Người chưa đăng ký", "UNKNOWN", "", ""],
  ]);
  await expect(operate("schools", "enrol", { group: "group", studentsFile: invalid })).rejects.toThrow("chưa xác nhận");
  expect(rows("SELECT email FROM ops_roster")).toHaveLength(0);
  const file = await workbook(["Chương trình"], [
    [], [], [], [...enrolmentImportColumns],
    ["1", "Lê An", "01/01/2000", "00123", "0901234567", "student@example.com", ""],
    ["2", "Lê An", "01/01/2000", "00456", "", "other@example.com", "Đoàn A"],
  ]);
  await operate("schools", "enrol", { group: "group", studentsFile: file });
  expect(rows("SELECT email FROM ops_roster ORDER BY email").map(row => row.email)).toEqual(["other@example.com", "student@example.com"]);
});

it("issues one program pass per verified roster email even without a matching student ID", async () => {
  addEvent();
  addParticipant("an@example.com", "001");
  addParticipant("binh@example.com", "");
  addParticipant("other@example.com", "002");
  addParticipant("locked@example.com", "003", true);
  const file = await workbook(["Ngày hội"], [[], [], [], [...enrolmentImportColumns],
    ["1", "An", "", "", "", " An@Example.com ", ""],
    ["2", "Bình", "", "002", "", "binh@example.com", ""],
    ["3", "", "", "002", "", "missing@example.com", ""],
    ["4", "", "", "", "", "locked@example.com", ""],
  ]);
  const submit = () => operate("schools", "enrol", { group: "group", studentsFile: file });
  await expect(submit()).resolves.toContain("Đã cấp 2 suất. Bỏ qua 2");
  const [pass] = participantPasses("an@example.com");
  expect(pass).toMatchObject({ site_id: "site", code: expect.stringMatching(/^TF-[A-F0-9]{18}$/) });
  expect(participantPasses("binh@example.com")[0].code).not.toBe(pass.code);
  expect(participantPasses("other@example.com")).toHaveLength(0);
  expect(participantPasses("locked@example.com")).toHaveLength(0);
  await expect(submit()).rejects.toThrow("Không có suất mới");
  expect(participantPasses("an@example.com")).toEqual([pass]);
  await operate("attendance", "check", { site: "site", code: pass.code! });
  expect(participantPasses("an@example.com")[0].checked_at).toBeGreaterThan(0);
  expect(participantPasses("binh@example.com")[0].checked_at).toBeNull();
});

function addStaff(id: string, role: "mentor" | "judge", scope: string | null, active = true) {
  database.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,?,?)").run(id, id, id, "unused", role, scope, Number(active));
}

function addContest() {
  database.exec(`INSERT INTO ops_tracks VALUES('track','Robot','Thể lệ',1);
    INSERT INTO ops_track_approvals(track_id,author,deadline,approved_at) VALUES('track','organizer',1,1);
    INSERT INTO ops_track_editorial VALUES('track','{}',1);
    INSERT INTO ops_program_endings(track_id,ended_at) VALUES('track',1);`);
}

function addEntry(id: string, result?: number) {
  database.prepare(`INSERT INTO ops_entries(id,track_id,alias,label,submission,status,result)
    VALUES(?,'track',?,?, 'Bài dự thi',?,?)`).run(id, id, id, result === undefined ? "review" : "approved", result ?? null);
}

describe("festival operations", () => {
  it("publishes scheduled festivals and contests at the Vietnam time and supports canceling or replacing the schedule", async () => {
    const at = Date.parse("2099-06-03T08:30:00+07:00");
    const clock = vi.spyOn(Date, "now").mockReturnValue(at - 1);
    try {
      addEvent();
      addContest();
      database.exec(`UPDATE ops_sites SET status='draft';
        UPDATE ops_site_versions SET published_at=NULL;
        DELETE FROM ops_program_endings;
        UPDATE ops_track_approvals SET approved_at=NULL,deadline=${at + 3_600_000};
        UPDATE ops_track_editorial SET published_at=NULL;`);
      const common = { summary: "Tóm tắt", description: "Giới thiệu", organizer: "Ban tổ chức", audience: "Học sinh" };
      database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES('site',1,?)")
        .run(JSON.stringify({ ...common, agenda: "Lịch", participation: "Tham gia" }));
      database.prepare("UPDATE ops_track_editorial SET details=? WHERE track_id='track'")
        .run(JSON.stringify({ ...common, format: "individual", submission: "Nộp bài", rubric: "Tiêu chí", milestones: "Vòng loại" }));
      const schedule = "2099-06-03T08:30";
      await operate("events", "schedule-publication", { id: "site", version: "1", publishAt: schedule });
      await operate("contests", "schedule-publication", { id: "track", publishAt: schedule });
      expect(publishedSites()).toEqual([]);
      expect(publishedTracks()).toEqual([]);
      await operate("contests", "cancel-publication", { id: "track" });
      await expect(operate("contests", "schedule-publication", { id: "track", publishAt: "2099-06-03T10:00" })).rejects.toThrow("trước hạn nộp");
      await operate("contests", "schedule-publication", { id: "track", publishAt: schedule });
      clock.mockReturnValue(at);
      expect(publishedSites().map(item => item.id)).toEqual(["site"]);
      expect(publishedTracks().map(item => item.id)).toEqual(["track"]);
      await expect(operate("events", "cancel-publication", { id: "site", version: "1" })).rejects.toThrow("không còn");
    } finally {
      clock.mockRestore();
    }
  });

  it("gates the shared QR by program visibility and merges walk-in and registered attendance", async () => {
    addEvent();
    const attendee = { email: "an@example.edu.vn", firstName: "An", lastName: "Lê" };
    addParticipant(attendee.email, "SV001");
    database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES('site',1,?)")
      .run(JSON.stringify({ registrationMode: "internal", registrationQuestions: "[]", agenda: "10:00|Trải nghiệm\n08:30|Khai mạc" }));
    const qr = { checkInToken: "a".repeat(48), checkOutToken: "b".repeat(48) };
    database.prepare(`INSERT INTO ops_program_qr(id,site_id,check_in_token,check_out_token)
      VALUES('qr','site',?,?)`).run(qr.checkInToken, qr.checkOutToken);
    expect(() => revealProgramQr(judge, "events", "site")).toThrow();
    const checkIn = () => recordSharedProgramAttendance("check-in", qr.checkInToken, attendee.email, "smtp");
    const checkOut = () => recordSharedProgramAttendance("check-out", qr.checkOutToken, attendee.email, "smtp");
    expect(checkIn).toThrow("chưa được Ban tổ chức công khai");
    database.exec("UPDATE ops_site_versions SET published_at=4102444800000");
    expect(() => revealProgramQr(admin, "events", "site")).toThrow("chưa kết thúc");
    database.exec("UPDATE ops_site_versions SET published_at=1");
    const revealed = revealProgramQr(admin, "events", "site");
    expect(revealed).toMatchObject(qr);
    expect(revealed.activities.map(a => a.title)).toEqual(["Khai mạc", "Trải nghiệm"]);
    expect(revealProgramQr(admin, "events", "site")).toEqual(revealed);
    const visit = (index: number) => recordSharedProgramAttendance("activity", revealed.activities[index].token, attendee.email, "smtp");
    const start = Date.parse("2099-06-03T08:30:00+07:00");
    const clock = vi.spyOn(Date, "now").mockReturnValue(start - 1);
    expect(checkIn).toThrow("Chưa tới thời gian bắt đầu chương trình.");
    expect(checkOut).toThrow("Chưa tới thời gian bắt đầu chương trình.");
    expect(rows("SELECT email FROM ops_program_guest_attendance")).toEqual([]);
    clock.mockReturnValue(start);
    expect(checkOut).toThrow("cần check-in");
    expect(() => recordSharedProgramAttendance("check-out", qr.checkInToken, attendee.email, "smtp")).toThrow("không hợp lệ");
    expect(() => visit(0)).toThrow("check-in");
    const arrival = checkIn();
    expect(() => visit(1)).toThrow("Khai mạc");
    expect(visit(0)).toMatchObject({ repeated: false });
    expect(visit(0)).toMatchObject({ repeated: true });
    expect(visit(1).message).toContain("hoàn thành chương trình");
    expect(participantActivities("events", "site", attendee.email).filter(item => item.scannedAt)).toHaveLength(2);
    const personal = personalQrPayload(attendee.email);
    expect(personal).not.toContain(attendee.email);
    expect(recordProgramAttendance(admin, "events", "site", personal, "in", "smtp").message).toContain("check-in");
    expect(checkIn()).toMatchObject({ repeated: true, time: arrival.time });
    expect(submitProgramRegistration("events", "site", "[]", attendee, new FormData()).ok).toBe(true);
    expect(rows("SELECT email FROM ops_program_guest_attendance")).toEqual([]);
    expect(checkOut()).toMatchObject({ repeated: false, title: "Ngày hội" });
    expect(rows("SELECT checked_in_at,checked_out_at FROM ops_program_attendance")).toEqual([
      { checked_in_at: arrival.time, checked_out_at: expect.any(Number) },
    ]);
    await operate("events", "end", { id: "site" });
    expect(checkOut).toThrow("đã kết thúc");
  });

  it("opens contest attendance at the first dated round, including rounds without a time", () => {
    addContest();
    addParticipant("an@example.edu.vn", "SV001");
    database.exec("DELETE FROM ops_program_endings");
    database.prepare("UPDATE ops_track_editorial SET details=? WHERE track_id='track'").run(JSON.stringify({
      rounds: JSON.stringify([
        { day: "2099-06-04", time: "09:00", title: "Chung kết" },
        { day: "2099-06-03", time: "", title: "Vòng loại" },
      ]),
      registrationOpen: "2099-06-01T08:00",
    }));
    const qr = revealProgramQr(admin, "contests", "track");
    const start = Date.parse("2099-06-03T00:00:00+07:00");
    const clock = vi.spyOn(Date, "now").mockReturnValue(start - 1);
    const checkIn = () => recordSharedProgramAttendance("check-in", qr.checkInToken, "an@example.edu.vn", "smtp");
    expect(checkIn).toThrow("Chưa tới thời gian bắt đầu chương trình.");
    clock.mockReturnValue(start);
    expect(checkIn()).toMatchObject({ time: start, title: "Robot" });
    const scan = (index: number) => recordSharedProgramAttendance("activity", qr.activities[index].token, "an@example.edu.vn", "smtp");
    expect(scan(0).message).toContain("Chung kết");
    recordSharedProgramAttendance("check-out", qr.checkOutToken, "an@example.edu.vn", "smtp");
    expect(() => scan(1)).toThrow("check-out");
  });

  it("records assessment attendance once without changing scores", () => {
    addParticipant("an@example.edu.vn", "SV001");
    database.exec(`INSERT INTO ops_banks(id,track,version,title,questions,author,status,published_at)
      VALUES('quiz','digital',1,'Số','[]','admin','approved',1)`);
    const token = revealAssessmentQr(admin, "quiz");
    const scan = () => recordSharedProgramAttendance("activity", token, "an@example.edu.vn", "smtp");
    expect(scan().repeated).toBe(false);
    expect(scan().repeated).toBe(true);
    expect(assessmentVisits("an@example.edu.vn")).toHaveLength(1);
    database.exec("UPDATE ops_banks SET published_at=NULL");
    expect(scan).toThrow("đã đóng");
    database.exec(`INSERT INTO ops_assessment_versions(id,family,version,title,track,definition,state,author,created_at,published_at)
      VALUES('web','web',1,'Trực tuyến','digital','{}','published','admin',1,1)`);
    const onlineToken = revealAssessmentQr(admin, "web", true);
    expect(recordSharedProgramAttendance("activity", onlineToken, "an@example.edu.vn", "smtp").title).toBe("Trực tuyến");
    expect(assessmentVisits("an@example.edu.vn")).toHaveLength(2);
    expect(rows("SELECT id FROM ops_assessment_attempts")).toHaveLength(0);
  });

  it("records the new form version after publication and preserves existing responses", () => {
    addEvent();
    const first = { email: "an@example.edu.vn", firstName: "An", lastName: "Lê" };
    const second = { email: "binh@example.edu.vn", firstName: "Bình", lastName: "Lê" };
    addParticipant(first.email, "SV001");
    addParticipant(second.email, "SV002");
    database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES('site',1,?)")
      .run(JSON.stringify({ registrationMode: "internal", registrationQuestions: "[]" }));
    expect(submitProgramRegistration("events", "site", "[]", first, new FormData()).ok).toBe(true);
    const original = rows("SELECT email,answers,form_version FROM ops_program_registrations")[0];

    database.exec(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
      VALUES('site',2,'Ngày hội','Hội trường','2099-06-03',3,2)`);
    const questions = JSON.stringify([{ label: "Chọn ca", type: "text", required: true }]);
    database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES('site',2,?)")
      .run(JSON.stringify({ registrationMode: "internal", registrationQuestions: questions }));
    expect(submitProgramRegistration("events", "site", "[]", second, new FormData()).ok).toBe(false);
    const response = new FormData();
    response.set("answer-0", "Buổi sáng");
    expect(submitProgramRegistration("events", "site", questions, second, response).ok).toBe(true);
    const registrations = rows("SELECT email,answers,form_version FROM ops_program_registrations ORDER BY email");
    expect(registrations[0]).toEqual(original);
    expect(registrations[1]).toMatchObject({ email: second.email, form_version: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(registrations[1].form_version).not.toBe(original.form_version);
  });

  it("records entry and exit once for a personal program QR and preserves the existing pass check-in", async () => {
    addEvent();
    database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES('site',1,?)")
      .run(JSON.stringify({ registrationMode: "internal", registrationQuestions: "[]" }));
    const first = { email: "an@example.edu.vn", firstName: "An", lastName: "Lê" };
    const second = { email: "binh@example.edu.vn", firstName: "Bình", lastName: "Lê" };
    addParticipant(first.email, "SV001");
    addParticipant(second.email, "SV002");
    for (const applicant of [first, second]) {
      expect(submitProgramRegistration("events", "site", "[]", applicant, new FormData()).ok).toBe(true);
    }
    const versions = rows("SELECT DISTINCT form_version FROM ops_program_registrations");
    expect(versions).toEqual([{ form_version: expect.stringMatching(/^[a-f0-9]{64}$/) }]);
    const code = programRegistrationCode("events", "site", first.email)!;
    expect(code).toMatch(/^[a-f0-9]{32}$/);
    expect(programRegistrationCode("events", "site", second.email)).not.toBe(code);
    expect(submitProgramRegistration("events", "site", "[]", first, new FormData()).ok).toBe(true);
    expect(programRegistrationCode("events", "site", first.email)).toBe(code);
    expect(rows("SELECT DISTINCT form_version FROM ops_program_registrations")).toEqual(versions);
    const checkin: Viewer = { id: "staff", name: "Check-in", role: "checkin", scope: "school" };
    await operate("schools", "enrol", { group: "group", students: "SV001" });
    const payload = programAttendancePayload(code);
    expect(() => recordProgramAttendance({ ...checkin, scope: "another-site" }, "events", "site", payload, "in", "smtp")).toThrow("không có quyền");
    expect(() => recordProgramAttendance(judge, "events", "site", payload, "in", "smtp")).toThrow("không có quyền");
    const start = Date.parse("2099-06-03T00:00:00+07:00");
    const clock = vi.spyOn(Date, "now").mockReturnValue(start - 1);
    expect(() => recordProgramAttendance(checkin, "events", "site", payload, "in", "smtp")).toThrow("Chưa tới thời gian bắt đầu chương trình.");
    expect(() => recordProgramAttendance(checkin, "events", "site", payload, "out", "smtp")).toThrow("Chưa tới thời gian bắt đầu chương trình.");
    expect(rows("SELECT registration_code FROM ops_program_attendance")).toEqual([]);
    clock.mockReturnValue(start);
    expect(() => recordProgramAttendance(checkin, "events", "site", payload, "out", "smtp")).toThrow("chưa check-in");
    const arrival = recordProgramAttendance(checkin, "events", "site", payload, "in", "smtp");
    expect(arrival.message).toBe("Lê An đã check-in.");
    expect(participantPasses(first.email)[0].checked_at).toBe(arrival.time);
    const departure = recordProgramAttendance(checkin, "events", "site", payload, "out", "smtp");
    expect(departure.message).toBe("Lê An đã check-out.");
    expect(recordProgramAttendance(checkin, "events", "site", payload, "out", "smtp").time).toBe(departure.time);
    expect(recordProgramAttendance(checkin, "events", "site", payload, "in", "smtp").time).toBe(arrival.time);
    expect(rows("SELECT checked_in_at,checked_out_at FROM ops_program_attendance")).toEqual([
      { checked_in_at: arrival.time, checked_out_at: departure.time },
    ]);
    database.prepare("INSERT INTO ops_removed_sites VALUES('site')").run();
    expect(() => recordProgramAttendance(admin, "events", "site", payload, "out", "smtp")).toThrow("không còn khả dụng");
  });
  it("cancels a removed event pass, hides its code and retains the pass history", async () => {
    addEvent();
    addParticipant("an@example.edu.vn", "SV001");
    await operate("schools", "enrol", { group: "group", students: "SV001" });
    const [pass] = participantPasses("an@example.edu.vn");
    expect(pass).toMatchObject({ cancelled: 0, code: expect.stringMatching(/^TF-/) });
    await operate("events", "delete", { id: "site" });
    expect(participantPasses("an@example.edu.vn")).toEqual([
      expect.objectContaining({ id: pass.id, cancelled: 1, code: null, checked_at: null }),
    ]);
    await expect(operate("attendance", "check", { site: "site", code: pass.code! })).rejects.toThrow("Mã tham gia không hợp lệ");
    expect(rows("SELECT checked_at FROM ops_roster")).toEqual([{ checked_at: null }]);
  });

  it("uses an issued pass for entry and exit in the program attendance workflow", async () => {
    addEvent();
    addParticipant("an@example.edu.vn", "SV001");
    await operate("schools", "enrol", { group: "group", students: "SV001" });
    const [pass] = participantPasses("an@example.edu.vn");
    const code = pass.code!.toLowerCase();
    const start = Date.parse("2099-06-03T00:00:00+07:00");
    const clock = vi.spyOn(Date, "now").mockReturnValue(start);

    expect(() => recordProgramAttendance(admin, "events", "site", code, "out", "smtp")).toThrow("chưa check-in");
    const entry = recordProgramAttendance(admin, "events", "site", code, "in", "smtp");
    clock.mockReturnValue(start + 60_000);
    const exit = recordProgramAttendance(admin, "events", "site", code, "out", "smtp");
    expect(participantPasses("an@example.edu.vn")[0]).toMatchObject({ checked_at: entry.time, checked_out_at: exit.time });
    expect(recordProgramAttendance(admin, "events", "site", code, "out", "smtp").time).toBe(exit.time);
    expect(recordProgramAttendance(admin, "events", "site", code, "in", "smtp").time).toBe(entry.time);
  });

  it("rejects locked participants on both lookup paths and rolls back the whole list", async () => {
    addEvent();
    addParticipant("an@example.edu.vn", "SV001");
    addParticipant("binh@example.edu.vn", "SV002", true);
    addParticipant("chi@example.edu.vn", "", true);
    await expect(operate("schools", "enrol", { group: "group", students: "SV001 SV002" })).rejects.toThrow("đang bị khóa");
    expect(rows("SELECT * FROM ops_roster")).toHaveLength(0);
    expect(rows("SELECT * FROM ops_school_members")).toHaveLength(0);
    await expect(operate("schools", "enrol", { group: "group", students: "chi@example.edu.vn" })).rejects.toThrow("đang bị khóa");
  });

  it("uses the site capacity and suspends an existing code while its account is locked", async () => {
    addEvent();
    for (const id of ["A", "B", "C", "D"]) addParticipant(`${id.toLowerCase()}@example.edu.vn`, id);
    await operate("schools", "enrol", { group: "group", students: "A B C" });
    expect(rows("SELECT * FROM ops_roster")).toHaveLength(3);
    await expect(operate("schools", "enrol", { group: "group", students: "D" })).rejects.toThrow("không còn đủ sức chứa");
    const [{ code }] = participantPasses("a@example.edu.vn");
    await operate("participants", "lock", { id: "a@example.edu.vn" });
    await expect(operate("attendance", "check", { site: "site", code: code! })).rejects.toThrow("Mã tham gia không hợp lệ");
    await operate("participants", "unlock", { id: "a@example.edu.vn" });
    await operate("attendance", "check", { site: "site", code: code! });
    expect(participantPasses("a@example.edu.vn")[0].checked_at).toBeGreaterThan(0);
  });

  it("registers a delegation without an expected headcount and checks in only at its own event", async () => {
    addEvent();
    database.exec(`INSERT INTO ops_schools VALUES('another-school','Trường B');
      INSERT INTO ops_sites VALUES('another-site','Ngày hội B','Hội trường','2099-06-04',3,'draft');`);
    addParticipant("an@example.edu.vn", "SV001");
    await operate("schools", "group", {
      site: "site", school: "another-school", contact: "Lê An", email: "an@example.edu.vn",
    });
    const [group] = rows("SELECT id,status FROM ops_groups WHERE school_id='another-school'");
    expect(group.status).toBe("pending");
    expect(rows("SELECT contact_name,contact_email FROM ops_group_details WHERE group_id=?", group.id)).toEqual([
      { contact_name: "Lê An", contact_email: "an@example.edu.vn" },
    ]);
    await operate("schools", "approve", { id: String(group.id) });
    await operate("schools", "enrol", { group: String(group.id), students: "SV001" });
    const [{ code }] = participantPasses("an@example.edu.vn");
    await expect(operate("attendance", "check", { site: "another-site", code: code! })).rejects.toThrow("Mã tham gia không hợp lệ");
    expect(rows("SELECT checked_at FROM ops_roster")).toEqual([{ checked_at: null }]);
    await operate("attendance", "check", { site: "site", code: code! });
    expect(participantPasses("an@example.edu.vn")[0].checked_at).toBeGreaterThan(0);
  });

  it("deletes an unused delegation so its school can register again and preserves issued passes", async () => {
    addEvent();
    database.exec("INSERT INTO ops_group_details(group_id,contact_name) VALUES('group','Lê An')");
    const schoolViewer: Viewer = { id: "school-staff", name: "Trường A", role: "school", scope: "school" };
    await expect(operate("schools", "delete", { id: "group" }, schoolViewer)).rejects.toThrow();
    await expect(operate("schools", "delete", { id: "group" })).resolves.toBe("Đã xóa đoàn.");
    expect(rows("SELECT group_id FROM ops_group_details")).toHaveLength(0);
    expect(rows("SELECT id FROM ops_groups")).toHaveLength(0);
    await operate("schools", "group", { site: "site", school: "school", contact: "Lê An", email: "an@example.edu.vn" });
    const id = String(rows("SELECT id FROM ops_groups")[0].id);
    expect(id).not.toBe("group");
    await operate("schools", "approve", { id });
    addParticipant("an@example.edu.vn", "SV001");
    await operate("schools", "enrol", { group: id, students: "SV001" });
    await expect(operate("schools", "delete", { id })).rejects.toThrow("Đoàn đã cấp suất tham gia");
    expect(participantPasses("an@example.edu.vn")).toHaveLength(1);
  });

  it("renames a school without changing its delegation and deletes it after its delegation is removed", async () => {
    addEvent();
    const schoolViewer: Viewer = { id: "school-staff", name: "Trường A", role: "school", scope: "school" };
    await expect(operate("schools", "school-edit", { id: "school", label: "Trường B" }, schoolViewer)).rejects.toThrow("không có quyền");
    await expect(operate("schools", "school-delete", { id: "school" }, schoolViewer)).rejects.toThrow("không có quyền");
    await operate("schools", "school-edit", { id: "school", label: "Trường B" });
    expect(rows("SELECT school_id FROM ops_groups WHERE id='group'")).toEqual([{ school_id: "school" }]);
    expect(rows("SELECT label FROM ops_schools WHERE id='school'")).toEqual([{ label: "Trường B" }]);
    await expect(operate("schools", "school-delete", { id: "school" }, root)).rejects.toThrow("còn đoàn đã đăng ký");
    await operate("schools", "delete", { id: "group" });
    await expect(operate("schools", "school-delete", { id: "school" })).rejects.toThrow("không có quyền");
    await expect(operate("schools", "school-delete", { id: "school" }, root)).resolves.toBe("Đã xóa trường hoặc đơn vị.");
    expect(rows("SELECT id FROM ops_schools")).toHaveLength(0);
  });
});

describe("contest scoring", () => {
  it("blocks assignment, removal, scoring, approval and publication for a removed track", async () => {
    addContest();
    addEntry("review");
    addEntry("approved", 80);
    addStaff(judge.id, "judge", null);
    await operate("contests", "assign", { entry: "review", judge: judge.id });
    await operate("contests", "delete", { id: "track" });
    await expect(operate("contests", "assign", { entry: "review", judge: judge.id })).rejects.toThrow("đã bị xóa");
    await expect(operate("contests", "unassign", { entry: "review", judge: judge.id })).rejects.toThrow("đã bị xóa");
    await expect(operate("contests", "mark", { entry: "review", score: "85" }, judge)).rejects.toThrow("đã bị xóa");
    await expect(operate("contests", "approve", { entry: "review" })).rejects.toThrow("đã bị xóa");
    await expect(operate("contests", "publish", { entry: "approved" })).rejects.toThrow("đã bị xóa");
  });

  it("lets staff remove an unscored assignment after closing submissions and retains a scored assignment", async () => {
    addContest();
    addEntry("entry");
    addStaff(judge.id, "judge", null);
    addStaff("judge-b", "judge", null);
    await operate("contests", "assign", { entry: "entry", judge: judge.id });
    await operate("contests", "assign", { entry: "entry", judge: "judge-b" });
    await operate("contests","mark-draft",{entry:"entry",score:"80",feedback:"Điểm nháp"},judge);
    expect(rows("SELECT * FROM ops_marks")).toHaveLength(0);
    await expect(operate("contests","mark",{entry:"entry",score:"85"},{...judge,revoked:["grade"]})).rejects.toThrow();
    await operate("contests", "mark", { entry: "entry", score: "85" }, judge);
    await expect(operate("contests","mark",{entry:"entry",score:"90"},judge)).rejects.toThrow("khóa");
    await operate("staff", "disable", { id: "judge-b" },root);
    await expect(operate("contests", "approve", { entry: "entry" })).rejects.toThrow("Cần đủ điểm");
    await expect(operate("contests", "unassign", { entry: "entry", judge: judge.id })).rejects.toThrow("chưa có điểm");
    await operate("contests", "unassign", { entry: "entry", judge: "judge-b" });
    await operate("contests", "approve", { entry: "entry" });
    await operate("contests", "publish", { entry: "entry" });
    expect(publicResults()).toMatchObject([{ alias: "entry", result: 85, provisional: 0 }]);
    expect(rows("SELECT action,target FROM ops_audit WHERE action='contests.unassign'")).toEqual([
      { action: "contests.unassign", target: JSON.stringify({ entry: "entry", judge: "judge-b" }) },
    ]);
  });

  it("labels partial rankings and enforces the manually allocated finalist quota", async () => {
    addContest();
    addEntry("A", 90);
    addEntry("B", 95);
    await operate("contests", "publish", { entry: "A", finalist: "on" });
    expect(publicResults()).toMatchObject([{ alias: "A", rank: 1, provisional: 1 }]);
    await expect(operate("contests", "publish", { entry: "B", finalist: "on" })).rejects.toThrow("hết suất chung kết");
    await operate("contests", "publish", { entry: "B" });
    expect(publicResults()).toMatchObject([{ alias: "B", rank: 1, provisional: 0 }, { alias: "A", rank: 2, provisional: 0 }]);
  });
});

it("hands an unpublished profile to an active mentor in scope and audits the handover", async () => {
  addEvent();
  addParticipant("an@example.edu.vn", "SV001");
  database.exec(`INSERT INTO ops_roster VALUES('member','group','site','an@example.edu.vn','TF-TEST',1);
    INSERT INTO ops_progress VALUES('member','digital','done','device',85),('member','career','done','device',NULL);
    INSERT INTO ops_profiles VALUES('member','Bản nháp','old-mentor',NULL);
    INSERT INTO ops_zones VALUES('zone','Zone','site'); INSERT INTO ops_zone_sites VALUES('zone','site');`);
  addStaff("old-mentor", "mentor", "site", false);
  addStaff("new-mentor", "mentor", "school");
  addStaff("other-mentor", "mentor", "another-site");
  const mentor: Viewer = { id: "new-mentor", name: "Mentor", role: "mentor", scope: "school" };
  const transfer = { id: "member", editor: "old-mentor" };
  await expect(operate("tests", "profile-transfer", { ...transfer, mentor: "other-mentor" })).rejects.toThrow("có quyền tại điểm");
  await expect(operate("tests", "profile-transfer", { ...transfer, mentor: mentor.id }, mentor)).rejects.toThrow("không có quyền");
  await operate("tests", "profile-transfer", { ...transfer, mentor: mentor.id });
  await expect(operate("tests", "profile-transfer", { ...transfer, mentor: mentor.id })).rejects.toThrow("đã thay đổi");
  await expect(operate("tests", "profile", { member: "member", summary: "Ghi đè" })).rejects.toThrow("Chỉ người phụ trách");
  await operate("tests", "profile", { member: "member", summary: "Đã hoàn thiện" }, mentor);
  await operate("tests", "release", { id: "member" });
  expect(participantPasses("an@example.edu.vn")[0].summary).toBe("Đã hoàn thiện");
  expect(rows("SELECT target FROM ops_audit WHERE action='tests.profile-transfer'")).toEqual([
    { target: JSON.stringify({ member: "member", from: "old-mentor", to: "new-mentor" }) },
  ]);
  await expect(operate("tests", "profile-transfer", { id: "member", editor: mentor.id, mentor: "other-mentor" })).rejects.toThrow("chưa phát hành");
});

it("creates distinct QR codes on save and preserves identity when a schedule is edited", async () => {
  const event = { label: "Ngày hội", venue: "Hội trường", day: "2099-06-03", capacity: "10" };
  await operate("events", "save", { ...event, agenda: "09:00|Cụm B\n08:00|Cụm A" });
  const [saved] = rows("SELECT site_id,details FROM ops_site_editorial");
  const items = JSON.parse(JSON.parse(String(saved.details)).agenda);
  const original = rows("SELECT activity_id,token FROM ops_activity_qr ORDER BY activity_id");
  expect(original).toHaveLength(2);
  expect(original[0].token).not.toEqual(original[1].token);
  items[0].title = "Khu A";
  items[0].time = "10:00";
  await operate("events", "save", { ...event, id: String(saved.site_id), agenda: JSON.stringify(items) });
  expect(rows("SELECT activity_id,token FROM ops_activity_qr ORDER BY activity_id")).toEqual(original);
  database.exec("UPDATE ops_site_versions SET published_at=1");
  const qr = revealProgramQr(admin, "events", String(saved.site_id));
  expect(qr.activities.map(a => a.title)).toEqual(["Cụm B", "Khu A"]);
  expect(qr.activities[1].token).toEqual(original.find(row => row.activity_id === items[0].activityId)?.token);
});

describe("program covers", () => {
  const event = { label: "Ngày hội", venue: "Hội trường", day: "2099-06-03", capacity: "10", coverAlt: "Ảnh ngày hội" };
  const contest = { title: "Robot", deadline: "2099-06-03T13:30", quota: "2", coverAlt: "Ảnh cuộc thi" };

  async function png() {
    const bytes = await sharp({ create: { width: 20, height: 10, channels: 3, background: "blue" } }).png().toBuffer();
    return new File([new Uint8Array(bytes)], "cover.png", { type: "image/png" });
  }

  it("rejects unreadable uploads with a matching signature", async () => {
    const invalid = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], "cover.png", { type: "image/png" });
    await expect(operate("events", "save", { ...event, coverFile: invalid })).rejects.toMatchObject({ field: "coverFile" });
    expect(rows("SELECT id FROM ops_program_images")).toHaveLength(0);
    expect(rows("SELECT id FROM ops_sites")).toHaveLength(0);
  });

  it("stores decoded WebP, reclaims unreferenced covers and keeps older event versions", async () => {
    const coverFile = await png();
    await operate("events", "save", { ...event, coverFile });
    const [{ id: site }] = rows("SELECT id FROM ops_sites");
    const [{ id: historical }] = rows("SELECT id FROM ops_program_images");
    await operate("events", "save", { ...event, id: String(site), removeCover: "on" });
    await operate("contests", "track", { ...contest, coverFile });
    const [{ id: track }] = rows("SELECT id FROM ops_tracks");
    const [{ id: replaced }] = rows("SELECT id FROM ops_program_images WHERE id<>?", historical);
    await operate("contests", "track-edit", { ...contest, id: String(track), coverFile });
    const images = database.prepare("SELECT id,mime,content FROM ops_program_images").all();
    expect(images).toHaveLength(2);
    expect(images.map(image=>image.id)).toContain(historical);
    expect(images.map(image=>image.id)).not.toContain(replaced);
    for (const image of images) {
      expect(image.mime).toBe("image/webp");
      expect(await sharp(image.content as Uint8Array).metadata()).toMatchObject({ format: "webp", width: 20, height: 10 });
    }
  });

  it("locks a published event against edits and publishing an older draft, while allowing deletion", async () => {
    addEvent();
    await expect(operate("events", "save", { id: "site" })).rejects.toThrow("đã được công khai");

    database.exec(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,author,saved_at)
      VALUES('site',2,'Bản nháp cũ','Địa điểm mới','2099-06-04',3,'administrator',2);
      INSERT INTO ops_site_editorial(site_id,version,details) VALUES('site',2,'{}');
      UPDATE ops_sites SET status='draft' WHERE id='site';`);
    for (const operation of ["submit", "approve", "publish"]) {
      await expect(operate("events", operation, { id: "site", version: "2" })).rejects.toThrow("đã được công khai");
    }

    await operate("events", "delete", { id: "site" });
    expect(rows("SELECT site_id FROM ops_removed_sites")).toEqual([{ site_id: "site" }]);
  });

  it("locks a published contest against edits while allowing deletion", async () => {
    database.exec(`INSERT INTO ops_tracks VALUES('track','Robot','Thể lệ',1);
      INSERT INTO ops_track_approvals(track_id,author,deadline,approved_at) VALUES('track','organizer',4070908800000,1);
      INSERT INTO ops_track_editorial(track_id,details,published_at) VALUES('track','{}',1);`);

    await expect(operate("contests", "track-edit", {
      id: "track", title: "Cuộc thi mới", rules: "Thể lệ mới", deadline: "2099-06-03T13:30", quota: "2",
    })).rejects.toThrow("đã được công khai");
    expect(rows("SELECT title FROM ops_tracks")).toEqual([{ title: "Robot" }]);

    await operate("contests", "delete", { id: "track" });
    expect(rows("SELECT track_id FROM ops_removed_tracks")).toEqual([{ track_id: "track" }]);
  });
});

describe("articles", () => {
  const article = {
    title: "Lịch TechFest",
    bodyFormat: "rich",
    body: JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [
      { type: "text", text: "Lịch công bố", marks: [{ type: "bold" }] },
    ] }] }),
  };

  it("preserves legacy WebP files and rejects partial batches or unauthorized edits", async () => {
    const id = "00000000-0000-0000-0000-000000000001";
    const bytes = await sharp({ create: { width: 5, height: 5, channels: 3, background: "blue" } }).webp().toBuffer();
    database.prepare("INSERT INTO ops_media_library(id,name,author,created_at,content) VALUES(?,?,?,?,?)")
      .run(id, "legacy.png", admin.id, Date.now(), bytes);
    expect(libraryFiles()[0]).toMatchObject({ id, format: "WEBP", resource: false, mime: "image/webp" });
    const editor: Viewer = { ...admin, id: "editor", role: "editor" };
    await expect(operate("content", "media-edit", { id, name: "new" }, editor)).rejects.toThrow();
    await operate("content", "media-edit", { id, name: "new", resource: "on" });
    expect(libraryFiles(true)[0]).toMatchObject({ id, name: "new", format: "WEBP" });
    expect(Buffer.from(libraryFileBytes(id, 0, bytes.length)!)).toEqual(bytes);
    const form = new FormData();
    form.set("operation", "media-upload");
    form.append("mediaFile", new File(["%PDF-1.4"], "valid.pdf"));
    form.append("mediaFile", new File(["invalid"], "invalid.mp4"));
    await expect(perform(admin, "content", form, "smtp")).rejects.toMatchObject({ field: "mediaFile" });
    expect(libraryFiles()).toHaveLength(1);
    await operate("content", "media-delete", { id });
    expect(rows("SELECT media_id FROM ops_media_details")).toHaveLength(0);
  });

  it("keeps library images in article content and rejects invalid uploads", async () => {
    const editor: Viewer = { ...admin, id: "editor", role: "editor" };
    const upload = (bytes: Uint8Array<ArrayBuffer>) => operate("content", "media-upload", {
      mediaFile: new File([bytes], "test.png", { type: "image/png" }),
    }, editor);
    await expect(upload(new Uint8Array([1, 2]))).rejects.toMatchObject({ field: "mediaFile" });
    await upload(new Uint8Array(await sharp({ create: { width: 5, height: 5, channels: 3, background: "blue" } }).png().toBuffer()));
    const [image] = libraryFiles();
    expect((await sharp(libraryFileBytes(image.id, 0, image.size)).metadata()).format).toBe("png");
    const src = "/media-bai-viet/thu-vien/" + image.id;
    const doc = JSON.parse(article.body);
    doc.content.push({ type: "image", attrs: { src, alt: "Ảnh" } });
    await operate("content", "draft", { ...article, body: JSON.stringify(doc) }, editor);
    expect(rows("SELECT body FROM ops_content")[0].body).toContain(src);
  });

  it("keeps page categories out of the news directory", async () => {
    expect(articleCategories()).toEqual([]);
    for (const categoryName of ["Trang chủ", "GIỚI THIỆU", "Ngày hội", "Cuộc thi", "Đánh giá năng lực", "Hướng dẫn", "Trường học"]) {
      await expect(operate("content", "category-add", { categoryName })).rejects.toThrow("không còn sử dụng");
    }
    await operate("content", "category-add", { categoryName: "Bản tin" });
    expect(articleCategories().map(item => item.name)).toEqual(["Bản tin"]);
  });

  it("publishes a formatted article in several categories and retains it when one category is deleted", async () => {
    await operate("content","category-add",{ categoryName: "Bản tin" });
    await expect(operate("content","category-add",{ categoryName: "BẢN TIN" })).rejects.toThrow("UNIQUE");
    await operate("content","category-add",{ categoryName: "Thông báo" });
    const categories = ["Bản tin", "Thông báo"].map(name => articleCategories().find(item => item.name === name)!);
    // The editor uses repeated inputs named category.
    const form = new FormData();
    form.set("operation","draft");
    for (const [name,value] of Object.entries(article)) form.set(name,value);
    for (const { id } of categories) form.append("category",id);
    await perform(admin,"content",form,"smtp");
    const [{ id }] = rows("SELECT id FROM ops_content");
    expect(publishedArticle(String(id))).toBeUndefined();
    expect(publishedCategoryArticles(categories[0].id)).toEqual([]);
    await operate("content","publish",{ id: String(id) });
    expect(readArticleDocument(String(publishedArticle(String(id))?.body)).content?.[0].content?.[0]).toMatchObject({ text: "Lịch công bố", marks: [{ type: "bold" }] });
    expect(articleCategoryIds([String(id)]).get(String(id))).toEqual(expect.arrayContaining(categories.map(item=>item.id)));
    expect(publishedCategoryArticles(categories[0].id)).toEqual([
      expect.objectContaining({ id: String(id), title: article.title }),
    ]);
    await operate("content","category-delete",{ id: categories[0].id });
    expect(articleCategoryIds([String(id)]).get(String(id))).toEqual([categories[1].id]);
    expect(publishedArticle(String(id))).toBeDefined();
    await expect(operate("content", "edit", { ...article, id: String(id), title: "Bài đã sửa" }))
      .rejects.toThrow("đã công khai");
    expect(rows("SELECT title FROM ops_content WHERE id=?", id)).toEqual([{ title: article.title }]);
    await operate("content", "archive", { id: String(id) });
    await expect(operate("content", "edit", { ...article, id: String(id), title: "Bài đã sửa" }))
      .rejects.toThrow("đã công khai");
    await operate("content","delete",{ id: String(id) });
    expect(publishedArticle(String(id))).toBeUndefined();
    expect(rows("SELECT * FROM ops_article_category_links")).toHaveLength(0);
  });

  it("rejects an unsafe inline image without saving the draft", async () => {
    const document = JSON.parse(article.body);
    document.content.push({ type: "image", attrs: { src: "http://example.test/photo.png", alt: "Ảnh" } });
    await expect(operate("content","draft",{ ...article, body: JSON.stringify(document) })).rejects.toMatchObject({ field: "body" });
    expect(rows("SELECT id FROM ops_content")).toHaveLength(0);
  });
});

it("exports separate datasets for each assessment and protects student support records", async () => {
  addEvent();
  addParticipant("an@example.edu.vn", "SV001");
  database.exec(`INSERT INTO ops_roster VALUES('member','group','site','an@example.edu.vn','TF-TEST',1);
    INSERT INTO ops_progress VALUES('member','digital','done','paper',85);`);
  expect(reportTable(admin,"cap-suat")?.records[0].slice(3)).toEqual([1]);
  expect(reportTable(admin,"bai-so")?.records[0].slice(3)).toEqual([1,1,0,1]);
  expect(reportTable(admin,"bai-nghe")?.records[0].slice(3)).toEqual([1,0,1,0]);
  expect(reportTable(admin,"ho-tro")?.records[0][0]).toBe("TF-TEST");
  const school:Viewer={id:"school-a",name:"Trường A",role:"school",scope:"school"};
  expect(reportTable(school,"ho-tro")?.records[0][0]).toBe("TF-TEST");
  expect(reportTable({...school,scope:"other"},"ho-tro")?.records).toEqual([]);
  expect(reportTable({...school,scope:allScope},"ho-tro")?.records).toEqual([]);
  expect(reportTable(school,"cap-suat")?.records).toHaveLength(1);
  expect(reportTable({...school,scope:"other"},"cap-suat")?.records).toHaveLength(0);
  expect(reportTable({ id: "audit", name: "Audit", role: "auditor", scope: null },"ho-tro")).toBeUndefined();
});

import { configure,register,submit,upload,evidence,history,grade,mine,reviews,taskById } from "../../lib/experience";
import { listPeople,missingRoster } from "../../lib/experience-list";
import { allScope } from "../../lib/admin-scope";
const fields=(data:Record<string,string>)=>{
  const f=new FormData();
  for(const [k,value] of Object.entries(data))f.set(k,value);
  return f;
};
it("keeps experience revisions private, rejects stale scores and publishes only finalized marks",async()=>{
  const email="xp@example.com",other="other@example.com";
  addParticipant(email,"XP1");addParticipant(other,"XP2");
  database.exec("INSERT INTO ops_schools VALUES('school','School'),('outside','Outside'); INSERT INTO ops_school_members VALUES('xp@example.com','school');");
  const mentor:Viewer={...judge,id:"xp1",role:"mentor",scope:"school"};
  const second={...mentor,id:"xp2"};
  const cfg=fields({revision:"0",instruction:"Gửi ảnh",mode:"solo",rule:"average",criteria:"Nội dung: 100",capacity:"1",count:"3",mb:"2",open:"on"});
  for(const id of ["xp1","xp2"]){
    database.prepare("INSERT INTO ops_staff VALUES(?,?,?,?,?,?,1)").run(id,id,id,"none","mentor","school");
    cfg.append("mentor",id);
  }
  configure(admin,"prompt",cfg);
  const id=register(email,"prompt","","smtp",1);
  expect(register(email,"prompt","","smtp",1)).toBe(id);
  expect(()=>register(other,"prompt","","smtp",1)).toThrow("Hết suất");
  expect(listPeople(admin,{xp:"prompt",mentor:admin.id,find:"XP1"}).total).toBe(1);
  expect(listPeople(admin,{xp:"prompt",mentor:root.id,find:"XP1"}).total).toBe(0);
  expect(listPeople(mentor,{xp:"prompt",find:"XP1"}).total).toBe(1);
  expect(()=>listPeople(mentor,{xp:"poster"})).toThrow();
  const png=await sharp({create:{width:12,height:10,channels:3,background:"blue"}}).png().toBuffer();
  const file=new File([new Uint8Array(png)],"test.png",{type:"image/png"});
  await expect(upload(other,id,file)).rejects.toThrow();
  await expect(upload(email,id,new File(["bad"],"x.png",{type:"image/png"}))).rejects.toThrow();
  const image=await upload(email,id,file);
  const form=fields({note:"Bản một",revision:"0",image,intent:"draft"});
  submit(email,id,form);
  expect(()=>evidence(image,false,other)).toThrow();
  expect(()=>evidence(image,false,undefined,mentor)).toThrow();
  form.set("revision","1");form.set("intent","submit");
  submit(email,id,form);
  expect(()=>submit(email,id,form)).toThrow();
  expect(evidence(image,false,undefined,mentor).length).toBeGreaterThan(1);
  database.exec("UPDATE ops_staff SET scope='outside' WHERE id='xp1'");
  const outside={...mentor,scope:"outside"};
  expect(listPeople(outside,{xp:"prompt"}).total).toBe(0);
  expect(()=>evidence(image,false,undefined,outside)).toThrow();
  expect(()=>grade(outside,id,fields({revision:"2",intent:"revise",feedback:"Không hợp lệ"}))).toThrow();
  database.exec("UPDATE ops_staff SET scope='school' WHERE id='xp1'");
  expect(()=>evidence(image,false,undefined,judge)).toThrow();
  grade(mentor,id,fields({revision:"2",intent:"revise",feedback:"Chụp lại"}));
  expect(mine(email)[0].request).toBe("Chụp lại");
  form.set("revision","3");form.set("note","Bản hai");
  submit(email,id,form);
  expect(history(id).map(r=>r.note)).toEqual(["Bản hai","Bản một"]);
  const marks=fields({revision:"4",intent:"finish",score0:"101",internal:"Bí mật",feedback:"Tốt"});
  expect(()=>grade(mentor,id,marks)).toThrow();
  marks.set("score0","70");grade(mentor,id,marks);
  expect(()=>grade(second,id,marks)).toThrow("thay đổi");
  marks.set("revision","5");marks.set("score0","90");grade(second,id,marks);
  expect(mine(email)[0].result).toBeNull();
  expect(reviews(id)).toHaveLength(3);
  const release=fields({intent:"release",revision:"6"});
  expect(()=>grade(second,id,release)).toThrow();
  grade(admin,id,release);
  expect(mine(email)[0].result?.score).toBe(80);
  expect(JSON.stringify(mine(email))).not.toContain("Bí mật");
  expect(()=>grade(admin,id,release)).toThrow();
  expect(taskById("prompt").config.count).toBe(3);
});
it("counts required roster members before voluntary registration",()=>{
  addEvent();addParticipant("xp@example.com","XP1");
  database.exec("INSERT INTO ops_roster VALUES('xp','group','site','xp@example.com','TF-XP1',NULL)");
  expect(missingRoster(admin,{})).toMatchObject({pending:1,total:1});
  database.exec("INSERT INTO ops_progress VALUES('xp','digital','done','online',88)");
  expect(missingRoster(admin,{}).pending).toBe(0);
  expect(missingRoster(admin,{missing:"career"}).pending).toBe(1);
});

it("links an existing team to one submission, protects captain rights and separates the team result",async()=>{
  const email="captain@example.com",member="member@example.com";
  addParticipant(email,"XP1");addParticipant(member,"XP2");addContest();
  const data=[{label:"Hình thức dự thi",answer:"Theo đội"},{label:"Tên đội",answer:"Robotics"},
    {label:"Đội trưởng",answer:"Email — "+email},{label:"Thành viên 2",answer:"Email — "+member+"\nLớp hoặc ngành — 11A"}];
  database.prepare("INSERT INTO ops_program_registrations(track_id,email,participant_name,answers,submitted_at,registration_code) VALUES('track',?,'An',?,1,'team-ref')").run(email,JSON.stringify(data));
  const cfg=fields({revision:"0",instruction:"Gửi ảnh",mode:"team",rule:"average",criteria:"Kết quả: 100",capacity:"2",count:"3",mb:"2",open:"on",links:"on"});
  configure(admin,"race",cfg);
  expect(()=>register(member,"race","team-ref","smtp",1)).toThrow();
  const work=register(email,"race","team-ref","smtp",1);
  expect(listPeople(admin,{xp:"race",find:"11A"}).total).toBe(1);
  const form=fields({intent:"submit",link:"https://example.com",revision:"0"});
  expect(()=>submit(member,work,form)).toThrow();
  form.set("link","javascript:alert(1)");
  expect(()=>submit(email,work,form)).toThrow();
  form.set("link","https://example.com");
  expect(()=>submit(email,work,form)).toThrow();
  form.delete("link");
  const png=await sharp({create:{width:12,height:10,channels:3,background:"blue"}}).png().toBuffer();
  form.set("image",await upload(email,work,new File([new Uint8Array(png)],"test.png",{type:"image/png"})));
  submit(email,work,form);
  const marks=fields({intent:"save",revision:"1",score0:"95",tries:"2",accuracy:"95",seconds:"16"});
  grade(admin,work,marks);
  expect(()=>grade(admin,work,fields({intent:"release",revision:"2"}))).toThrow();
  marks.set("intent","finish");marks.set("revision","2");grade(admin,work,marks);
  grade(admin,work,fields({intent:"release",revision:"3"}));
  expect(mine(member)[0]).toMatchObject({owner:false,team:"Robotics",result:{score:95}});
  expect(rows("SELECT * FROM ops_progress")).toHaveLength(0);
});

it("blocks closed dates, missing passes and locked accounts",()=>{
  addEvent();
  addParticipant("xp@example.com","XP1");
  addParticipant("locked@example.com","XP2",true);
  const cfg=fields({revision:"0",instruction:"Gửi ảnh",mode:"solo",rule:"average",criteria:"Kết quả: 100",capacity:"2",count:"3",mb:"2",open:"on",site:"site"});
  configure(admin,"privacy",cfg);
  expect(()=>register("xp@example.com","privacy","","smtp",1)).toThrow("suất");
  expect(()=>register("locked@example.com","story","","smtp",0)).toThrow();
  cfg.set("site","");cfg.set("deadline","2005-01-01T00:00");cfg.set("revision","1");
  configure(admin,"privacy",cfg);
  expect(()=>register("xp@example.com","privacy","","smtp",2)).toThrow("Hết hạn");
});

import { assessmentDemos as experienceQuestions } from "../../lib/assessment-demo";
import { saveOnlineDefinition as saveQuiz, setOnlineState as publishQuiz, startOnlineAssessment as beginQuiz, persistOnlineAssessment as submitQuiz } from "../../lib/assessment-store";
it("routes AI Quest through the timed online assessment store",()=>{
  const email="xp@example.com";
  addParticipant(email,"XP1");
  const base=experienceQuestions.find(x=>x.track==="digital")!;
  const quiz=saveQuiz(admin,{...base,title:"AI Quest",minutes:12,questions:base.questions.slice(0,20)});
  assignReviewer(admin,quiz,"reviewer");
  publishQuiz({id:"reviewer",role:"super"},quiz,"published");
  configure(admin,"digital",fields({revision:"0",instruction:"20 câu",mode:"solo",rule:"average",criteria:"Kết quả: 100",capacity:"0",count:"1",mb:"2",open:"on",quiz}));
  register(email,"digital","","smtp",1);
  const attempt=beginQuiz(quiz,email);
  expect(mine(email)[0].state).toBe("active");
  submitQuiz(attempt,email,0,{answers:{},flags:[],position:0},true);
  expect(mine(email)[0].state).toBe("graded");
  expect(listPeople(admin,{xp:"digital"}).data[0].cells[9]).toBe("0");
});

it("requires feedback before returning an article and notifies its author",async()=>{
  const editor:Viewer={...admin,id:"editor-test",role:"editor"};
  await operate("content","draft",{title:"Tin mới",body:"Tin nội bộ",articleIntent:"review"},editor);
  const id=String(rows("SELECT id FROM ops_content WHERE author=?",editor.id)[0].id);
  await expect(operate("content","return",{id},admin)).rejects.toThrow();
  await operate("content","return",{id,reason:"Thêm nguồn"},admin);
  expect(rows("SELECT recipient,message,seen FROM ops_notifications")).toEqual([
    {recipient:editor.id,message:expect.stringContaining("Thêm nguồn"),seen:0}
  ]);
});

it("imports 1,495 valid rows from a 1,500-row delegation and reports five bad lines",async()=>{
  addEvent();
  database.exec("UPDATE ops_sites SET capacity=1500");
  const data=Array.from({length:1500},(_,i)=>{
    const email="student"+i+"@example.org";
    addParticipant(email,"SV"+i);
    return [String(i+1),"An","","","",""+(i<5?"invalid":email),""];
  });
  const file=await workbook(["Ngày hội"],[[],[],[],[...enrolmentImportColumns],...data]);
  expect(await operate("schools","enrol",{group:"group",studentsFile:file})).toContain("Đã cấp 1495 suất. Bỏ qua 5 dòng. Dòng 6, 7, 8, 9, 10");
  expect(rows("SELECT COUNT(DISTINCT code) AS n FROM ops_roster")[0].n).toBe(1495);
},30000);

it("reports a completed event once and keeps a snapshot of its incidents",async()=>{
  addEvent();
  await operate("reports","incident",{site:"site",title:"Thiếu thiết bị"});
  const time=Date.parse("2099-06-04T00:00:00+07:00");
  expect(generateEventReports(time)).toBe(1);
  const [incident]=rows("SELECT id FROM ops_incidents");
  await operate("reports","resolve",{id:String(incident.id),resolution:"Đã bổ sung thiết bị"});
  expect(generateEventReports(time+1000)).toBe(0);
  expect(JSON.parse(String(rows("SELECT summary FROM ops_event_reports")[0].summary))).toMatchObject({incidents:1,open:1});
  expect(rows("SELECT id FROM ops_notifications WHERE recipient='administrator'")).toHaveLength(1);
});

it("publishes versioned site settings with a bounded display window and validates permissions",async()=>{
  const settings={baseRevision:"0",menu0:"Tổng quan",menu1:"Lịch",menu2:"Cuộc thi",menu3:"Đánh giá",menu4:"Mentor",menu5:"Tin tức",menu6:"Hướng dẫn",
    intro:"Giới thiệu",cta:"Xem lịch",destination:"/ngay-hoi",start:"2027-01-01",end:"2027-01-02"};
  await expect(operate("content","site-settings",{...settings,destination:"https://example.com"})).rejects.toThrow();
  await expect(operate("content","site-settings",settings,{...admin,id:"editor",role:"editor"})).rejects.toThrow();
  await operate("content","site-settings",settings,root);
  const {options,revision}=siteSettings();
  expect(revision).toBe(1);
  expect(options.intro).not.toBe(defaults.intro);
  expect(campaignActive(options,Date.parse("2026-12-31T17:00:00Z"))).toBe(true);
  expect(campaignActive(options,Date.parse("2027-01-02T17:00:00Z"))).toBe(false);
  await expect(operate("content","site-settings",settings,root)).rejects.toThrow();
});

it.runIf(process.env.TECHFEST_LOAD_TEST==="1")("exercises 1500 check-ins, saves and submissions for both tracks",async()=>{
  addEvent();
  database.prepare("UPDATE ops_sites SET capacity=1500,day=?").run(new Date(Date.now()+7*3600000).toISOString().slice(0,10));
  const versions=["digital","career"].map((track,i)=>{
    const count=i?12:20;
    const content=Array.from({length:count},(_,index)=>"Câu "+(index+1)+": Kiểm tra "+index+"?\nA. Một\nB. Hai\nC. Ba\nD. Bốn").join("\n");
    const def=documentDefinition(track as "digital"|"career","Thử tải "+track,content,Array(count).fill("B"),i?8:12);
    const id=saveOnlineDefinition(admin,def);
    assignReviewer(admin,id,"reviewer");
    setOnlineState({id:"reviewer",role:"super"},id,"published");
    return id;
  });
  await operate("tests","link-event",{site:"site",digital:versions[0],career:versions[1]});
  const people=Array.from({length:1500},(_,i)=>"load"+i+"@example.org");
  database.exec("BEGIN IMMEDIATE");
  for(const [i,email] of people.entries()){
    addParticipant(email,"LOAD"+i);
    database.prepare("INSERT INTO ops_roster VALUES(?,'group','site',?,?,NULL)").run("member"+i,email,"TF-"+i);
  }
  database.exec("COMMIT");
  const start=performance.now();
  for(let i=0;i<people.length;i++) await operate("attendance","check",{site:"site",code:"TF-"+i});
  const checked=performance.now();
  for(const version of versions){
    for(const email of people){
      const id=startOnlineAssessment(version,email);
      const questions=onlineAssessmentAttempt(id,email)!.questions!;
      const draft={answers:Object.fromEntries(questions.map(q=>[q.id,[q.options[1].id]])),flags:[],position:0};
      persistOnlineAssessment(id,email,0,draft,false);
      persistOnlineAssessment(id,email,1,draft,true);
    }
  }
  console.log("Load test milliseconds", {checkIn:Math.round(checked-start),assessments:Math.round(performance.now()-checked)});
  expect(reportTable(admin,"danh-gia")?.records[0].slice(3,6)).toEqual([1500,1500,0]);
},180000);

it("revokes sessions after zone changes and rejects retired staff roles", async () => {
  database.exec(`
    INSERT INTO ops_schools VALUES('a','A'),('b','B');
    INSERT INTO ops_staff(id,username,label,password_hash,role) VALUES
      ('lead','lead','Lead','x','super'),('other','other','Other','x','operations'),
      ('peer','peer','Peer','x','operations');
    INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES('lead','x',1),('other','x',1),('peer','x',1);
    INSERT INTO ops_sites VALUES('event','Event','Hall','2099-01-01',100,'published'),
      ('private','Private','Hall','2099-01-01',100,'published');
    INSERT INTO ops_groups VALUES('ga','event','a',2,'approved'),('gb','event','b',2,'approved'),
      ('secret','private','a',2,'approved');
  `);
  const old = startStaffSession("lead");
  await operate("schools","zone",{label:"North",schools:"a"},root);
  await operate("schools","zone",{label:"South",schools:"b"},root);
  const [north,south] = rows("SELECT id FROM ops_zones ORDER BY label").map(r=>String(r.id));
  await expect(operate("schools","zone",{id:south,label:"South",schools:"a"})).rejects.toThrow();
  const assign = new FormData();
  assign.set("operation","zone-assign");
  assign.set("zone",north);
  for (const account of ["lead"]) assign.append("accounts",account);
  await perform(root,"schools",assign,"smtp");
  await expect(operate("schools","zone-assign",{zone:south,accounts:"other"},root)).rejects.toThrow();
  expect(adminViewer(old)).toBeUndefined();
  const token = startStaffSession("lead");
  const lead=adminViewer(token)!;
  const other=adminViewer(startStaffSession("other"))!;
  const peer=adminViewer(startStaffSession("peer"))!;
  expect(lead.role).toBe("super");
  expect(reportFor(lead).length).toBeGreaterThan(0);
  expect(can(lead,"staff")).toBe(true);
  expect(can(lead,"events")).toBe(true);
  expect(schoolsFor(lead).map(r=>r.id).sort()).toEqual(["a","b"]);
  expect(other).toBeUndefined();
  expect(peer).toBeUndefined();
  expect(workPrograms(lead).map(p=>p.id).sort()).toEqual(["event","private"]);
  await expect(operate("schools","zone-assign",{zone:south,accounts:"lead"},admin)).rejects.toThrow();
  await expect(operate("schools","zone-assign",{zone:south,accounts:"peer"},root)).rejects.toThrow();
  expect(adminViewer(startStaffSession("peer"))).toBeUndefined();
  await operate("schools","zone-assign",{zone:south,accounts:"lead"},root);
  expect(adminViewer(token)).toBeUndefined();
  expect(adminViewer(startStaffSession("lead"))?.role).toBe("super");
});

it("lists eligible work accounts and saves administrator selections", async () => {
  database.prepare("INSERT INTO ops_staff(id,username,label,role,password_hash,active) VALUES('locked','locked','Locked','mentor','x',0),('limited','limited','Limited','judge','x',1)").run();
  database.prepare("INSERT INTO ops_role_restrictions(role,capability) VALUES('judge','delegate')").run();
  const ids = workAccessAccounts(root).map(account => account.id);
  expect(workAccessAccounts({...admin,role:"super"}).some(person=>person.id===admin.id)).toBe(false);
  expect(ids).toContain(admin.id);
  expect(ids).not.toContain("locked");
  expect(ids).not.toContain("limited");
  await operate("events","save",{label:"Ngày hội",venue:"Hội trường",day:"2099-06-03",capacity:"10","work-access-form":"1","work-approve":admin.id},root);
  expect(database.prepare("SELECT staff,permission FROM ops_work_access").all()).toEqual([{staff:admin.id,permission:"approve"}]);
});

it("lets administrators delegate contest work without changing protected grants", async () => {
  database.prepare("INSERT INTO ops_staff(id,username,label,role,password_hash,active) VALUES('lead','lead','Lead','mentor','x',1)").run();
  const lead: Viewer = { ...admin, role:"mentor", id:"lead" };
  const track = { title:"Robot", quota:"12", deadline:"2099-06-03T12:00", "work-access-form":"1", "work-assign":"lead" };
  await expect(operate("contests","track",track,{...admin,role:"operations",id:"operator"})).rejects.toThrow();
  expect(workPrograms(admin)).toHaveLength(0);
  await operate("contests","track",track,admin);
  const kind = "contests", program = String(workPrograms(admin)[0].id);
  expect(workPermissions(lead,kind,program)).toEqual({assign:true,approve:false});
  expect(() => workAccessSnapshot(lead,kind,program)).toThrow();
  expect(() => workAccessSnapshot({...admin,revoked:["delegate"]},kind,program)).toThrow();
  database.prepare("INSERT INTO ops_work_access VALUES(?,?,?,?)").run(kind,program,admin.id,"approve");
  const update = {kind,program,snapshot:workAccessSnapshot(admin,kind,program),"work-approve":"lead"};
  await expect(operate("content","work-permissions",update,lead)).rejects.toThrow();
  await expect(operate("content","work-permissions",{...update,"work-assign":admin.id},admin)).rejects.toThrow();
  await operate("content","work-permissions",update,admin);
  expect(workPermissions(lead,kind,program)).toEqual({assign:false,approve:true});
  expect(database.prepare("SELECT 1 FROM ops_work_access WHERE staff=? AND program=?").get(admin.id,program)).toBeTruthy();
  await expect(operate("content","work-permissions",update,admin)).rejects.toThrow("Phân quyền đã thay đổi");
});

it("allows active administrators to receive tasks and submit results for independent review", async () => {
  database.prepare("INSERT INTO ops_staff(id,username,label,role,password_hash,active) VALUES('manager','manager','Manager','administrator','x',1),('locked','locked','Locked','administrator','x',0)").run();
  const manager: Viewer = {...admin, id:"manager"};
  await operate("events","save",{label:"Ngày hội",venue:"Hội trường",day:"2099-06-03",capacity:"10","work-access-form":"1"},admin);
  const program = String(workPrograms(admin)[0].id);
  const job = {kind:"events",program,assignee:manager.id,task:"Kiểm tra danh sách"};
  await expect(operate("content","work-assign",{...job,assignee:"locked"},admin)).rejects.toThrow();
  expect(workStaff({...admin,role:"mentor"}).some(p=>p.id===manager.id)).toBe(false);
  await operate("content","work-assign",job,admin);
  const task = () => programTasks(manager,"events",program)[0];
  const entry = {program,kind:"events",id:String(task().id)};
  await operate("content","work-submit",{...entry,result:"Đã kiểm tra"},manager);
  const review = {...entry,updated:String(task().updated)};
  await expect(operate("content","work-approve",review,manager)).rejects.toThrow();
  await operate("content","work-approve",review,admin);
  expect(task().status).toBe("approved");
});

it("limits new unit programs to assigned admins and keeps legacy programs accessible",async()=>{
  database.exec(`INSERT INTO ops_schools VALUES('u1','One'),('u2','Two');
    INSERT INTO ops_staff VALUES('alice','alice','Alice','x','administrator',NULL,1)`);
  const alice={...admin,id:"alice"};
  const account={id:"alice",label:"Alice",username:"alice",role:"administrator",staffUnit:"u1"};
  await expect(operate("staff","edit",account,admin)).rejects.toThrow();
  await operate("staff","edit",account,root);
  const event={label:"Day",venue:"Hall",day:"2099-06-03",capacity:"10"};
  await operate("events","save",event,root);
  await operate("events","save",{...event,programUnit:"u1","work-access-form":"1"},root);
  await operate("contests","track",{title:"Robot",deadline:"2099-06-03T13:30",quota:"2",programUnit:"u1"},root);
  await operate("tests","bank",{title:"Set",track:"career",questions:Array.from({length:12},(_,i)=>"Q "+i).join("\n"),programUnit:"u1"},root);
  expect(workPrograms(alice)).toHaveLength(3);
  expect(workPrograms(admin)).toHaveLength(1);
  const programs=rows("SELECT * FROM ops_program_units");
  expect(programs).toHaveLength(3);
  expect(viewerRoleLabel(alice)).toContain("(One)");
  expect(unitDetails(alice,"u1")?.accounts).toMatchObject([{username:"alice"}]);
  expect(unitDetails(alice,"u1")?.programs).toHaveLength(3);
  expect(unitDetails(admin,"u1")).toBeUndefined();
  expect(schoolsFor(admin).some(unit=>unit.id==="u1")).toBe(false);
  await expect(operate("schools","school-edit",{id:"u1",label:"Denied"},admin)).rejects.toThrow();
  const online=saveOnlineDefinition(root,experienceQuestions[0],undefined,undefined,[],false,"u1");
  expect(assessmentVersion(online,alice)).toBeDefined();
  expect(assessmentVersions(admin)).toHaveLength(0);
  expect(()=>renameOnlineVersion(admin,online,"Denied")).toThrow();
  const id=String(programs.find(p=>p.kind==="events")!.program);
  expect(programPreview(admin,"ngay-hoi",id)).toBeUndefined();
  expect(programPreview(alice,"ngay-hoi",id)?.label).toBe("Day");
  await expect(operate("events","save",{...event,id},admin)).rejects.toThrow();
  await expect(operate("events","save",{...event,programUnit:"u2"},alice)).rejects.toThrow();
  await expect(operate("contests","delete",{id:String(programs.find(p=>p.kind==="contests")!.program)},admin)).rejects.toThrow();
  await expect(operate("tests","bank-delete",{id:String(programs.find(p=>p.kind==="tests")!.program)},admin)).rejects.toThrow();
  await operate("staff","edit",{...account,staffUnit:"u2"},root);
  expect(assessmentVersion(online,alice)).toBeUndefined();
  expect(unitDetails(alice,"u1")).toBeUndefined();
  expect(unitDetails(root,"u1")?.programs).toHaveLength(4);
  expect(workPrograms(alice)).toHaveLength(0);
  expect(workPrograms(root)).toHaveLength(4);
});

it("scopes work delegation, corrections and independent approvals to each program", async () => {
  for (const person of ["lead","worker","reviewer","other"]) {
    database.prepare("INSERT INTO ops_staff(id,username,label,role,password_hash,active) VALUES(?,?,?,'mentor','x',1)").run(person,person,person);
  }
  const staff=(id:string):Viewer=>({...admin,id,role:"mentor"});
  const grants={"work-access-form":"1","work-assign":"lead","work-approve":"reviewer"};
  const event={label:"Ngày hội",venue:"Hội trường",day:"2099-06-03",capacity:"10"};
  await expect(operate("events","save",{...event,...grants,"work-assign":"participant@example.com"},root)).rejects.toThrow();
  expect(workPrograms(admin)).toHaveLength(0);
  await operate("events","save",{...event,...grants},root);
  await expect(operate("contests","track",{title:"Robot",deadline:"2099-06-03T13:30",quota:"2",...grants},staff("lead"))).rejects.toThrow();
  await expect(operate("tests","bank",{title:"Đề",track:"career",questions:Array.from({length:12},(_,i)=>"Câu "+i).join("\n"),...grants})).rejects.toThrow();
  expect(workPrograms(staff("lead"))).toHaveLength(1);
  expect(workPrograms(staff("other"))).toHaveLength(0);
  const program=String(workPrograms(admin).find(p=>p.kind==="events")!.id);
  const base={kind:"events",program};
  expect(workPermissions({...admin,id:"super1",role:"super"},base.kind,program)).toEqual({assign:true,approve:true});
  expect(workPermissions(admin,base.kind,program)).toEqual({assign:true,approve:true});
  const job={...base,task:"Chuẩn bị",assignee:"worker"};
  await expect(operate("content","work-assign",job,staff("reviewer"))).rejects.toThrow();
  await operate("content","work-assign",job,staff("lead"));
  expect(programTasks(staff("other"),"events",program)).toHaveLength(0);
  const get=()=>programTasks(staff("worker"),"events",program)[0];
  const entry={...base,id:String(get().id)};
  await expect(operate("content","work-submit",{...entry,result:"Xong"},staff("other"))).rejects.toThrow();
  await operate("content","work-submit",{...entry,result:"Xong"},staff("worker"));
  const review={...entry,updated:String(get().updated)};
  await expect(operate("content","work-approve",review,staff("lead"))).rejects.toThrow();
  await operate("content","work-return",{...review,feedback:"Bổ sung"},staff("reviewer"));
  expect(get().status).toBe("returned");
  await operate("content","work-submit",{...entry,result:"Đã sửa"},staff("worker"));
  await operate("content","work-approve",{...entry,updated:String(get().updated)},staff("reviewer"));
  expect(get().status).toBe("approved");
  await expect(operate("content","work-access",base)).rejects.toThrow();
  await expect(operate("events","save",{...event,id:program,"work-access-form":"1"})).rejects.toThrow();
  expect(workPermissions(staff("lead"),"events",program).assign).toBe(true);
  const update = {...base, snapshot:workAccessSnapshot(root,"events",program), "work-approve":"other"};
  await expect(operate("content","work-permissions",update,staff("lead"))).rejects.toThrow();
  await operate("content","work-permissions",update,root);
  expect(workPermissions(staff("other"),"events",program)).toEqual({assign:false,approve:true});
  expect(workPermissions(staff("lead"),"events",program).assign).toBe(false);
  await expect(operate("content","work-permissions",update,root)).rejects.toThrow("Phân quyền đã thay đổi");
  await expect(operate("content","work-permissions",{...update,program:"missing"})).rejects.toThrow();
  database.prepare("INSERT INTO ops_tracks(id,title,rules,quota) VALUES(?,?,?,1)").run(program,"Robot","Thể lệ");
  database.prepare("INSERT INTO ops_banks(id,track,version,title,questions,author,status) VALUES(?,'digital',1,'Đề','Câu hỏi','test','review')").run(program);
  for (const kind of ["contests","tests"]) {
    expect(workPermissions(staff("other"),kind,program).approve).toBe(false);
    await expect(operate("content","work-permissions",{...update,kind})).rejects.toThrow();
    await operate("content","work-permissions",{kind,program,snapshot:workAccessSnapshot(root,kind,program),"work-assign":"lead"},root);
    expect(workPermissions(staff("lead"),kind,program)).toEqual({assign:true,approve:false});
    expect(programTasks(admin,kind,program)).toHaveLength(0);
  }
  database.prepare("INSERT INTO ops_role_restrictions(role,capability) VALUES('mentor','work')").run();
  expect(workStaff(admin).map(r => r.id)).not.toContain("worker");
});

it("refuses writes by auditors and protects the last approved Super Admin",async()=>{
  const reader:Viewer={...admin,id:"auditor",role:"auditor"};
  for(const [module,op] of [["content","draft"],["content","work-assign"],["reports","incident"],["staff","disable"]] as const)
    await expect(operate(module,op,{},reader)).rejects.toThrow();
  expect(rows("SELECT * FROM ops_audit WHERE action='permission.denied'")).toHaveLength(4);
  database.exec("INSERT INTO ops_staff VALUES('root2','root2','Root','x','super',NULL,1); INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES('root2','test',1)");
  for(const op of ["delete","disable"]) await expect(operate("staff",op,{id:"root2"},root)).rejects.toThrow("cuối cùng");
});

it("keeps existing restrictions and rejects manual role policy changes",async()=>{
  database.exec("INSERT INTO ops_staff VALUES('editor1','editor1','Editor','x','editor',NULL,1); INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES('editor1','test')");
  const {startStaffSession,adminViewer,can}=await import("../../lib/admin-operations");
  const token=startStaffSession("editor1");
  const change={role:"editor",capability:"author",change:"revoke"};
  expect(can(adminViewer(token)!,"content")).toBe(true);
  await expect(operate("staff","policy",change,{...admin,role:"super"})).rejects.toThrow();
  await expect(operate("staff","policy",{...change,role:"administrator"})).rejects.toThrow();
  await expect(operate("staff","policy",{...change,role:"super"})).rejects.toThrow();
  await expect(operate("staff","policy",{...change,role:"auditor",change:"grant"})).rejects.toThrow();
  await expect(operate("staff","policy",change)).rejects.toThrow();
  database.exec("INSERT INTO ops_role_restrictions VALUES('editor','author')");
  await expect(operate("staff","policy",{...change,change:"grant"})).rejects.toThrow();
  expect(can(adminViewer(startStaffSession("editor1"))!,"content")).toBe(false);
});

it.each(["super","operations"] as const)("enforces the new system role for %s sessions",async role=>{
  database.exec(`INSERT INTO ops_schools VALUES('assigned','Assigned'),('outside','Outside');
    INSERT INTO ops_staff VALUES('manager','manager-login','Manager','x','${role}','assigned',1);
    INSERT INTO ops_super_admins(staff_id,totp_secret,approved_at) VALUES('manager','AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',1)`);
  const manager=adminViewer(startStaffSession("manager"))!;
  if(role==="operations"){ expect(manager).toBeUndefined(); return; }
  await operate("schools","school",{label:"Mine"},manager);
  expect(schoolsFor(manager).map(r=>r.label)).toEqual(["Mine","Outside","Assigned"]);
  expect(schoolsFor(manager)[0]).toHaveProperty("creator");
  expect(schoolsFor(admin)).toHaveLength(3);
  expect(schoolsFor(admin)[0].creator).toBe("manager-login");
  await operate("schools","school-edit",{id:"outside",label:"Changed"},manager);
  await operate("schools","school-delete",{id:"outside"},manager);
  for(const role of ["mentor","checkin","school","coordinator","auditor"] as const){
    const staff={id:"staff",name:"Staff",role,scope:"assigned"};
    expect(can(staff,"schools")).toBe(false);
    expect(schoolsFor(staff)).toEqual([]);
  }
});

it("separates viewing from ownership across operators and rejects mixed bulk deletion",async()=>{
  const creator:Viewer={...admin,role:"super",id:"creator"};
  const peer:Viewer={...creator,role:"editor",id:"peer"};
  await operate("schools","school",{label:"Trường A"},creator);
  const id=String(rows("SELECT id FROM ops_schools WHERE label='Trường A'")[0].id);
  for(const role of ["operations","editor"] as const) {
    const viewer={...peer,role};
    await expect(operate("schools","school-edit",{id,label:"Trường B"},viewer)).rejects.toThrow();
    await expect(operate("schools","school-delete",{id},viewer)).rejects.toThrow();
  }
  await operate("schools","school-edit",{id,label:"Trường C"},creator);
  await operate("schools","school-edit",{id,label:"Trường D"},admin);
  await operate("content","category-add",{categoryName:"Tin A"},creator);
  await operate("content","category-add",{categoryName:"Tin B"},root);
  const form=new FormData();
  form.set("operation","category-delete-many");
  for(const name of ["Tin B","Tin A"]) form.append("selectedId",articleCategories().find(item=>item.name===name)!.id);
  await expect(perform(peer,"content",form,"smtp")).rejects.toThrow();
  expect(articleCategories().filter(item=>["Tin A","Tin B"].includes(item.name))).toHaveLength(2);
  await perform(admin,"content",form,"smtp");
  expect(articleCategories().filter(item=>["Tin A","Tin B"].includes(item.name))).toHaveLength(0);
});

it("rejects self deletion and protects system accounts from Admin",async()=>{
  await expect(operate("staff","delete",{id:root.id},root)).rejects.toThrow("không thể xóa tài khoản của mình");
  const viewer:Viewer={...admin,id:"super-viewer",role:"super"};
  for(const operation of ["edit","disable","delete"])
    await expect(operate("staff",operation,{id:admin.id,label:"Changed"},admin)).rejects.toThrow();
  await expect(operate("staff","delete",{id:viewer.id},viewer)).rejects.toThrow();
});

it("shares program previews globally for Super Admin without granting Agency access",async()=>{
  database.exec(`INSERT INTO ops_schools VALUES('unit','Trường A'),('outside','Trường B');
    INSERT INTO ops_staff VALUES('peer','peer','Peer','x','operations','unit',1);
    INSERT INTO ops_tracks VALUES('track','Robot','Thể lệ',1);
    INSERT INTO ops_audit(actor,role,action,target,recorded) VALUES('administrator','administrator','contests.track','track',1);
    INSERT INTO ops_work_access VALUES('contests','track','peer','assign');`);
  await operate("events","save",{label:"Ngày hội A",venue:"Hall",day:"2099-06-03",capacity:"10"});
  const event=String(rows("SELECT id FROM ops_sites WHERE label='Ngày hội A'")[0].id);
  database.prepare("INSERT INTO ops_groups VALUES('group',?,'unit',2,'approved')").run(event);
  const viewer:Viewer={id:"leader",role:"super",name:"Leader",scope:"unit"};
  expect(programPreview(viewer,"ngay-hoi",event)?.label).toBe("Ngày hội A");
  expect(programPreview(viewer,"cuoc-thi","track")?.title).toBe("Robot");
  for(const other of [{...viewer,role:"operations" as const},{...viewer,role:"editor" as const}]){
    expect(programPreview(other,"ngay-hoi",event)).toBeUndefined();
    expect(programPreview(other,"cuoc-thi","track")).toBeUndefined();
  }
  expect(workPrograms(viewer)).toHaveLength(2);
  await expect(operate("events","delete",{id:event},{...viewer,role:"editor"})).rejects.toThrow();
  await expect(operate("contests","delete",{id:"track"},{...viewer,role:"editor"})).rejects.toThrow();
});

it("removes a locked mentor with active assignments without deleting the activity",async()=>{
  addStaff("retired","mentor",null,false);
  database.exec(`INSERT INTO ops_experiences(id,config) VALUES('verify','{}');
    INSERT INTO ops_experience_mentors VALUES('verify','retired');`);
  await operate("staff","delete",{id:"retired"},root);
  expect(rows("SELECT id FROM ops_staff WHERE id='retired'")).toHaveLength(0);
  expect(rows("SELECT mentor FROM ops_experience_mentors WHERE mentor='retired'")).toHaveLength(0);
  expect(rows("SELECT id FROM ops_experiences WHERE id='verify'")).toHaveLength(1);
});

it("limits role changes to Super Admin and invalidates a promoted Agency session",async()=>{
  database.exec(`INSERT INTO ops_staff VALUES('agent','agency-test','Agency','x','editor',NULL,1);
    INSERT INTO ops_super_admins(staff_id,totp_secret) VALUES('agent','AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');`);
  const token=startStaffSession("agent");
  const agency=adminViewer(token)!;
  expect(can(agency,"content")).toBe(true);
  const change={id:"agent",username:"agency-test",label:"Agency",role:"administrator"};
  for(const viewer of [agency,admin]){
    await expect(operate("staff","edit",change,viewer)).rejects.toThrow();
    expect(can(viewer,"audit")).toBe(false);
  }
  await expect(operate("staff","edit",{...change,role:"mentor"},root)).rejects.toThrow();
  await operate("staff","edit",change,root);
  expect(adminViewer(token)).toBeUndefined();
  const promoted=adminViewer(startStaffSession("agent"))!;
  expect(can(promoted,"events")).toBe(true);
  expect(can(promoted,"staff")).toBe(false);
  expect(can(root,"audit")).toBe(true);
});

it("only Super Admin may delete a zone and deletion preserves schools and accounts",async()=>{
  database.exec(`INSERT INTO ops_schools VALUES('unit','School');
    INSERT INTO ops_zones VALUES('zone','Zone','school');
    INSERT INTO ops_zone_schools VALUES('zone','unit');
    INSERT INTO ops_staff VALUES('lead','QUANGND','Lead','x','super','zone',1);`);
  expect(schoolsFor(root)[0].manager).toBe("QUANGND");
  for(const viewer of [admin,{...admin,role:"editor" as const}]){
    await expect(operate("schools","zone-delete",{id:"zone"},viewer)).rejects.toThrow();
  }
  await operate("schools","zone-delete",{id:"zone"},root);
  expect(rows("SELECT id FROM ops_zones")).toEqual([]);
  expect(rows("SELECT * FROM ops_zone_schools")).toEqual([]);
  expect(rows("SELECT id FROM ops_schools")).toEqual([{id:"unit"}]);
  expect(rows("SELECT scope FROM ops_staff WHERE id='lead'")).toEqual([{scope:null}]);
});

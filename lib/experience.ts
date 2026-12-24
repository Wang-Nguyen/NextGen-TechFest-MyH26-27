import { randomUUID } from "node:crypto";
import type { SQLInputValue } from "node:sqlite";
import sharp from "sharp";
import { db } from "./store";
import { ownsResource, protectedResource, visibleResource, rows, audit, globalOperator, schoolScope, scopeFilter, profileMentors, type Viewer } from "./admin-operations";

import {
  tasks,
  defaults,
  localTime,
  registrationStatus,
  type Config,
  type Entry,
  type Work,
  type Task,
  type Review,
  type Published,
  type Mark,
} from "./experience-model";

export class ExperienceError extends Error {}
export function check(value: unknown, message = "Bạn không có quyền thực hiện thao tác này."): asserts value {
  if (!value) throw new ExperienceError(message);
}
export const message = (e: unknown) => (e instanceof ExperienceError ? e.message : "Chưa lưu được. Hãy thử lại.");
type Value = SQLInputValue;
const one = (sql: string, ...args: Value[]) => rows(sql, ...args)[0];
const run = (sql: string, ...args: Value[]) =>
  db()
    .prepare(sql)
    .run(...args);
function transaction<T>(fn: () => T) {
  rows("SELECT 1");
  const conn = db();
  conn.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    conn.exec("COMMIT");
    return result;
  } finally {
    if (conn.isTransaction) conn.exec("ROLLBACK");
  }
}
function text(form: FormData, key: string, max = 2000) {
  const value = form.get(key) ?? "";
  check(
    typeof value === "string" && value.length <= max && !value.includes("\0"),
    "Dữ liệu không hợp lệ hoặc quá dài.",
  );
  return value.trim();
}
function number(form: FormData, key: string, max: number, min = 0) {
  const value = text(form, key, 16);
  check(/^\d+$/.test(value) && Number(value) >= min && Number(value) <= max, `Giá trị phải từ ${min} đến ${max}.`);
  return Number(value);
}

export function catalog(): Task[] {
  const saved = new Map(rows("SELECT * FROM ops_experiences").map((row) => [row.id, row]));
  return tasks.map(([id, group, title, description]) => {
    const row = saved.get(id);
    const config: Config = row ? JSON.parse(String(row.config)) : defaults(group, description);
    return {
      id,
      group,
      title: config.title || title,
      config,
      site: String(row?.site_id ?? ""),
      quiz: String(row?.version_id ?? ""),
      revision: Number(row?.revision ?? 0),
    };
  }).filter(t => !t.config.removed);
}
export function taskById(id: string) {
  const item = catalog().find((t) => t.id === id);
  check(item, "Hoạt động không tồn tại.");
  return item;
}
function ensureTask(t: Task) {
  run("INSERT INTO ops_experiences(id,config) VALUES(?,?) ON CONFLICT(id) DO NOTHING", t.id, JSON.stringify(t.config));
}
export function mentors(site: string, v: Viewer) {
  return profileMentors(site,v);
}

// Every member of a team must belong to the viewer's unit. Never trust a typed school name.
export function workScope(v: Viewer) {
  const scope = schoolScope(v);
  if (scope === null) return {sql:"1=1", values:[]};
  return {
    sql: `EXISTS (SELECT 1 FROM ops_experience_members x WHERE x.work=w.id)
      AND NOT EXISTS (SELECT 1 FROM ops_experience_members x
        LEFT JOIN ops_school_members unit ON unit.email=x.email
        WHERE x.work=w.id AND (unit.school_id IS NULL OR NOT ${scopeFilter("unit.school_id","school")}))`,
    values:[scope],
  };
}

export function assignedForWork(activity: string, work: string) {
  return rows(`SELECT a.mentor FROM ops_experience_mentors a JOIN ops_staff s ON s.id=a.mentor
    WHERE a.activity=? AND s.active=1 AND s.role='mentor' AND NOT EXISTS (
      SELECT 1 FROM ops_experience_members x LEFT JOIN ops_school_members unit ON x.email=unit.email
      WHERE x.work=? AND (unit.school_id IS NULL OR s.scope IS NULL OR unit.school_id<>s.scope))`, activity,work);
}

export function allowed(v: Viewer, t: Task, work?: string) {
  if (globalOperator(v) && protectedResource(v,"experiences",t.id)) return false;
  if (!globalOperator(v) && !(v.role==="mentor" && mentors(t.site,v).some(m=>m.id===v.id)
    && one("SELECT 1 FROM ops_experience_mentors WHERE activity=? AND mentor=?",t.id,v.id))) return false;
  if (!work) return true;
  const scope=workScope(v);
  return !!one(`SELECT 1 FROM ops_experience_work w WHERE w.id=? AND w.activity=? AND ${scope.sql}`,work,t.id,...scope.values);
}
export function quizOptions(v?: Viewer) {
  return rows(`SELECT id,title,definition FROM ops_assessment_versions WHERE track='digital' AND state='published' AND ${v ? visibleResource(v,"versions","id") : "1=1"}`)
    .filter((row) => {
      const def = JSON.parse(String(row.definition));
      return (
        def.timed && def.minutes === 12 && def.questions.length === 20 && (!def.closesAt || Date.now() < def.closesAt)
      );
    })
    .map((row) => ({ id: String(row.id), title: String(row.title) }));
}
export function changeListing(v: Viewer, id: string, revision: number, operation: "publish" | "hide" | "delete") {
  check(globalOperator(v) && ownsResource(v,"experiences",id));
  check(["publish", "hide", "delete"].includes(operation));
  transaction(() => {
    const t = taskById(id);
    check(t.revision === revision, "Hoạt động đã thay đổi. Hãy tải lại.");
    ensureTask(t);
    if (operation === "delete") {
      check(!one("SELECT 1 FROM ops_experience_work WHERE activity=? LIMIT 1", id),
        "Đã có người tham gia. Hãy gỡ công khai để giữ bài làm.");
      run("DELETE FROM ops_experience_mentors WHERE activity=?", id);
      run("UPDATE ops_experiences SET version_id=NULL,site_id=NULL WHERE id=?", id);
      t.config.removed = true;
      t.config.open = false;
    }
    if (operation === "publish" && id === "digital")
      check(quizOptions().some(q => q.id === t.quiz), "Hãy liên kết đề đang mở trong Cấu hình trước khi công khai.");
    t.config.listed = operation === "publish";
    run("UPDATE ops_experiences SET config=?,revision=revision+1 WHERE id=?", JSON.stringify(t.config), id);
    audit(v, "experience." + operation, id);
  });
}

function mentorIds(v: Viewer, activity: string, site: string, f: FormData) {
  const ids = Array.from(new Set(f.getAll("mentor").map(String))).sort();
  const available = mentors(site,v);
  check(ids.every(key => available.some(m => m.id === key)), "Mentor chưa được cấp quyền cho điểm này.");
  const unit = schoolScope(v);
  if (unit !== null) {
    const others = rows(`SELECT a.mentor FROM ops_experience_mentors a JOIN ops_staff s ON a.mentor=s.id
      WHERE a.activity=? AND NOT ${scopeFilter("s.scope","school")}`,activity,unit);
    ids.push(...others.map(r=>String(r.mentor)));
  }
  return ids.sort();
}

function replaceMentors(v: Viewer, id: string, ids: string[]) {
  run("DELETE FROM ops_experience_mentors WHERE activity=?", id);
  for (const mentor of ids) run("INSERT INTO ops_experience_mentors(activity,mentor) VALUES(?,?)", id, mentor);
  audit(v, "experience.assign", id + ":" + ids.join(","));
}

export function assignMentors(v: Viewer, id: string, f: FormData) {
  check(globalOperator(v) && id !== "digital" && ownsResource(v,"experiences",id));
  transaction(() => {
    const task = taskById(id);
    check(task.revision === number(f, "revision", 1e9), "Hoạt động đã thay đổi. Hãy tải lại.");
    check(!one("SELECT 1 FROM ops_experience_work WHERE activity=? AND state IN ('grading','graded') AND released IS NULL LIMIT 1", id),
      "Không thể đổi Mentor khi đang chấm hoặc chờ công bố.");
    const ids = mentorIds(v,id,task.site, f);
    ensureTask(task);
    replaceMentors(v, id, ids);
    run("UPDATE ops_experiences SET revision=revision+1 WHERE id=?", id);
  });
}

export function configure(v: Viewer, id: string, f: FormData) {
  check(globalOperator(v) && ownsResource(v,"experiences",id));
  return transaction(() => {
    const t = taskById(id);
    ensureTask(t);
    check(number(f, "revision", 1e9) === t.revision, "Cấu hình đã thay đổi. Hãy tải lại.");
    const site = text(f, "site", 80),
      quiz = id === "digital" ? text(f, "quiz", 80) : "";
    check(!protectedResource(v,"events",site) && !protectedResource(v,"versions",quiz));
    if (site)
      check(
        one("SELECT id FROM ops_sites WHERE id=? AND id NOT IN (SELECT site_id FROM ops_removed_sites)", site),
        "Điểm tổ chức không hợp lệ.",
      );
    const mode = text(f, "mode"),
      rule = text(f, "rule");
    check(
      (mode === "solo" || mode === "team" || mode === "both") && (id !== "digital" || mode === "solo"),
      "Hình thức không hợp lệ.",
    );
    check(rule === "average" || rule === "min" || rule === "max");
    const criteria: Config["criteria"] = text(f, "criteria", 1500)
      .split("\n")
      .map((line) => {
        const parts = /^(.{1,90})\s*:\s*(\d{1,3})$/.exec(line.trim());
        check(parts && Number(parts[2]) > 0, "Mỗi dòng cần tên tiêu chí, dấu hai chấm và điểm tối đa.");
        return [parts[1].trim(), Number(parts[2])];
      });
    check(
      criteria.length <= 12 && new Set(criteria.map((c) => c[0])).size === criteria.length,
      "Tối đa 12 tiêu chí khác nhau.",
    );
    const c: Config = {
      title: text(f, "title", 120) || t.title,
      listed: t.config.listed,
      mode,
      rule,
      criteria,
      open: f.has("open"),
      instruction: text(f, "instruction"),
      capacity: number(f, "capacity", 1000000),
      mb: number(f, "mb", 10, 1),
      count: number(f, "count", 20, 1),
      start: text(f, "start"),
      deadline: text(f, "deadline"),
      end: text(f, "end"),
      venue: text(f, "venue", 180),
    };
    check(c.instruction, "Nhập hướng dẫn thực hiện.");
    for (const value of [c.start, c.deadline, c.end])
      if (value) check(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) && localTime(value) > 0, "Ngày giờ không hợp lệ.");
    if (c.end)
      check(
        localTime(c.end) > Math.max(localTime(c.start), localTime(c.deadline)),
        "Hạn nộp phải sau giờ mở và hạn đăng ký.",
      );
    if (quiz && quiz !== t.quiz)
      check(
        quizOptions().some((x) => x.id === quiz),
        "Chọn đề đang mở gồm 20 câu trong 12 phút.",
      );
    const ids = mentorIds(v,id,site, f);
    if (one("SELECT 1 FROM ops_experience_work WHERE activity=? LIMIT 1", id)) {
      check(
        site === t.site && mode === t.config.mode && quiz === t.quiz,
        "Không đổi điểm, đề hoặc hình thức sau khi có đăng ký.",
      );
      check(
        c.count >= t.config.count,
        "Không giảm số ảnh tối đa sau khi có đăng ký.",
      );
    }
    const old = rows("SELECT mentor FROM ops_experience_mentors WHERE activity=? ORDER BY mentor", id).map(
      (m) => m.mentor,
    );
    if (
      one(
        "SELECT 1 FROM ops_experience_work WHERE activity=? AND state IN ('grading','graded') AND released IS NULL LIMIT 1",
        id,
      )
    ) {
      check(
        JSON.stringify(criteria) === JSON.stringify(t.config.criteria) &&
          rule === t.config.rule &&
          JSON.stringify(old) === JSON.stringify(ids),
        "Đã có bài đang chấm. Giữ nguyên Mentor và thang điểm.",
      );
    }
    run(
      "UPDATE ops_experiences SET config=?,revision=revision+1,site_id=?,version_id=? WHERE id=?",
      JSON.stringify(c),
      site || null,
      quiz || null,
      id,
    );
    audit(v, "experience.configure", id);
    if (JSON.stringify(old) !== JSON.stringify(ids)) replaceMentors(v, id, ids);
  });
}

export function myTeams(email: string) {
  return rows(
    `SELECT r.registration_code,r.answers,t.title FROM ops_program_registrations r JOIN ops_tracks t ON t.id=r.track_id
    WHERE r.email=? AND r.registration_code IS NOT NULL AND r.track_id NOT IN (SELECT track_id FROM ops_removed_tracks)`,
    email,
  ).flatMap((row) => {
    const data = JSON.parse(String(row.answers)) as { label: string; answer: string }[];
    if (data[0]?.label !== "Hình thức dự thi" || data[0].answer !== "Theo đội") return [];
    const name = data.find((x) => x.label === "Tên đội")?.answer;
    if (!name) return [];
    const members = data
      .filter((x) => /^(Đội trưởng|Thành viên \d+)$/.test(x.label))
      .map((x) => {
        const field = (key: string) =>
          x.answer
            .split("\n")
            .find((line) => line.startsWith(key + " — "))
            ?.slice(key.length + 3) ?? "";
        return {
          email: field("Email").toLowerCase(),
          school: field("Trường hoặc khoa"),
          classroom: field("Lớp hoặc ngành"),
        };
      });
    return members.length >= 2 && members[0].email === email
      ? [{ ref: String(row.registration_code), name, title: String(row.title), members }]
      : [];
  });
}
export function register(email: string, id: string, teamRef: string, mode: string, revision: number) {
  return transaction(() => {
    const t = taskById(id);
    const previous = one("SELECT work FROM ops_experience_members WHERE activity=? AND email=?", id, email);
    if (previous) return String(previous.work);
    check(revision === t.revision, "Điều kiện đăng ký đã thay đổi. Hãy tải lại.");
    const used = Number(one("SELECT COUNT(*) AS n FROM ops_experience_members WHERE activity=?", id).n);
    const status = registrationStatus(t, used);
    check(status === "Đang mở", status);
    if (t.site)
      check(
        !one("SELECT 1 FROM ops_removed_sites WHERE site_id=?", t.site) &&
          !one("SELECT 1 FROM ops_program_endings WHERE site_id=?", t.site),
        "Điểm tổ chức đã đóng.",
      );
    if (t.quiz)
      check(
        quizOptions().some((q) => q.id === t.quiz),
        "Đề không còn mở.",
      );
    const team = teamRef ? myTeams(email).find((x) => x.ref === teamRef) : undefined;
    check(teamRef ? team && t.config.mode !== "solo" : t.config.mode !== "team", "Hãy chọn đội do bạn làm đội trưởng.");
    const members = team?.members ?? [{ email, school: "", classroom: "" }];
    check(members.length === new Set(members.map((member) => member.email)).size, "Danh sách đội có thành viên trùng.");
    check(!t.config.capacity || used + members.length <= t.config.capacity, "Không còn đủ suất.");
    ensureTask(t);
    const work = randomUUID();
    run(
      "INSERT INTO ops_experience_work(id,activity,owner,registered,team,team_ref) VALUES(?,?,?,?,?,?)",
      work,
      id,
      email,
      Date.now(),
      team?.name ?? "",
      teamRef || null,
    );
    for (const member of members) {
      const person = one(
        `SELECT a.student_id,r.code,COALESCE(s.label,h.label) AS school FROM registrations a
        LEFT JOIN ops_roster r ON r.email=a.email AND r.site_id=?
        LEFT JOIN ops_groups g ON g.id=r.group_id LEFT JOIN ops_schools s ON s.id=g.school_id
        LEFT JOIN ops_school_members sm ON sm.email=a.email LEFT JOIN ops_schools h ON h.id=sm.school_id
        WHERE a.email=? AND a.delivery_mode=? AND a.verified_at IS NOT NULL AND a.deleted_at IS NULL AND a.locked_at IS NULL`,
        t.site,
        member.email,
        mode,
      );
      check(
        person && (!t.site || person.code),
        "Mỗi thành viên cần tài khoản hợp lệ và suất tại điểm nếu được yêu cầu.",
      );
      check(
        !one("SELECT 1 FROM ops_experience_members WHERE activity=? AND email=?", id, member.email),
        "Thành viên đã đăng ký hoạt động này.",
      );
      const code =
        person.code ||
        one(
          `SELECT code FROM ops_roster WHERE email=? AND site_id NOT IN (SELECT site_id FROM ops_removed_sites) ORDER BY site_id LIMIT 1`,
          member.email,
        )?.code ||
        person.student_id ||
        one("SELECT code FROM ops_experience_members WHERE email=? AND code LIKE 'TF-XP-%' LIMIT 1", member.email)
          ?.code ||
        "TF-XP-" + randomUUID().slice(0, 8).toUpperCase();
      run(
        "INSERT INTO ops_experience_members(activity,work,email,code,school,classroom) VALUES(?,?,?,?,?,?)",
        id,
        work,
        member.email,
        code,
        person.school || member.school,
        member.classroom,
      );
    }
    return work;
  });
}
export function getWork(id: string) {
  const w = one(
    "SELECT id,activity,owner,registered,team,state,revision,version,released FROM ops_experience_work WHERE id=?",
    id,
  );
  check(w);
  return { ...w } as Work;
}
function editable(email: string, w: Work, t: Task) {
  check(email === w.owner && t.id !== "digital" && !w.released);
  check(["new", "draft", "revise"].includes(w.state), "Bài đã nộp, chưa được phép sửa.");
  check(!t.config.start || Date.now() >= localTime(t.config.start), "Chưa mở nhiệm vụ.");
  check(!t.config.end || Date.now() <= localTime(t.config.end), "Đã hết hạn nộp.");
}
function uploadCheck(email: string, id: string) {
  const w = getWork(id),
    t = taskById(w.activity);
  editable(email, w, t);
  const count = one(
    "SELECT COUNT(*) AS n FROM ops_experience_images WHERE work=? AND created>?",
    id,
    Date.now() - 600000,
  );
  check(Number(count.n) < Math.max(30, t.config.count * 3), "Đã tải nhiều ảnh. Hãy thử lại sau ít phút.");
  return t;
}
export async function upload(email: string, id: string, file: File) {
  const t = uploadCheck(email, id);
  const types: Record<string, string> = { jpeg: "image/jpeg", webp: "image/webp", png: "image/png" };
  check(file.size > 0 && file.size <= t.config.mb * 1048576, "Ảnh vượt giới hạn hoặc trống.");
  check(Object.values(types).includes(file.type), "Chỉ nhận JPG, PNG, WEBP.");
  const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50000000, failOn: "warning" });
  const meta = await input.metadata().catch(() => null);
  check(meta && types[meta.format] === file.type && (meta.pages ?? 1) === 1, "Ảnh hỏng hoặc sai định dạng.");
  const resized = input.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true });
  const content = await resized.webp({ quality: 86 }).toBuffer();
  const thumb = await sharp(content).resize(300, 300, { fit: "inside" }).webp({ quality: 78 }).toBuffer();
  return transaction(() => {
    const current = uploadCheck(email, id);
    check(current.revision === t.revision, "Cấu hình vừa thay đổi.");
    const image = randomUUID();
    run(
      `DELETE FROM ops_experience_images WHERE id IN (SELECT i.id FROM ops_experience_images i
      WHERE i.created<? AND NOT EXISTS (SELECT 1 FROM ops_experience_photos p WHERE p.image=i.id AND p.work=i.work)
      LIMIT 100)`,
      Date.now() - 86400000,
    );
    run(
      "INSERT INTO ops_experience_images(id,work,created,content,thumb) VALUES(?,?,?,?,?)",
      image,
      id,
      Date.now(),
      content,
      thumb,
    );
    return image;
  });
}
export function evidence(image: string, thumb: boolean, email?: string, v?: Viewer) {
  const row = one("SELECT work FROM ops_experience_images WHERE id=?", image);
  check(row);
  const w = getWork(String(row.work));
  if (w.owner !== email) {
    check(
      one(
        "SELECT 1 FROM ops_experience_photos p JOIN ops_experience_versions s USING(work,version) WHERE p.image=? AND s.submitted IS NOT NULL",
        image,
      ),
    );
    check(
      (email && one("SELECT 1 FROM ops_experience_members WHERE work=? AND email=?", w.id, email)) ||
        (v && allowed(v, taskById(w.activity),w.id)),
    );
  }
  const data = db()
    .prepare(`SELECT ${thumb ? "thumb" : "content"} AS bytes FROM ops_experience_images WHERE id=?`)
    .get(image)?.bytes;
  check(data instanceof Uint8Array);
  return new Uint8Array(data);
}
export function submit(email: string, id: string, f: FormData) {
  return transaction(() => {
    const w = getWork(id),
      t = taskById(w.activity);
    editable(email, w, t);
    check(w.revision === number(f, "revision", 1e9), "Bài đã thay đổi. Hãy tải lại để xem phiên bản mới.");
    check(["submit", "draft"].includes(text(f, "intent")), "Thao tác không hợp lệ.");
    const final = text(f, "intent") === "submit";
    const photos = f.getAll("image").map(String);
    const note = text(f, "note", 3000);
    check(!f.has("link"), "Chỉ nhận ảnh tải lên từ thiết bị.");
    check(!final || photos.length, "Chọn ít nhất một ảnh minh chứng trước khi nộp.");
    check(photos.length <= t.config.count && new Set(photos).size === photos.length, "Số ảnh không hợp lệ.");
    const version = w.state === "draft" ? w.version : w.version + 1;
    const now = Date.now();
    run(
      `INSERT INTO ops_experience_versions(work,version,note,link,submitted,saved) VALUES(?,?,?,?,?,?)
      ON CONFLICT(work,version) DO UPDATE SET note=excluded.note,link=excluded.link,submitted=excluded.submitted,saved=excluded.saved
      WHERE ops_experience_versions.submitted IS NULL`,
      id,
      version,
      note,
      "",
      final ? now : null,
      now,
    );
    run("DELETE FROM ops_experience_photos WHERE work=? AND version=?", id, version);
    photos.forEach((image, i) => {
      check(one("SELECT 1 FROM ops_experience_images WHERE work=? AND id=?", id, image), "Ảnh không thuộc bài này.");
      run("INSERT INTO ops_experience_photos(work,version,image,position) VALUES(?,?,?,?)", id, version, image, i);
    });
    run(
      "UPDATE ops_experience_work SET version=?,revision=revision+1,state=? WHERE id=?",
      version,
      final ? "sent" : "draft",
      id,
    );
    if (final)
      run(
        `DELETE FROM ops_experience_images WHERE work=? AND NOT EXISTS
      (SELECT 1 FROM ops_experience_photos p WHERE p.work=ops_experience_images.work AND p.image=ops_experience_images.id)`,
        id,
      );
  });
}

export function history(id: string, includeDraft = false): Entry[] {
  const photos = rows("SELECT version,image FROM ops_experience_photos WHERE work=? ORDER BY position", id);
  return rows(
    `SELECT version,note,link,submitted FROM ops_experience_versions WHERE work=? ${includeDraft ? "" : "AND submitted IS NOT NULL"} ORDER BY version DESC`,
    id,
  ).map((s) => ({
    version: Number(s.version),
    note: String(s.note),
    link: String(s.link),
    submitted: s.submitted ? Number(s.submitted) : null,
    photos: photos.filter((p) => p.version === s.version).map((p) => String(p.image)),
  }));
}
export function reviews(id: string): Review[] {
  return rows(
    `SELECT m.version,m.actor,m.action,m.recorded,m.detail,s.label AS reviewer
       FROM ops_experience_marks m LEFT JOIN ops_staff s ON s.id=m.actor
       WHERE m.work=? ORDER BY m.revision DESC`,
    id,
  ).map((r) => ({
    version: Number(r.version),
    reviewer: String(r.reviewer || "Quản trị viên"),
    actor: String(r.actor),
    action: String(r.action),
    recorded: Number(r.recorded),
    detail: JSON.parse(String(r.detail)),
  }));
}
export function grade(v: Viewer, id: string, f: FormData) {
  return transaction(() => {
    const w = getWork(id),
      t = taskById(w.activity);
    check(!w.released && ["sent", "grading", "graded"].includes(w.state) && (!globalOperator(v) || ownsResource(v,"experiences",t.id)) && allowed(v, t,id));
    if (f.has("configRevision"))
      check(number(f, "configRevision", 1e9) === t.revision, "Tiêu chí đã thay đổi. Vui lòng tải lại.");
    check(w.revision === number(f, "revision", 1e9), "Bài đã thay đổi. Hãy mở lại trước khi chấm.");
    const action = text(f, "intent");
    const assigned = assignedForWork(t.id,id);
    if (action === "release") {
      check(globalOperator(v) && w.state === "graded");
      const marks = reviews(id).filter((r) => r.version === w.version && r.action === "finish");
      const final = assigned.length ? assigned.map((x) => marks.find((r) => r.actor === x.mentor)) : [marks[0]];
      check(final.every(Boolean), "Chưa đủ điểm Mentor.");
      const details = final.map((m) => m!.detail);
      const points = details.map((m) => m.total);
      const score =
        t.config.rule === "max"
          ? Math.max(...points)
          : t.config.rule === "min"
            ? Math.min(...points)
            : Math.round((points.reduce((a, b) => a + b, 0) * 100) / points.length) / 100;
      const result: Published = {
        score,
        maximum: t.config.criteria.reduce((sum, p) => sum + p[1], 0),
        feedback: details.map((d) => d.feedback).filter(Boolean),
        outcome: details.map((d) => d.outcome).filter(Boolean),
      };
      run(
        "UPDATE ops_experience_work SET result=?,released=?,revision=revision+1 WHERE id=?",
        JSON.stringify(result),
        Date.now(),
        id,
      );
    } else {
      check(["save", "finish", "revise"].includes(action));
      check(
        !assigned.length || assigned.some((m) => m.mentor === v.id) || action === "revise",
        "Bài đã phân công cho Mentor.",
      );
      const feedback = text(f, "feedback"),
        internal = text(f, "internal");
      check(action !== "revise" || feedback, "Nhập nội dung cần bổ sung.");
      const scores = action === "revise" ? [] : t.config.criteria.map(([, max], i) => number(f, "score" + i, max));
      const metrics = t.group === "B" && action !== "revise";
      const detail: Mark & { criteria: Config["criteria"] } = {
        criteria: t.config.criteria,
        scores,
        total: scores.reduce((a, b) => a + b, 0),
        feedback,
        internal,
        seconds: metrics ? number(f, "seconds", 86400) : 0,
        accuracy: metrics ? number(f, "accuracy", 100) : 0,
        tries: metrics ? number(f, "tries", 10000, 1) : 0,
        outcome: text(f, "outcome", 500),
      };
      run(
        "INSERT INTO ops_experience_marks(work,version,revision,actor,recorded,action,detail) VALUES(?,?,?,?,?,?,?)",
        id,
        w.version,
        w.revision + 1,
        v.id,
        Date.now(),
        action,
        JSON.stringify(detail),
      );
      const marks = reviews(id).filter((m) => m.version === w.version);
      const done =
        action === "finish" && assigned.every((m) => marks.find((r) => r.actor === m.mentor)?.action === "finish");
      run(
        "UPDATE ops_experience_work SET state=?,revision=revision+1 WHERE id=?",
        action === "revise" ? "revise" : done ? "graded" : "grading",
        id,
      );
    }
    audit(v, "experience." + action, id);
  });
}

export function latestEntries(works: ReturnType<typeof mine>) {
  const entries = new Map<string, Entry>();
  const ids = works.map((w) => w.id);
  if (!ids.length) return entries;
  const data = rows(
    `SELECT e.work,e.version,e.note,e.link,e.submitted,p.image FROM ops_experience_versions e
    JOIN ops_experience_work w ON w.id=e.work AND w.version=e.version
    LEFT JOIN ops_experience_photos p ON p.work=e.work AND p.version=e.version
    WHERE e.work IN (${ids.map(() => "?").join(",")}) ORDER BY p.position`,
    ...ids,
  );
  for (const r of data) {
    const key = String(r.work);
    if (!r.submitted && !works.find((w) => w.id === key)?.owner) continue;
    const entry = entries.get(key) ?? {
      version: Number(r.version),
      note: String(r.note),
      link: String(r.link),
      submitted: Number(r.submitted) || null,
      photos: [] as string[],
    };
    if (r.image) entry.photos.push(String(r.image));
    entries.set(key, entry);
  }
  return entries;
}
export function mine(email: string) {
  return rows(
    `SELECT w.id,w.owner,w.activity,w.revision,w.registered,w.version,w.state,w.team,w.released,p.code,
    CASE WHEN w.released IS NOT NULL THEN w.result END AS result,
    (SELECT m.detail FROM ops_experience_marks m WHERE m.work=w.id AND m.action='revise' ORDER BY revision DESC LIMIT 1) AS request,
    (SELECT MAX(a.submitted_at) FROM ops_assessment_attempts a WHERE a.email=p.email AND a.version_id=t.version_id) AS quiz_done,
    (SELECT COUNT(*) FROM ops_assessment_attempts a WHERE a.email=p.email AND a.version_id=t.version_id) AS attempts,
    (SELECT MAX(a.released_at) FROM ops_assessment_attempts a WHERE a.email=p.email AND a.version_id=t.version_id) AS quiz_released
    FROM ops_experience_members p JOIN ops_experience_work w ON w.id=p.work JOIN ops_experiences t ON t.id=w.activity
    WHERE p.email=? ORDER BY w.registered DESC`,
    email,
  ).map((r) => ({
    id: String(r.id),
    owner: r.owner === email,
    activity: String(r.activity),
    code: String(r.code),
    registered: Number(r.registered),
    revision: Number(r.revision),
    team: String(r.team),
    state: r.quiz_released
      ? "released"
      : r.quiz_done
        ? "graded"
        : r.attempts
          ? "active"
          : r.released
            ? "released"
            : String(r.state),
    result: r.result ? (JSON.parse(String(r.result)) as Published) : null,
    request:
      r.request && ["draft", "revise"].includes(String(r.state)) ? String(JSON.parse(String(r.request)).feedback) : "",
  }));
}

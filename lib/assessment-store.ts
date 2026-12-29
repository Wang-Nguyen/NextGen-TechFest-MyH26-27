import { randomInt, randomUUID } from "node:crypto";
import type { SQLInputValue } from "node:sqlite";
import { db } from "./store";
import { unitSchema } from "./account-schema.cjs";
import { assessmentSchema } from "./assessment-schema.cjs";
import { AssessmentError, validateDefinition, validateQuestion } from "./assessment-validation";
import { isAnswer, publicQuestion, type AssessmentDefinition, type AssessmentTrack, type DraftState, type PublicQuestion } from "./assessment-model";
import { scoreAssessment, type AssessmentResult } from "./assessment-score";

type Row = ReturnType<ReturnType<ReturnType<typeof db>["prepare"]>["get"]>;
type Actor = { id: string; role: string };
type DisplayOrder = { id: string; options: string[]; keys?: string[] }[];

const blank: DraftState = { answers: {}, flags: [], position: 0 };
let initialized: ReturnType<typeof db> | undefined;
function storage() {
  const connection = db();
  if (connection !== initialized && !process.env.TECHFEST_DATABASE_URL) {
    connection.exec(assessmentSchema()+unitSchema);
    initialized = connection;
  }
  return connection;
}
const one = (sql: string, ...args: SQLInputValue[]) => storage().prepare(sql).get(...args);
const all = (sql: string, ...args: SQLInputValue[]) => storage().prepare(sql).all(...args);
const write = (sql: string, ...args: SQLInputValue[]) => storage().prepare(sql).run(...args);
const parse = <T>(value: unknown): T => JSON.parse(String(value)) as T;

function withWrite<T>(action: () => T) {
  const connection = storage();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const result = action();
    connection.exec("COMMIT");
    return result;
  } finally {
    if (connection.isTransaction) connection.exec("ROLLBACK");
  }
}

function rule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AssessmentError(message);
}

function shuffled<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const statusOf = (row: NonNullable<Row>, now = Date.now()) => row.submitted_at !== null
  ? (row.released_at === null ? "submitted" : "released")
  : row.deadline_at !== null && Number(row.deadline_at) <= now ? "expired" : "active";

function normalizedDraft(definition: AssessmentDefinition, value: DraftState): DraftState {
  rule(value && typeof value.answers === "object" && value.answers !== null && !Array.isArray(value.answers) &&
    Array.isArray(value.flags) && value.flags.length <= definition.questions.length &&
    Number.isInteger(value.position) && value.position >= 0 && value.position < definition.questions.length, "Bản lưu không hợp lệ.");
  const questions = new Map(definition.questions.map(question => [question.id, question]));
  const answers = Object.fromEntries(Object.entries(value.answers).map(([id, answer]) => {
    const question = questions.get(id);
    rule(question && isAnswer(question, answer), "Có câu trả lời không hợp lệ.");
    return [id, answer];
  }));
  const flags = Array.from(new Set(value.flags));
  rule(flags.every(id => typeof id === "string" && questions.has(id)), "Có câu đánh dấu không hợp lệ.");
  return { answers, flags, position: value.position };
}

function translateDraft(draft: DraftState, order: DisplayOrder, toPublic: boolean) {
  if (!draft || !draft.answers || typeof draft.answers !== "object" || Array.isArray(draft.answers)) return draft;
  rule(Object.keys(draft.answers).length <= order.length, "Có quá nhiều câu trả lời.");
  const byId = new Map(order.map(item => [item.id, item]));
  const answers = Object.fromEntries(Object.entries(draft.answers).map(([id, answer]) => {
    const item = byId.get(id);
    if (!item?.keys?.length || !Array.isArray(answer)) return [id, answer];
    rule(answer.length <= 10, "Có quá nhiều lựa chọn.");
    const [from, to] = toPublic ? [item.options, item.keys] : [item.keys, item.options];
    return [id, answer.map(key => to[from.indexOf(key)])];
  }));
  return { ...draft, answers };
}

function definitionFor(row: NonNullable<Row>) {
  return parse<AssessmentDefinition>(row.definition);
}

// Older career submissions stored the group scores but no overall skill score.
function savedResult(row: NonNullable<Row>, definition: AssessmentDefinition) {
  const result = parse<AssessmentResult>(row.result);
  if (result.track === "career" && result.total === undefined) {
    return { ...result, total: scoreAssessment(definition, parse<DraftState>(row.draft).answers).total };
  }
  return result;
}

function listItem(row: NonNullable<Row>) {
  const definition = definitionFor(row);
  return {
    id: String(row.id), title: definition.title, track: definition.track, purpose: definition.purpose,
    minutes: definition.minutes, count: definition.questions.length,
  };
}

export function onlineAssessmentCatalog() {
  return all("SELECT id,definition FROM ops_assessment_versions WHERE state='published' ORDER BY published_at DESC,id")
    .map(listItem);
}

export function onlineAssessmentInfo(id: string, email?: string) {
  const row = one("SELECT * FROM ops_assessment_versions WHERE id=? AND state IN ('published','closed')", id);
  if (!row) return;
  const def = definitionFor(row);
  const attempts = email ? all(`SELECT id,started_at,deadline_at,submitted_at,released_at FROM ops_assessment_attempts
    WHERE version_id=? AND email=? ORDER BY started_at DESC`, id, email) : [];
  const extra = email ? Number(one("SELECT extra FROM ops_assessment_grants WHERE version_id=? AND email=?", id, email)?.extra ?? 0) : 0;
  return {
    ...listItem(row), instructions: def.instructions, timed: def.timed,
    document: def.questions[0]?.group === "document",
    opensAt: def.opensAt, closesAt: def.closesAt, state: String(row.state), serverNow: Date.now(),
    remaining: Math.max(0, def.attemptLimit + extra - attempts.length),
    attempts: attempts.map(attempt => ({ id: String(attempt.id), status: statusOf(attempt) })),
  };
}

function ownedAttempt(id: string, email: string) {
  return one(`SELECT a.*,v.definition,v.title,v.track FROM ops_assessment_attempts a
    JOIN ops_assessment_versions v ON v.id=a.version_id
    JOIN registrations p ON p.email=a.email
    WHERE a.id=? AND a.email=? AND p.locked_at IS NULL AND p.deleted_at IS NULL AND p.verified_at IS NOT NULL`, id, email);
}

function finish(row: NonNullable<Row>, draft: DraftState, now: number) {
  const result = scoreAssessment(definitionFor(row), draft.answers);
  const changed=write(`UPDATE ops_assessment_attempts SET result=?,draft=?,submitted_at=?,revision=revision+1 WHERE id=? AND submitted_at IS NULL`,
    JSON.stringify(result), JSON.stringify(draft), now, row.id);
  if(!changed.changes || !Object.values(draft.answers).some(answer=>answer.length)) return;
  const day=new Date(Number(row.started_at)+7*3600000).toISOString().slice(0,10);
  const candidates=all(`SELECT r.id FROM ops_roster r JOIN ops_sites s ON s.id=r.site_id
    JOIN ops_event_tests t ON t.site_id=r.site_id
    WHERE r.email=? AND r.checked_at<=? AND s.day=? AND t.track=? AND t.version_id=?
      AND NOT EXISTS(SELECT 1 FROM ops_removed_sites x WHERE x.site_id=r.site_id) LIMIT 2`,
    row.email,row.started_at,day,result.track,row.version_id);
  if(candidates.length!==1) return;
  const member=candidates[0].id;
  const score=result.track==="digital"?result.total:null;
  if(write(`INSERT INTO ops_progress(member_id,track,status,source,score) VALUES(?,?,'done','online',?)
    ON CONFLICT(member_id,track) DO NOTHING`,member,result.track,score).changes){
    write(`INSERT INTO ops_progress_history(member_id,track,status,source,score,actor,recorded)
      VALUES(?,?,'done','online',?,?,?)`,member,result.track,score,"attempt:"+row.id,now);
  }
}

export function startOnlineAssessment(versionId: string, email: string) {
  return withWrite(() => {
    rule(one("SELECT 1 FROM registrations WHERE email=? AND locked_at IS NULL AND deleted_at IS NULL AND verified_at IS NOT NULL", email),
      "Phiên đăng nhập không còn hợp lệ.");
    const row = one("SELECT * FROM ops_assessment_versions WHERE id=?", versionId);
    rule(row, "Bài đánh giá không có sẵn.");
    const now = Date.now();
    const active = one("SELECT id,deadline_at FROM ops_assessment_attempts WHERE version_id=? AND email=? AND submitted_at IS NULL", versionId, email);
    if (active) return String(active.id);
    const def = definitionFor(row);
    rule(row.state === "published" && (!def.opensAt || now >= def.opensAt) && (!def.closesAt || now < def.closesAt),
      "Bài đánh giá hiện không mở lượt làm mới.");
    const count = Number(one("SELECT COUNT(*) AS count FROM ops_assessment_attempts WHERE version_id=? AND email=?", versionId, email)?.count);
    const extra = Number(one("SELECT extra FROM ops_assessment_grants WHERE version_id=? AND email=?", versionId, email)?.extra ?? 0);
    rule(count < def.attemptLimit + extra, "Bạn đã dùng hết lượt làm bài.");
    const deadline = Math.min(def.timed ? now + def.minutes * 60_000 : Infinity, def.closesAt ?? Infinity);
    const questions = def.shuffleQuestions ? shuffled(def.questions) : def.questions;
    const display: DisplayOrder = questions.map(question => {
      const options = (question.type === "ordering" || def.shuffleOptions ? shuffled(question.options) : question.options).map(item => item.id);
      if (question.type === "ordering" && options.every((value, index) => value === question.answer[index])) {
        options.push(options.shift()!);
      }
      return { id: question.id, options, keys: options.map(() => randomUUID()) };
    });
    const id = randomUUID();
    write(`INSERT INTO ops_assessment_attempts(id,version_id,email,started_at,deadline_at,display_order,draft)
      VALUES(?,?,?,?,?,?,?)`, id, versionId, email, now, Number.isFinite(deadline) ? deadline : null, JSON.stringify(display), JSON.stringify(blank));
    return id;
  });
}

export type OnlineAttempt = {
  id: string; versionId: string; title: string; track: AssessmentTrack; status: string; deadline: number | null;
  serverNow: number; revision: number; count: number; answered: number; submittedAt: number | null;
  draft?: DraftState; questions?: PublicQuestion[]; result?: AssessmentResult; recommendations?: AssessmentDefinition["recommendations"];
  activityLinks?: AssessmentDefinition["activityLinks"];
};

export function onlineAssessmentAttempt(id: string, email: string): OnlineAttempt | undefined {
  let row = ownedAttempt(id, email);
  if (!row) return;
  if (statusOf(row) === "expired") {
    withWrite(() => {
      const current = ownedAttempt(id, email);
      if (current && statusOf(current) === "expired") finish(current, parse<DraftState>(current.draft), Number(current.deadline_at));
    });
    row = ownedAttempt(id, email);
    if (!row) return;
  }
  const def = definitionFor(row);
  const draft = parse<DraftState>(row.draft);
  const status = statusOf(row);
  const base = {
    id, versionId: String(row.version_id), title: String(row.title), track: def.track, status,
    deadline: row.deadline_at === null ? null : Number(row.deadline_at), serverNow: Date.now(),
    revision: Number(row.revision), count: def.questions.length, answered: Object.keys(draft.answers).length,
    submittedAt: row.submitted_at === null ? null : Number(row.submitted_at),
  };
  if (status === "released") return { ...base, result: savedResult(row, def), recommendations: def.recommendations, activityLinks: def.activityLinks };
  if (status !== "active") return base;
  const byId = new Map(def.questions.map(question => [question.id, publicQuestion(question)]));
  const order = parse<DisplayOrder>(row.display_order);
  const questions = order.map(({ id, options, keys }) => {
    const question = byId.get(id)!;
    return { ...question, options: options.map((id, index) => ({ ...question.options.find(item => item.id === id)!, id: keys?.[index] ?? id })) };
  });
  return { ...base, draft: translateDraft(draft, order, true), questions };
}

export function persistOnlineAssessment(id: string, email: string, revision: number, value: DraftState, submit = false) {
  return withWrite(() => {
    const row = ownedAttempt(id, email);
    rule(row, "Không tìm thấy lượt làm bài.");
    if (row.submitted_at !== null) return { submitted: true, revision: Number(row.revision) };
    const now = Date.now();
    if (statusOf(row, now) === "expired") {
      finish(row, parse<DraftState>(row.draft), Number(row.deadline_at));
      return { submitted: true, revision: Number(row.revision) + 1 };
    }
    const draft = normalizedDraft(definitionFor(row), translateDraft(value, parse<DisplayOrder>(row.display_order), false));
    const serialized = JSON.stringify(draft);
    const current = Number(row.revision);
    if (revision !== current && (revision !== current - 1 || row.draft !== serialized)) {
      return { conflict: true, revision: current };
    }
    if (submit) {
      finish(row, draft, now);
      return { submitted: true, revision: current + 1 };
    }
    if (row.draft === serialized) return { revision: current };
    write("UPDATE ops_assessment_attempts SET draft=?,revision=revision+1 WHERE id=? AND revision=?",
      serialized, id, current);
    return { revision: current + 1 };
  });
}

export function onlineAssessmentHistory(email: string) {
  return all(`SELECT a.id,a.started_at,a.deadline_at,a.submitted_at,a.released_at,v.title,v.track
    FROM ops_assessment_attempts a JOIN ops_assessment_versions v ON v.id=a.version_id WHERE a.email=?
    ORDER BY a.started_at DESC,a.id LIMIT 30`, email).map(row => ({
    id: String(row.id), title: String(row.title), track: String(row.track), startedAt: Number(row.started_at),
    releasedAt: row.released_at === null ? null : Number(row.released_at), status: statusOf(row),
  }));
}

export function latestReleasedAssessments(email: string) {
  return all(`SELECT id,released_at,result,definition,draft FROM (
      SELECT a.id,a.released_at,a.result,v.definition,a.draft,
        ROW_NUMBER() OVER (PARTITION BY v.track ORDER BY a.released_at DESC,a.id) AS placement
      FROM ops_assessment_attempts a JOIN ops_assessment_versions v ON v.id=a.version_id
      WHERE a.email=? AND a.released_at IS NOT NULL
    ) ranked WHERE placement=1 ORDER BY released_at DESC,id`, email).map(row => ({
    id: String(row.id), releasedAt: Number(row.released_at), result: savedResult(row, definitionFor(row)),
    recommendations: definitionFor(row).recommendations, activityLinks: definitionFor(row).activityLinks,
  }));
}

// The latest Admin assignment for this draft supersedes any previous one.
export function assignedReviewer(id: string) {
  return String(one("SELECT target FROM ops_audit WHERE role IN ('super','administrator') AND action=? ORDER BY id DESC LIMIT 1",
    "assessment.reviewer."+id)?.target ?? "");
}

export function assignReviewer(actor: Actor, id: string, reviewer: string) {
  withWrite(() => {
    rule(["super","administrator"].includes(actor.role) && one("SELECT 1 FROM ops_assessment_versions WHERE id=? AND author=? AND state='draft'",id,actor.id),
      "Chỉ Admin được giao bản nháp của mình.");
    rule(!reviewer || canPublishAssessment(id,reviewer),"Người soạn đề không thể tự thẩm định.");
    recordAudit(actor,"assessment.reviewer."+id,reviewer);
  });
}

function unitAllowsVersion(actor:Actor,id:string) {
  return actor.role==="super" || !one(`SELECT 1 FROM ops_program_units WHERE kind='online' AND program=?
    AND school_id NOT IN (SELECT school_id FROM ops_staff_units WHERE staff=?)`,id,actor.id);
}

function requireVersionAccess(actor: Actor, id?: string) {
  if (id) rule(unitAllowsVersion(actor,id),"Bạn không có quyền với bộ đề này.");
  if (!["super","administrator"].includes(actor.role) && id)
    rule(one("SELECT 1 FROM ops_assessment_versions WHERE id=? AND author=?",id,actor.id),"Bạn không có quyền với bộ đề này.");
}

// Historically question imports logged only the track. Keep unattributed questions private.
function questionFilter(actor: Actor) {
  return ["super","administrator"].includes(actor.role) ? "1=1" :
    "id IN (SELECT target FROM ops_audit WHERE action='assessment.question-create' AND role<>'administrator')";
}

function recordAudit(actor: Actor, action: string, target: string) {
  write("INSERT INTO ops_audit(recorded,actor,role,action,target) VALUES(?,?,?,?,?)", Date.now(), actor.id, actor.role, action, target);
}

export function saveOnlineDefinition(actor: Actor, value: unknown, source?: string, edit?: string, bankIds: string[] = [], demo = false, unit = "") {
  rule(value && typeof value === "object" && "track" in value && (value.track === "digital" || value.track === "career"), "Loại bài đánh giá không hợp lệ.");
  const track = value.track;
  return withWrite(() => {
    requireVersionAccess(actor,edit);
    requireVersionAccess(actor,source);
    const existing = edit ? one("SELECT id,state,family,track FROM ops_assessment_versions WHERE id=?", edit) : undefined;
    if (edit) rule(existing && existing.state === "draft" && existing.track === track, "Chỉ sửa bản nháp cùng loại.");
    const parent = source ? one("SELECT family,track FROM ops_assessment_versions WHERE id=?", source) : undefined;
    if (source) rule(parent && parent.track === track, "Phiên bản gốc không có sẵn.");
    const id = edit ?? (demo ? (track === "digital" ? "8cb0b180-33a1-4194-8808-e86da6c88060" : "8cb0b180-33a1-4194-8808-e86da6c88061") : randomUUID());
    if (demo && one("SELECT id FROM ops_assessment_versions WHERE id=?", id)) return id;
    const family = String(existing?.family ?? parent?.family ?? id);
    const selected = Array.from(new Set(bankIds));
    rule(selected.length <= 150, "Chỉ chọn tối đa 150 câu.");
    const bank = selected.length ? all(`SELECT id,body FROM ops_assessment_questions
      WHERE ${questionFilter(actor)} AND track=? AND archived_at IS NULL AND id IN (${selected.map(() => "?").join(",")})`, track, ...selected) : [];
    const byId = new Map(bank.map(question => [question.id, question]));
    const storedQuestions = selected.map(bankId => {
      const question = byId.get(bankId);
      rule(question, "Câu hỏi ngân hàng không có sẵn.");
      return parse<AssessmentDefinition["questions"][number]>(question.body);
    });
    const definition = validateDefinition(storedQuestions.length ? { ...value, questions: storedQuestions } : value);
    if (existing) {
      rule(write("UPDATE ops_assessment_versions SET title=?,definition=? WHERE id=? AND state='draft' AND published_at IS NULL",
        definition.title, JSON.stringify(definition), id).changes, "Chỉ được chỉnh sửa bản nháp chưa công bố.");
      write("DELETE FROM ops_assessment_question_use WHERE version_id=?", id);
    } else {
      const version = Number(one("SELECT MAX(version) AS version FROM ops_assessment_versions WHERE family=?", family)?.version ?? 0) + 1;
      write(`INSERT INTO ops_assessment_versions(id,family,version,title,track,definition,state,author,created_at)
        VALUES(?,?,?,?,?,?,'draft',?,?)`, id, family, version, definition.title, definition.track, JSON.stringify(definition), actor.id, Date.now());
    }
    for (const questionId of selected) write("INSERT INTO ops_assessment_question_use(question_id,version_id) VALUES(?,?)", questionId, id);
    if (!edit) {
      const school=source ? one("SELECT school_id FROM ops_program_units WHERE kind='online' AND program=?",source)?.school_id : unit;
      if (school) {
        rule(one(`SELECT 1 FROM ops_schools WHERE id=? AND (?=1 OR id IN
          (SELECT school_id FROM ops_staff_units WHERE staff=?))`,school,Number(actor.role==="super"),actor.id),"Đơn vị quản lý không hợp lệ.");
        write("INSERT INTO ops_program_units VALUES('online',?,?)",id,school);
      }
    }
    recordAudit(actor, edit ? "assessment.edit" : "assessment.create", id);
    return id;
  });
}

export function canPublishAssessment(id:string, actor:string){
  return !!one(`SELECT 1 FROM ops_assessment_versions v WHERE v.id=? AND v.author<>?
    AND NOT EXISTS(SELECT 1 FROM ops_audit a WHERE a.target=v.id AND a.actor=? AND a.action IN ('assessment.edit','assessment.rename'))`,id,actor,actor);
}

export function setOnlineState(actor: Actor, id: string, state: string) {
  withWrite(() => {
    const row = one("SELECT * FROM ops_assessment_versions WHERE id=?", id);
    rule(row, "Không tìm thấy bộ đề.");
    const delegated = row.author==="administrator" && row.state==="draft" && state==="published" &&
      ["super","operations"].includes(actor.role) && assignedReviewer(id)===actor.id;
    rule(unitAllowsVersion(actor,id),"Bạn không có quyền với bộ đề này.");
    if (!delegated) requireVersionAccess(actor,id);
    const transitions: Record<string, string[]> = { draft: ["published", "archived"], published: ["closed"], closed: ["archived"], archived: [] };
    rule(transitions[String(row.state)].includes(state), "Chuyển trạng thái không hợp lệ.");
    if (state === "published") {
      rule(canPublishAssessment(id,actor.id),"Cần người khác thẩm định và công bố bộ đề do bạn soạn hoặc chỉnh sửa.");
      validateDefinition(definitionFor(row));
      if (!delegated && !["super","administrator"].includes(actor.role)) rule(!one("SELECT 1 FROM ops_assessment_versions WHERE family=? AND author='administrator' AND state='published'",row.family),"Không thể thay thế bộ đề của Admin.");
      write("UPDATE ops_assessment_versions SET state='closed' WHERE family=? AND id<>? AND state='published'", row.family, id);
    }
    write("UPDATE ops_assessment_versions SET state=?,published_at=? WHERE id=?",
      state, state === "published" ? Date.now() : row.published_at, id);
    recordAudit(actor, `assessment.${state}`, id);
  });
}

function finalizeExpired(versionId: string) {
  const now = Date.now();
  const expired = all(`SELECT a.*,v.definition FROM ops_assessment_attempts a JOIN ops_assessment_versions v ON v.id=a.version_id
    WHERE a.version_id=? AND a.submitted_at IS NULL AND a.deadline_at<=? ORDER BY a.deadline_at LIMIT 100`, versionId, now);
  for (const row of expired) finish(row, parse<DraftState>(row.draft), Number(row.deadline_at));
  return expired.length;
}

export function closeExpiredAttempts(){
  let count=0;
  for(let batch=0;batch<20;batch++){
    const next=one("SELECT version_id FROM ops_assessment_attempts WHERE submitted_at IS NULL AND deadline_at<=? ORDER BY deadline_at LIMIT 1",Date.now());
    if(!next) break;
    count+=finalizeOnlineAssessment({id:"cron",role:"system"},String(next.version_id));
  }
  return count;
}

export function finalizeOnlineAssessment(actor: Actor, id: string) {
  if (actor.role!=="system") requireVersionAccess(actor,id);
  return withWrite(() => {
    const count = finalizeExpired(id);
    if (count) recordAudit(actor, "assessment.expire", id);
    return count;
  });
}

export function releaseOnlineAttempts(actor: Actor, versionId: string, attemptId?: string) {
  requireVersionAccess(actor,versionId);
  return withWrite(() => {
    finalizeExpired(versionId);
    const changed = write(`UPDATE ops_assessment_attempts SET released_at=?
      WHERE version_id=? AND submitted_at IS NOT NULL AND released_at IS NULL AND (? IS NULL OR id=?)`,
    Date.now(), versionId, attemptId ?? null, attemptId ?? null).changes;
    if (changed) recordAudit(actor, "assessment.release", attemptId ?? versionId);
    return changed;
  });
}

export function grantOnlineAttempt(actor: Actor, versionId: string, attemptId: string) {
  requireVersionAccess(actor,versionId);
  withWrite(() => {
    const row = one("SELECT email FROM ops_assessment_attempts WHERE id=? AND version_id=?", attemptId, versionId);
    rule(row, "Không tìm thấy lượt làm bài.");
    const current = Number(one("SELECT extra FROM ops_assessment_grants WHERE email=? AND version_id=?", row.email, versionId)?.extra ?? 0);
    rule(current < 20, "Đã đạt giới hạn lượt cấp thêm.");
    write(`INSERT INTO ops_assessment_grants(version_id,email,extra) VALUES(?,?,?)
      ON CONFLICT(version_id,email) DO UPDATE SET extra=excluded.extra`, versionId, row.email, current + 1);
    recordAudit(actor, "assessment.grant", attemptId);
  });
}

export function renameOnlineVersion(actor: Actor, id: string, title: string) {
  requireVersionAccess(actor,id);
  withWrite(() => {
    const row = one("SELECT definition FROM ops_assessment_versions WHERE id=?", id);
    rule(row, "Không tìm thấy bộ đề.");
    const name = title.trim();
    rule(name && name.length <= 160, "Tên bộ đề cần từ 1 đến 160 ký tự.");
    rule(write("UPDATE ops_assessment_versions SET title=?,definition=? WHERE id=? AND state='draft' AND published_at IS NULL",
      name, JSON.stringify({ ...definitionFor(row), title: name }), id).changes, "Chỉ được đổi tên bản nháp chưa công bố.");
    recordAudit(actor, "assessment.rename", id);
  });
}

export function deleteOnlineVersion(actor: Actor, id: string) {
  requireVersionAccess(actor,id);
  rule(["super","administrator"].includes(actor.role), "Chỉ quản trị viên được xóa bộ đề.");
  withWrite(() => {
    const version = one("SELECT state,published_at FROM ops_assessment_versions WHERE id=?", id);
    rule(version, "Không tìm thấy bộ đề.");
    if (version.published_at != null || one("SELECT id FROM ops_assessment_attempts WHERE version_id=? LIMIT 1", id)) {
      write("UPDATE ops_assessment_versions SET state='archived' WHERE id=?", id);
      recordAudit(actor, "assessment.hide", id);
      return;
    }
    write("DELETE FROM ops_assessment_question_use WHERE version_id=?", id);
    write("DELETE FROM ops_assessment_grants WHERE version_id=?", id);
    rule(write("DELETE FROM ops_assessment_versions WHERE id=? AND published_at IS NULL AND state IN ('draft','archived')", id).changes,
      "Không thể xóa phiên bản đã công bố hoặc không còn tồn tại.");
    write("DELETE FROM ops_program_units WHERE kind='online' AND program=?",id);
    recordAudit(actor, "assessment.delete", id);
  });
}

export function assessmentAttemptReview(versionId: string, id: string) {
  const row = one(`SELECT a.*,v.definition FROM ops_assessment_attempts a JOIN ops_assessment_versions v ON v.id=a.version_id
    WHERE a.version_id=? AND a.id=?`, versionId, id);
  if (!row) return;
  return { email: String(row.email), started: Number(row.started_at), submitted: row.submitted_at, released: row.released_at,
    order: parse<DisplayOrder>(row.display_order), answers: parse<DraftState>(row.draft).answers,
    result: row.result ? savedResult(row, definitionFor(row)) : undefined };
}

export function assessmentVersions(actor: Actor) {
  const restricted = !["super","administrator"].includes(actor.role);
  return all(`SELECT id,title,track,state,version,published_at,author,
    CASE WHEN EXISTS (SELECT 1 FROM ops_audit WHERE target=v.id AND action='assessment.hide') THEN 1 ELSE 0 END AS hidden
    FROM ops_assessment_versions v
    WHERE (?=1 OR v.id NOT IN (SELECT program FROM ops_program_units WHERE kind='online'
      AND school_id NOT IN (SELECT school_id FROM ops_staff_units WHERE staff=?)))
      AND (?=1 OR v.author<>'administrator' OR (v.state='draft' AND ?=(
      SELECT a.target FROM ops_audit a WHERE a.role IN ('super','administrator') AND a.action='assessment.reviewer.' || v.id
      ORDER BY a.id DESC LIMIT 1)))
    ORDER BY created_at DESC,id`,Number(actor.role==="super"),actor.id,Number(!restricted),actor.id);
}

export function assessmentVersion(id: string, actor: Actor, review = false) {
  const row = one("SELECT * FROM ops_assessment_versions WHERE id=?", id);
  if (!row || !unitAllowsVersion(actor,id)) return;
  const reviewOnly = !["super","administrator"].includes(actor.role) && row.author!==actor.id;
  if (reviewOnly && row.author==="administrator" && !(review && row.state==="draft" && assignedReviewer(id)===actor.id)) return;
  const definition = definitionFor(row);
  const fromBank = new Set(all("SELECT question_id FROM ops_assessment_question_use WHERE version_id=?", id).map(item => String(item.question_id)));
  return { id, reviewOnly, delegated:reviewOnly && row.author==="administrator", author:String(row.author), version: Number(row.version), state: String(row.state), definition,
    bankIds: definition.questions.map(question => question.id).filter(questionId => fromBank.has(questionId)) };
}

export function assessmentAttempts(versionId: string, search = "", state = "", limit = 25, page = 1) {
  const filter = state === "active" ? "AND submitted_at IS NULL" : state === "submitted" ? "AND submitted_at IS NOT NULL AND released_at IS NULL" :
    state === "released" ? "AND released_at IS NOT NULL" : "";
  const like = `%${search.toLowerCase().replace(/[!%_]/g, "!$&")}%`;
  const where = `FROM ops_assessment_attempts a JOIN registrations r ON r.email=a.email WHERE a.version_id=?
    AND (LOWER(a.email) LIKE ? ESCAPE '!' OR LOWER(r.last_name || ' ' || r.first_name) LIKE ? ESCAPE '!') ${filter}`;
  const total = Number(one(`SELECT COUNT(*) AS count ${where}`, versionId, like, like)?.count);
  const pageNumber = Math.min(Number.isSafeInteger(page) ? Math.max(1, page) : 1, Math.max(1, Math.ceil(total / limit)));
  const now = Date.now();
  const version = one("SELECT definition FROM ops_assessment_versions WHERE id=?", versionId);
  const definition = version && definitionFor(version);
  return { total, page: pageNumber, rows: all(`SELECT a.id,a.email,r.first_name,r.last_name,a.started_at,a.deadline_at,a.submitted_at,a.released_at,a.result,a.draft ${where}
    ORDER BY a.started_at DESC,a.id LIMIT ? OFFSET ?`, versionId, like, like, limit, (pageNumber - 1) * limit)
    .map(row => ({ id: row.id, email: row.email, name: [row.last_name, row.first_name].filter(Boolean).join(" "),
      started_at: row.started_at, deadline_at: row.deadline_at, submitted_at: row.submitted_at,
      released_at: row.released_at, result: row.result && definition ? JSON.stringify(savedResult(row, definition)) : null,
      draft: row.draft, status: statusOf(row, now) })) };
}

export function onlineAssessmentDashboard(versionId: string, deliveryMode: string) {
  const audience = all(`SELECT COALESCE(s.label,'Chưa có thông tin trường') AS school, COUNT(*) AS eligible,
    SUM(CASE WHEN p.email IS NULL THEN 1 ELSE 0 END) AS unstarted,
    SUM(CASE WHEN p.completed=1 THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN p.active=1 THEN 1 ELSE 0 END) AS working
    FROM registrations r
    LEFT JOIN ops_school_members m ON m.email=r.email LEFT JOIN ops_schools s ON s.id=m.school_id
    LEFT JOIN (SELECT email, MAX(CASE WHEN submitted_at IS NOT NULL THEN 1 ELSE 0 END) AS completed,
      MAX(CASE WHEN submitted_at IS NULL AND (deadline_at IS NULL OR deadline_at>?) THEN 1 ELSE 0 END) AS active
      FROM ops_assessment_attempts WHERE version_id=? GROUP BY email) p ON p.email=r.email
    WHERE r.delivery_mode=? AND r.verified_at IS NOT NULL AND r.locked_at IS NULL AND r.deleted_at IS NULL
    GROUP BY s.label ORDER BY s.label`, Date.now(), versionId, deliveryMode);
  const totals = one(`SELECT COUNT(DISTINCT email) AS people, COUNT(*) AS attempts,
    SUM(CASE WHEN submitted_at IS NULL AND (deadline_at IS NULL OR deadline_at>?) THEN 1 ELSE 0 END) AS active,
    SUM(CASE WHEN submitted_at IS NULL AND deadline_at<=? THEN 1 ELSE 0 END) AS expired,
    COUNT(submitted_at) AS submitted, COUNT(released_at) AS released FROM ops_assessment_attempts WHERE version_id=?`, Date.now(), Date.now(), versionId);
  const json = (key: "total" | "level" | "holland") => process.env.TECHFEST_DATABASE_URL
    ? `(result::jsonb ->> '${key}')` : `json_extract(result,'$.${key}')`;
  const aggregates = all(`SELECT ${json("level")} AS level, SUBSTR(${json("holland")},1,1) AS interest,
    COUNT(*) AS count, SUM(CAST(${json("total")} AS INTEGER)) AS score
    FROM ops_assessment_attempts WHERE version_id=? AND released_at IS NOT NULL GROUP BY 1,2`, versionId);
  const levels = Object.fromEntries(aggregates.filter(row => row.level !== null).map(row => [String(row.level), Number(row.count)]));
  const interests = Object.fromEntries(aggregates.filter(row => row.interest).map(row => [String(row.interest), Number(row.count)]));
  const digitalCount = Object.values(levels).reduce((sum, count) => sum + count, 0);
  const sum = aggregates.reduce((total, row) => total + Number(row.score ?? 0), 0);
  return {
    people: Number(totals?.people ?? 0), attempts: Number(totals?.attempts ?? 0), active: Number(totals?.active ?? 0),
    expired: Number(totals?.expired ?? 0), submitted: Number(totals?.submitted ?? 0), released: Number(totals?.released ?? 0),
    eligible: audience.reduce((sum, row) => sum + Number(row.eligible), 0),
    unstarted: audience.reduce((sum, row) => sum + Number(row.unstarted), 0),
    completed: audience.reduce((sum, row) => sum + Number(row.completed), 0),
    working: audience.reduce((sum, row) => sum + Number(row.working), 0),
    digitalAverage: digitalCount ? Math.round(sum / digitalCount) : null, levels, interests, audience,
  };
}

export function bankQuestions(track: AssessmentTrack, search = "", page = 1, archived = false, size = 25, group = "", difficulty = "", actor: Actor) {
  const like = `%${search.toLowerCase().replace(/[!%_]/g, "!$&")}%`;
  const json = (name: "group" | "difficulty") => process.env.TECHFEST_DATABASE_URL
    ? `(body::jsonb ->> '${name}')` : `json_extract(body,'$.${name}')`;
  const args = [track, like, ...(group ? [group] : []), ...(difficulty ? [difficulty] : [])];
  const where = `FROM ops_assessment_questions WHERE ${questionFilter(actor)} AND track=? AND LOWER(body) LIKE ? ESCAPE '!' AND archived_at IS ${archived ? "NOT " : ""}NULL
    ${group ? `AND ${json("group")}=?` : ""} ${difficulty ? `AND ${json("difficulty")}=?` : ""}`;
  const total = Number(one(`SELECT COUNT(*) AS count ${where}`, ...args)?.count);
  const pageNumber = Math.min(Number.isSafeInteger(page) ? Math.max(1, page) : 1, Math.max(1, Math.ceil(total / size)));
  const items = all(`SELECT id,body,(SELECT actor FROM ops_audit WHERE target=ops_assessment_questions.id AND action='assessment.question-create' ORDER BY id LIMIT 1) AS creator ${where} ORDER BY updated_at DESC,id LIMIT ? OFFSET ?`, ...args, size, (pageNumber - 1) * size)
    .map(row => ({ id: String(row.id), editable:["super","administrator"].includes(actor.role) || row.creator===actor.id, question: parse<AssessmentDefinition["questions"][number]>(row.body) }));
  return { items, total, page: pageNumber };
}

export function bankQuestion(id: string, actor: Actor) {
  const row = one(`SELECT id,track,body,archived_at FROM ops_assessment_questions WHERE id=? AND ${questionFilter(actor)} AND (?=1 OR ?=(SELECT actor FROM ops_audit WHERE target=ops_assessment_questions.id AND action='assessment.question-create' ORDER BY id LIMIT 1))`, id, Number(["super","administrator"].includes(actor.role)),actor.id);
  return row && { id, track: row.track as AssessmentTrack, body: String(row.body), archived: row.archived_at !== null };
}

export function saveBankQuestions(actor: Actor, track: AssessmentTrack, entries: unknown[], id?: string, media?: { id: string; bytes: Buffer }) {
  rule(entries.length > 0 && entries.length <= 150 && (!id || entries.length === 1), "Số câu hỏi không hợp lệ.");
  const questions = entries.map((value, index) => validateQuestion(value, track, index + 1));
  return withWrite(() => {
    if (id) rule(bankQuestion(id,actor),"Không có quyền sửa câu hỏi.");
    if (media) write("INSERT INTO ops_assessment_media(id,content) VALUES(?,?)", media.id, media.bytes);
    for (const question of questions) {
      const storedId = id ?? randomUUID();
      if (!id) recordAudit(actor,"assessment.question-create",storedId);
      const body = JSON.stringify({ ...question, id: storedId });
      if (id) rule(write("UPDATE ops_assessment_questions SET body=?,updated_at=? WHERE id=? AND track=? AND archived_at IS NULL",
        body, Date.now(), id, track).changes, "Câu hỏi không còn chỉnh sửa được.");
      else write("INSERT INTO ops_assessment_questions(id,track,body,updated_at) VALUES(?,?,?,?)", storedId, track, body, Date.now());
    }
    recordAudit(actor, id ? "assessment.question-edit" : "assessment.question-import", id ?? track);
  });
}

export function removeBankQuestion(actor: Actor, id: string, deleteQuestion: boolean) {
  withWrite(() => {
    rule(bankQuestion(id,actor),"Không có quyền xóa câu hỏi.");
    if (deleteQuestion) {
      rule(write(`DELETE FROM ops_assessment_questions WHERE id=? AND NOT EXISTS
        (SELECT 1 FROM ops_assessment_question_use WHERE question_id=?)`, id, id).changes,
      "Chỉ xóa câu chưa từng dùng trong bộ đề.");
    } else rule(write("UPDATE ops_assessment_questions SET archived_at=? WHERE id=? AND archived_at IS NULL", Date.now(), id).changes,
      "Câu hỏi đã được lưu trữ.");
    recordAudit(actor, deleteQuestion ? "assessment.question-delete" : "assessment.question-archive", id);
  });
}

export function onlineAssessmentMedia(id: string, actor?: Actor) {
  const pattern = '%"/media-danh-gia/'+id+'"%';
  const staff = actor && (["super","administrator"].includes(actor.role) ||
    one(`SELECT 1 FROM ops_assessment_questions WHERE ${questionFilter(actor)} AND body LIKE ?`,pattern) ||
    one(`SELECT 1 FROM ops_assessment_versions v WHERE definition LIKE ? AND
      (author<>'administrator' OR (state='draft' AND ?=(SELECT a.target FROM ops_audit a
        WHERE a.role IN ('super','administrator') AND a.action='assessment.reviewer.' || v.id ORDER BY a.id DESC LIMIT 1)))`,pattern,actor.id));
  return one(`SELECT content FROM ops_assessment_media WHERE id=? AND (?=1 OR EXISTS (
    SELECT 1 FROM ops_assessment_versions WHERE published_at IS NOT NULL AND definition LIKE ?
  ))`, id, staff ? 1 : 0, pattern)?.content;
}

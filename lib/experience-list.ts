import { visibleResource, isAdministrator, rows, globalOperator, scopeFilter, siteScope, schoolScope, can, type Viewer } from "./admin-operations";
import { workScope, allowed, catalog, check, taskById } from "./experience";
import { stages, stamp } from "./experience-model";
export type Filters = Record<string, string | undefined>;
export const size = 10;
export function pageOf(f: Filters) {
  return Math.min(100000, Math.max(1, Math.floor(Number(f.xpPage) || 1)));
}
export function listPeople(v: Viewer, f: Filters, all = false) {
  const t = taskById(f.xp ?? "");
  check(allowed(v, t));
  const scope=workScope(v);
  const conditions = ["p.activity=?",scope.sql];
  const values: (string | number)[] = [t.id,...scope.values];
  if (f.find) {
    conditions.push(
      "LOWER(r.first_name || ' ' || r.last_name || ' ' || r.first_name || ' ' || p.code || ' ' || p.school || ' ' || p.classroom || ' ' || w.team) LIKE LOWER(?)",
    );
    values.push("%" + f.find.slice(0, 120) + "%");
  }
  if (f.mentor && isAdministrator(v)) {
    conditions.push(`(EXISTS(SELECT 1 FROM ops_audit log WHERE log.action='experience.configure' AND log.target=w.activity AND log.actor=?)
      OR EXISTS(SELECT 1 FROM ops_experience_marks marks WHERE marks.work=w.id AND marks.actor=?))`);
    values.push(f.mentor, f.mentor);
  }
  for (const key of ["from", "to"] as const) {
    const time = Date.parse(f[key] + (key === "from" ? "T00:00:00+07:00" : "T23:59:59.999+07:00"));
    if (Number.isFinite(time)) {
      conditions.push("w.registered " + (key === "from" ? ">=" : "<=") + " ?");
      values.push(time);
    }
  }
  const where: string[] = [];
  if (f.stage === "submitted") where.push("submitted IS NOT NULL");
  else if (f.stage) {
    where.push("stage=?");
    values.push(f.stage);
  }
  if (f.result === "published") where.push("stage='released'");
  if (f.result === "pending") where.push("stage<>'released'");
  const sql = `WITH people AS (
    SELECT p.code,p.school,p.classroom,w.team,w.registered,w.id,w.owner,p.email,
      COALESCE(NULLIF(TRIM(r.last_name || ' ' || r.first_name),''),p.email) AS name,COALESCE(s.submitted,a.submitted_at) AS submitted,
      COALESCE(w.result,a.result) AS result,s.link,
      (SELECT COUNT(*) FROM ops_experience_photos z WHERE z.work=w.id AND z.version=s.version) AS images,
      CASE WHEN w.released IS NOT NULL OR a.released_at IS NOT NULL THEN 'released'
       WHEN a.submitted_at IS NOT NULL THEN 'graded' WHEN a.id IS NOT NULL THEN 'active' ELSE w.state END AS stage,
      (SELECT m.detail FROM ops_experience_marks m WHERE m.work=w.id AND m.action='finish' AND m.version=w.version ORDER BY revision DESC LIMIT 1) AS mark
    FROM ops_experience_members p JOIN registrations r ON r.email=p.email JOIN ops_experience_work w ON w.id=p.work
    JOIN ops_experiences t ON t.id=w.activity
    LEFT JOIN ops_experience_versions s ON s.work=w.id AND s.version=w.version AND s.submitted IS NOT NULL
    LEFT JOIN ops_assessment_attempts a ON a.id=(SELECT x.id FROM ops_assessment_attempts x WHERE x.email=p.email AND x.version_id=t.version_id ORDER BY x.started_at DESC LIMIT 1)
    WHERE ${conditions.join(" AND ")})
    SELECT * FROM people ${where.length ? "WHERE " + where.join(" AND ") : ""}`;
  const total = Number(rows("SELECT COUNT(*) AS n FROM (" + sql + ") AS matches", ...values)[0].n);
  const data = rows(
    sql + " ORDER BY registered DESC,id,email" + (all ? "" : " LIMIT ? OFFSET ?"),
    ...values,
    ...(all ? [] : [size, (pageOf(f) - 1) * size]),
  );
  const names = rows(
    `SELECT s.label FROM ops_experience_mentors a JOIN ops_staff s ON a.mentor=s.id WHERE activity=? AND ${scopeFilter("s.scope","school")}`,
    t.id,schoolScope(v),
  )
    .map((x) => x.label)
    .join(", ");
  return {
    total,
    data: data.map((row) => {
      const result = JSON.parse(String(row.result || row.mark || "{}"));
      return {
        id: String(row.id),
        stage: String(row.stage),
        cells: [
          row.code,
          row.name,
          row.school,
          row.classroom,
          row.team,
          stamp(Number(row.registered)),
          stages[String(row.stage)],
          stamp(Number(row.submitted)),
          String(row.images) + (row.link ? " + liên kết" : ""),
          result.score ?? result.total,
          names,
        ].map((x) => String(x ?? "—")),
      };
    }),
  };
}
export const headings = [
  "Mã tham gia",
  "Họ và tên",
  "Trường",
  "Lớp",
  "Đội",
  "Đăng ký",
  "Trạng thái",
  "Nộp bài",
  "Minh chứng",
  "Điểm",
  "Mentor",
];
export function activityStats(v: Viewer) {
  const scope=workScope(v);
  return rows(`SELECT p.activity,COUNT(*) AS people,
    SUM(CASE WHEN w.state='new' AND a.id IS NULL THEN 1 ELSE 0 END) AS untouched,
    SUM(CASE WHEN w.version>0 AND (s.submitted IS NOT NULL OR w.version>1) OR a.submitted_at IS NOT NULL THEN 1 ELSE 0 END) AS submitted,
    COUNT(DISTINCT CASE WHEN w.state IN ('sent','grading') THEN w.id END) AS waiting,
    COUNT(DISTINCT CASE WHEN w.state='graded' OR a.submitted_at IS NOT NULL THEN w.id END) AS graded,
    SUM(CASE WHEN w.released IS NOT NULL OR a.submitted_at IS NOT NULL THEN 1 ELSE 0 END) AS complete
    FROM ops_experience_members p JOIN ops_experience_work w ON p.work=w.id
    JOIN ops_experiences t ON t.id=p.activity
    LEFT JOIN ops_experience_versions s ON s.work=w.id AND s.version=w.version
    LEFT JOIN ops_assessment_attempts a ON a.id=(SELECT x.id FROM ops_assessment_attempts x WHERE x.email=p.email AND x.version_id=t.version_id ORDER BY x.started_at DESC LIMIT 1)
    WHERE ${scope.sql} GROUP BY p.activity`,...scope.values);
}
export function missingRoster(v: Viewer, f: Filters) {
  check(can(v, "tests") && (globalOperator(v) || v.role === "school" || v.role === "coordinator"));
  const track = f.missing === "career" ? "career" : "digital";
  let from = ` FROM ops_roster r JOIN ops_groups g ON g.id=r.group_id JOIN ops_schools h ON g.school_id=h.id
    JOIN registrations u ON u.email=r.email JOIN ops_sites s ON s.id=r.site_id
    WHERE ${visibleResource(v,"events","r.site_id")} AND r.site_id NOT IN (SELECT site_id FROM ops_removed_sites) AND ${scopeFilter("r.site_id")} AND ${scopeFilter("g.school_id", "school")}`;
  // The roster also covers assessments taken outside the optional digital activity.
  const digital = track === "digital" ? catalog().find(task => task.id === "digital") : null;
  const args = [siteScope(v), schoolScope(v)];
  if (digital?.site) {
    from += " AND r.site_id=?";
    args.push(digital.site);
  }
  const required = digital?.quiz ? [digital.quiz] : [];
  const total = Number(rows("SELECT COUNT(*) AS n" + from, ...args)[0].n);
  const incomplete =
    from +
    ` AND NOT EXISTS(SELECT 1 FROM ops_progress p WHERE p.member_id=r.id AND p.track=? AND p.status='done')
    AND NOT EXISTS(SELECT 1 FROM ops_assessment_attempts a JOIN ops_assessment_versions b ON a.version_id=b.id
      WHERE a.email=r.email AND b.track=? AND a.submitted_at IS NOT NULL ${required.length ? "AND b.id=?" : ""})`;
  const pending = Number(rows("SELECT COUNT(*) AS n" + incomplete, ...args, track, track, ...required)[0].n);
  return {
    total,
    pending,
    data: rows(
      "SELECT r.code,u.last_name || ' ' || u.first_name AS name,h.label AS school,s.label AS site" +
        incomplete +
        " ORDER BY r.code LIMIT ? OFFSET ?",
      ...args,
      track,
      track,
      ...required,
      size,
      (pageOf(f) - 1) * size,
    ),
  };
}

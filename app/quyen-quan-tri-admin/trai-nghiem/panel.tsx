import { UsersRound, BriefcaseBusiness, ChevronLeft, ChevronRight, Download, ListChecks, Monitor, Search, SlidersHorizontal, RotateCcw } from "lucide-react";
import "./activity-list.css";
import { ChevronDown, Layers, ListFilter, UserRound, type LucideIcon } from "lucide-react";
import ActivityQR from "./activity-qr";
import Form from "next/form";
import Link from "next/link";
import { adminPath } from "@/lib/admin-path";
import { configuredAdmin, isAdministrator, ownsResource, visibleResource, globalOperator, rows, type Viewer } from "@/lib/admin-operations";

import { schoolScope, scopeFilter } from "@/lib/admin-operations";
import { allowed, catalog, mentors, quizOptions } from "@/lib/experience";
import { clusters, stages, registrationStatus } from "@/lib/experience-model";
import { listPeople, activityStats, missingRoster, pageOf, size, type Filters } from "@/lib/experience-list";
import { AssignMentors, QuizDraft, Settings, ReviewButton } from "./editor";
import "../../trai-nghiem/experience.css";

function FilterField({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return <span className="xp-select">
    <Icon size={17} aria-hidden />
    {children}
    <ChevronDown size={16} aria-hidden />
  </span>;
}

function search(f: Filters) {
  const query = new URLSearchParams({ m: "experiences" });
  for (const key of ["xp", "find", "mentor", "from", "to", "stage", "result", "group", "missing", "xpPage"])
    if (f[key]) query.set(key, f[key]!);
  return query.toString();
}
const url = (f: Filters) => adminPath + "?" + search(f) + "#experiences";
function Pages({ f, total }: { f: Filters; total: number }) {
  const page = pageOf(f);
  return (
    <nav aria-label="Trang hoạt động" className="xp-pages">
      <span>{total ? (page-1)*size+1 : 0}–{Math.min(page*size,total)} trong {total} kết quả</span>
      <div>
        {page > 1 && <Link aria-label="Trang trước" href={url({ ...f, xpPage: String(page - 1) })}><ChevronLeft size={17}/></Link>}
        <strong>Trang {page} / {Math.max(1, Math.ceil(total / size))}</strong>
        {page * size < total && <Link aria-label="Trang sau" href={url({ ...f, xpPage: String(page + 1) })}><ChevronRight size={17}/></Link>}
      </div>
    </nav>
  );
}
function Table({ columns, children }: { columns: string[]; children: React.ReactNode }) {
  return (
    <div className="table-scroll">
      <table className="assessment-table xp-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export default function ExperiencePanel({ v, f }: { v: Viewer; f: Filters }) {
  const manager = globalOperator(v);
  const overview = manager || v.role === "school" || v.role === "coordinator";
  const page = pageOf(f),
    offset = (page - 1) * size;
  const missing = overview && (f.missing || !manager) ? (f.missing === "career" ? "career" : "digital") : "";
  const links = (
    <div className="xp-tools">
      <nav className="xp-tabs" aria-label="Chế độ xem hoạt động">
        {(manager || v.role==="mentor") && <Link href={url({})} aria-current={!missing ? "page" : undefined}><ListChecks size={17}/>Danh sách hoạt động</Link>}
        {overview && <>
          <Link href={url({missing:"digital"})} aria-current={missing==="digital" ? "page" : undefined}><Monitor size={16}/>Thiếu bài năng lực số</Link>
          <Link href={url({missing:"career"})} aria-current={missing==="career" ? "page" : undefined}><BriefcaseBusiness size={16}/>Thiếu bài nghề nghiệp</Link>
        </>}
      </nav>
      {manager && !missing && !f.xp && <QuizDraft/>}
    </div>
  );
  if (overview && (f.missing || !manager)) {
    const result = missingRoster(v, f);
    return (
      <div id="experiences" className="xp xp-stack">
        {links}
        <h3>
          {f.missing === "career" ? "Nghề nghiệp" : "Năng lực số"} · {result.total - result.pending}/{result.total} suất
          đã hoàn thành ({result.total ? Math.round((100 * (result.total - result.pending)) / result.total) : 0}%)
        </h3>
        <Table columns={["Mã tham gia", "Học sinh còn thiếu bài", "Trường", "Ngày hội"]}>
          {result.data.map((p) => (
            <tr key={p.code}>
              <td>{p.code}</td>
              <td>{p.name}</td>
              <td>{p.school}</td>
              <td>{p.site}</td>
            </tr>
          ))}
        </Table>
        {!result.pending && <p className="xp-no-match">{result.total ? "Không có học sinh thiếu bài." : "Chưa có học sinh trong danh sách."}</p>}
        <Pages f={f} total={result.pending} />
      </div>
    );
  }
  const all = catalog().filter(t => allowed(v,t));
  const selected = all.find((t) => t.id === f.xp);
  const assignments = rows(
    `SELECT a.activity,s.id,s.label FROM ops_experience_mentors a JOIN ops_staff s ON a.mentor=s.id WHERE ${scopeFilter("s.scope","school")} ORDER BY s.label`,schoolScope(v),
  ).filter((r) => all.some((t) => t.id === r.activity) && (!selected || r.activity === selected.id));
  const accounts = isAdministrator(v) ? [
    ...(["administrator", "super"] as const).flatMap(kind => {
      const account = configuredAdmin(kind);
      return account?.active ? [{ id: account.id, username: account.username, role: account.role }] : [];
    }),
    ...rows("SELECT id,username,role FROM ops_staff WHERE active=1 AND role IN ('super','administrator') ORDER BY role DESC,username"),
  ] : [];
  const accountActivities = f.mentor && !selected && isAdministrator(v) ? new Set(rows(
    `SELECT target AS activity FROM ops_audit WHERE action='experience.configure' AND actor=?
      UNION SELECT w.activity FROM ops_experience_work w JOIN ops_experience_marks m ON m.work=w.id WHERE m.actor=?`,
    f.mentor, f.mentor,
  ).map(row => row.activity)) : null;
  const filter = (
    <Form key={search(f)} className="xp-filters" data-participants={!!selected} role="search" aria-label="Bộ lọc hoạt động" action={adminPath + "#experiences"}>
      <input type="hidden" name="m" value="experiences" />
      <label className="xp-find">{selected && <span>Tìm kiếm</span>}<Search size={17} aria-hidden/>
      <input type="search"
        aria-label="Tìm hoạt động hoặc người tham gia"
        name="find"
        defaultValue={f.find}
        placeholder={selected ? "Tên, mã, trường…" : "Tìm tên hoạt động…"}
      /></label>
      {isAdministrator(v) && <label className="xp-mentor-filter">{selected && <span>Tài khoản</span>}
      <FilterField icon={UserRound}>
      <select name="mentor" aria-label="Lọc theo tài khoản" defaultValue={f.mentor}>
        <option value="">Tất cả tài khoản</option>
        {accounts.map(account => (
          <option key={account.id} value={String(account.id)}>
            {account.username} · {account.role === "super" ? "Super Admin" : "Admin"}
          </option>
        ))}
      </select>
      </FilterField></label>}
      {selected ? (
        <>
          <input type="hidden" name="xp" value={selected.id} />
          <label>Trạng thái bài<select name="stage" aria-label="Trạng thái bài" defaultValue={f.stage}>
            <option value="">Tất cả trạng thái</option>
            <option value="submitted">Tất cả bài đã nộp</option>
            {Object.entries(stages).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select></label>
          <label>Kết quả<select name="result" aria-label="Công bố" defaultValue={f.result}>
            <option value="">Mọi kết quả</option>
            <option value="published">Đã công bố</option>
            <option value="pending">Chưa công bố</option>
          </select></label>
          <label>
            Đăng ký từ
            <input type="date" name="from" defaultValue={f.from} />
          </label>
          <label>
            Đăng ký đến
            <input type="date" name="to" defaultValue={f.to} />
          </label>
        </>
      ) : (
        <>
          <FilterField icon={Layers}>
          <select name="group" aria-label="Lọc cụm" defaultValue={f.group}>
            <option value="">Cả ba cụm</option>
            {Object.keys(clusters).map((g) => (
              <option value={g} key={g}>
                Cụm {g}
              </option>
            ))}
          </select>
          </FilterField>
          <FilterField icon={ListFilter}>
          <select name="stage" defaultValue={f.stage} aria-label="Đăng ký">
            <option value="">Mọi trạng thái</option>
            {["Đang mở", "Chưa mở", "Hết hạn đăng ký", "Hết suất", "Đã kết thúc"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          </FilterField>
        </>
      )}
      {(selected || f.find || f.mentor || f.stage || f.group || f.result || f.from || f.to) &&
        <Link className="xp-clear" href={url({xp:selected?.id})}><RotateCcw size={15}/>Xóa lọc</Link>}
      <button><SlidersHorizontal size={16}/>Lọc</button>
    </Form>
  );
  if (selected) {
    const { total, data } = listPeople(v, f);
    return (
      <div id="experiences" className="xp xp-stack xp-participants">
        {links}
        <div className="xp-tools">
          <h3>{selected.title} · {f.stage === "submitted" ? "Danh sách bài nộp" : "Người tham gia"}</h3>
          <div className="xp-list-actions">
            <a className="xp-export" href={adminPath + "/trai-nghiem/xlsx?" + search(f)}><Download size={16}/>Xuất Excel theo bộ lọc</a>
            {manager && ownsResource(v,"experiences",selected.id) && selected.id !== "digital" && <AssignMentors task={selected}
            assigned={assignments.map(m => String(m.id))}
            people={mentors(selected.site,v).map(m => ({id:String(m.id), name:String(m.label), detail:String(m.username)}))} />}
          </div>
        </div>
        {selected.id !== "digital" && <div className="xp-assigned"><strong>Mentor chấm bài</strong>
          {assignments.length ? assignments.map(m => <span key={String(m.id)}>{m.label}</span>) : <span>Quản trị viên</span>}
        </div>}
        {filter}
        <Table columns={["STT", "Người tham gia", "Trường · Lớp", "Trạng thái", "Thời gian", "Điểm", "Thao tác"]}>
          {data.map((r, i) => (
            <tr key={r.id + "-" + r.cells[0]}>
              <td>{offset + i + 1}</td>
              <td><strong>{r.cells[1]}</strong><small>{r.cells[0]}</small></td>
              <td data-label="Trường · Lớp">{[r.cells[2], r.cells[3]].filter(x => x && x !== "—").join(" · ") || "—"}
                {r.cells[4] && r.cells[4] !== "—" && <small>Đội {r.cells[4]}</small>}
              </td>
              <td><span className="xp-state" data-open={r.stage === "released"}>{r.cells[6]}</span>
                {selected.id !== "digital" && r.cells[8] !== "0" && <small>{r.cells[8]} minh chứng</small>}
              </td>
              <td data-label="Thời gian">{r.cells[7] === "—" ? r.cells[5] : r.cells[7]}
                <small>{r.cells[7] === "—" ? "Đăng ký" : "Nộp bài"}</small>
              </td>
              <td data-label="Điểm"><strong>{r.cells[9]}</strong></td>
              <td>
                {selected.id === "digital" ? selected.quiz ? (
                  <Link href={adminPath + "/danh-gia-truc-tuyen/" + selected.quiz + "/luot-lam-bai"}>Lượt làm bài</Link>
                ) : "—" : (
                  <ReviewButton id={r.id} stage={r.stage} student={r.cells.slice(0, 5)} />
                )}
              </td>
            </tr>
          ))}
        </Table>
        {!total && <p>{f.stage === "submitted" ? "Chưa có bài nộp phù hợp." : "Chưa có người tham gia phù hợp."}</p>}
        <Pages f={f} total={total} />
      </div>
    );
  }
  const stats = new Map(activityStats(v).map((r) => [r.activity, r]));
  const sites = manager
    ? rows(`SELECT id,label FROM ops_sites WHERE ${visibleResource(v,"events","id")} AND id NOT IN (SELECT site_id FROM ops_removed_sites) ORDER BY label`).map(
        (r) => ({ id: String(r.id), label: String(r.label) }),
      )
    : [];
  const quizzes = manager ? quizOptions(v).map((q) => ({ id: q.id, label: q.title })) : [];
  const items = all
    .map((t) => ({
      t,
      stat: stats.get(t.id),
      assigned: assignments.filter((a) => a.activity === t.id),
      status:
        t.id === "digital" && !quizzes.some((q) => q.id === t.quiz)
          ? "Chưa mở"
          : registrationStatus(t, Number(stats.get(t.id)?.people || 0)),
    }))
    .filter(
      ({ t, status }) =>
        (!f.find || t.title.toLowerCase().includes(f.find.toLowerCase())) &&
        (!f.stage || status === f.stage) &&
        (!f.group || t.group === f.group) &&
        (!accountActivities || accountActivities.has(t.id)),
    );
  const pool = new Map(
    [...new Set(items.map((x) => x.t.site))].map((site) => [
      site,
      manager ? mentors(site,v).map((m) => ({ id: String(m.id), label: String(m.label) })) : [],
    ]),
  );
  return (
    <div id="experiences" className="xp xp-stack xp-catalog">
      {links}
      {filter}
      <Table columns={["STT","Hoạt động","Đăng ký","Đã nộp","Đã chấm","Hoàn thành","Trạng thái","Thao tác"]}>
        {items.slice(offset, offset + size).map(({ t, stat, assigned, status }, i) => (
          <tr key={t.id}>
            <td>{offset+i+1}</td>
            <td>
              <Link className="xp-title" href={url({ xp: t.id })}>{t.title}</Link>
              <div className="xp-meta"><span data-group={t.group}>Cụm {t.group}</span>{t.id==="digital" ? "Chấm tự động" : "Mentor chấm"}</div>
            </td>
            {Object.entries({people:"Đăng ký",submitted:"Đã nộp",graded:"Đã chấm"}).map(([k,label])=>(
              <td key={k} className="xp-count" data-label={label}>{stat?.[k] ?? 0}</td>
            ))}
            <td className="xp-rate" data-label="Hoàn thành">
              <progress aria-label="Hoàn thành" value={Number(stat?.complete||0)} max={Number(stat?.people||1)}/>
              {Math.round(Number(stat?.complete||0)*100/Number(stat?.people||1))}%
            </td>
            <td><span className="xp-state" data-open={status==="Đang mở"}>{status}</span></td>
            <td>
              <div className="xp-row-actions">
                <ActivityQR id={t.id} title={t.title} group={t.group} />
                <Link className="xp-submissions" title="Danh sách bài nộp" aria-label={"Danh sách bài nộp · " + t.title}
                  href={url({ xp:t.id, stage:"submitted" })}><UsersRound size={17} aria-hidden /></Link>
                {manager && ownsResource(v,"experiences",t.id) && (
                  <Settings
                    task={t}
                    mentors={pool.get(t.site)!}
                    sites={sites}
                    assigned={assigned.map((m) => String(m.id))}
                    quizzes={quizzes}
                  />
                )}
              </div>
            </td>
          </tr>
        ))}
      </Table>
      {!items.length && <p className="xp-no-match">Không tìm thấy hoạt động.</p>}
      <Pages f={f} total={items.length} />
    </div>
  );
}

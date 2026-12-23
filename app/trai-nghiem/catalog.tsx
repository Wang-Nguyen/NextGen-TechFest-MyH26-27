import Image from "next/image";
import Link from "next/link";
import { catalog, myTeams, quizOptions } from "@/lib/experience";
import { rows } from "@/lib/admin-operations";
import { clusters, registrationStatus, stamp, localTime } from "@/lib/experience-model";
import { SectionTitle } from "../festival-ui";
import { Highlights } from "../home-interactive";
import { Enroll } from "./forms";
import "./experience.css";

export default function Experiences({
  user,
  compact = false,
  assessments = false,
}: {
  user?: { email: string; firstName: string; lastName: string; studentId: string };
  compact?: boolean;
  assessments?: boolean;
}) {
  const tasks = catalog().filter(t => !assessments || t.config.listed);
  if (!tasks.length) return null;
  const counts = new Map(
    rows("SELECT activity,COUNT(*) AS n FROM ops_experience_members GROUP BY activity").map((r) => [
      r.activity,
      Number(r.n),
    ]),
  );
  const joined = new Set(
    user ? rows("SELECT activity FROM ops_experience_members WHERE email=?", user.email).map((r) => r.activity) : [],
  );
  const teams =
    user && tasks.some((t) => t.config.mode !== "solo")
      ? myTeams(user.email).map(({ ref, name, title }) => ({ ref, name, title }))
      : [];
  const sites = new Map(
    rows("SELECT id,label FROM ops_sites WHERE id NOT IN (SELECT site_id FROM ops_removed_sites)").map((r) => [
      r.id,
      r.label,
    ]),
  );
  const quiz = tasks.find((t) => t.id === "digital")?.quiz;
  const active = quiz && quizOptions().some((o) => o.id === quiz);
  const statusById = new Map(
    tasks.map((task) => [
      task.id,
      task.id === "digital" && !active ? "Chưa mở" : registrationStatus(task, counts.get(task.id) ?? 0),
    ]),
  );
  const highlights = tasks.map((task) => ({
    group: task.group,
    title: task.title,
    status: statusById.get(task.id)!,
    description: task.config.instruction,
    href: "/trai-nghiem#experience-" + task.id,
    mode: task.config.mode === "solo" ? "Cá nhân" : task.config.mode === "team" ? "Theo đội" : "Cá nhân hoặc đội",
  }));
  return (
    <section id={assessments ? "bai-thuc-hanh" : "chuong-trinh-noi-bat"} className="xp section container">
      {!compact && <SectionTitle label="Thực hành tại TechFest" title={assessments ? "Bài đánh giá thực hành" : "Chương trình nổi bật"} />}
      {compact && <Highlights activities={highlights} names={["AI & Năng lực số", "Robotics và Drone ảo", "Game và đồ họa số"]} />}
      {!compact && (["A", "B", "C"] as const).filter(group => tasks.some(t => t.group === group)).map((group) => (
        <details id={`cum-${group}`} key={group} className="xp-cluster" open>
          <summary>
            Cụm {group} · {clusters[group]} <small>{tasks.filter((t) => t.group === group).length} hoạt động</small>
          </summary>
          <div className="xp-cards">
            {tasks
              .filter((t) => t.group === group)
              .map((t) => {
                const c = t.config;
                const status = statusById.get(t.id)!;
                return (
                  <article id={"experience-" + t.id} key={t.id} className="xp-task">
                    <div>
                      <Image
                        src={"/techfest/prototype/" + { A: "ai", B: "robot", C: "maker" }[group] + ".webp"}
                        alt=""
                        width={360}
                        height={150}
                        style={{
                          width: "100%",
                          height: "auto",
                          aspectRatio: "12/5",
                          objectFit: "cover",
                          borderRadius: 10,
                          marginBottom: 12,
                        }}
                      />
                      <span className="xp-tag">
                        {c.mode === "solo" ? "Cá nhân" : c.mode === "both" ? "Cá nhân hoặc đội" : "Theo đội"} ·{" "}
                        {joined.has(t.id) ? "Đã đăng ký" : status}
                      </span>
                      <h3>{t.title}</h3>
                      <p>{c.instruction}</p>
                      <small>
                        {t.site ? "Cần suất tại " + sites.get(t.site) : "Dành cho thành viên TechFest"}
                        {c.venue && " · " + c.venue}
                      </small>
                      {c.start && <p>Mở nhiệm vụ {stamp(localTime(c.start))}</p>}
                      {c.deadline && <p>Đăng ký trước {stamp(localTime(c.deadline))}</p>}
                      {c.end && <p>Hạn nộp {stamp(localTime(c.end))}</p>}
                    </div>
                    {joined.has(t.id) ? (
                      <Link href={"/tai-khoan#task-" + t.id}>Xem nhiệm vụ ↗</Link>
                    ) : status === "Đang mở" ? (
                      user ? (
                        <Enroll
                          task={t}
                          teams={teams}
                          participant={
                            [user.lastName, user.firstName, user.studentId].filter(Boolean).join(" ") || user.email
                          }
                        />
                      ) : (
                        <Link
                          className="festival-button outlined"
                          href={"/dang-nhap?chuyen-den=trai-nghiem&diem=" + t.id}
                        >
                          Đăng ký tham gia
                        </Link>
                      )
                    ) : (
                      <small>{status}</small>
                    )}
                  </article>
                );
              })}
          </div>
        </details>
      ))}
    </section>
  );
}

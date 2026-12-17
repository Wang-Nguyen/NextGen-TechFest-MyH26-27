import Image from "next/image";
import Link from "next/link";
import { catalog, myTeams, quizOptions } from "@/lib/experience";
import { rows } from "@/lib/admin-operations";
import { clusters, registrationStatus, stamp, localTime } from "@/lib/experience-model";
import { SectionTitle, ZoneCards } from "../festival-ui";
import { Enroll } from "./forms";
import "./experience.css";

export default function Experiences({
  user,
  compact = false,
}: {
  user?: { email: string; firstName: string; lastName: string; studentId: string };
  compact?: boolean;
}) {
  const tasks = catalog();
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
  return (
    <section id="chuong-trinh-noi-bat" className="xp section container">
      <SectionTitle label="Thực hành tại TechFest" title="Chương trình nổi bật" />
      {!compact && <ZoneCards />}
      {(["A", "B", "C"] as const).map((group) => (
        <details key={group} className="xp-cluster" open={!compact && group === "A"}>
          <summary>
            Cụm {group} · {clusters[group]} <small>{tasks.filter((t) => t.group === group).length} hoạt động</small>
          </summary>
          <div className="xp-cards">
            {tasks
              .filter((t) => t.group === group)
              .map((t) => {
                const c = t.config;
                const status = t.id === "digital" && !active ? "Chưa mở" : registrationStatus(t, counts.get(t.id) ?? 0);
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

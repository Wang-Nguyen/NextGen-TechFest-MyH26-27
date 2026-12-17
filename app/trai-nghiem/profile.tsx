import Link from "next/link";
import { catalog, latestEntries, mine } from "@/lib/experience";
import { stages, stamp, localTime } from "@/lib/experience-model";
import { Submission, TaskPanel } from "./forms";
import Gallery from "./gallery";
import "./experience.css";

export default function MyExperiences({
  works,
  results = false,
}: {
  works: ReturnType<typeof mine>;
  results?: boolean;
}) {
  const now = new Date().getTime();
  const list = works.filter((w) => !results || w.result);
  if (!list.length) return null;
  const tasks = catalog();
  const entries = results ? new Map<string, never>() : latestEntries(list);
  return (
    <section className="xp xp-stack">
      <h3>{results ? "Kết quả hoạt động trải nghiệm" : "Hoạt động trải nghiệm"}</h3>
      {list.map((w) => {
        const task = tasks.find((t) => t.id === w.activity)!;
        const c = task.config;
        const editable = w.owner && ["new", "draft", "revise"].includes(w.state);
        const entry = entries.get(w.id);
        return results && w.result ? (
          <article className="profile-pass" key={w.id}>
            <strong>
              Cụm {task.group} · {task.title}
            </strong>
            <p>{stamp(w.registered)} · Hoàn thành</p>
            <b>
              {w.team ? "Điểm đội " + w.team : "Điểm cá nhân"} · {w.result.score}/{w.result.maximum}
            </b>
            {w.result.outcome.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
            {w.result.feedback.map((x, i) => (
              <p key={i}>Mentor · {x}</p>
            ))}
          </article>
        ) : (
          <TaskPanel
            key={w.id}
            id={"task-" + task.id}
            title={`Cụm ${task.group} · ${task.title}`}
            status={stages[w.state]}
            canSubmit={editable && !task.quiz && localTime(c.start) <= now && (!c.end || localTime(c.end) >= now)}
          >
            <p>Mã tham gia · {w.code}</p>
            <p>{c.instruction}</p>
            {w.team && (
              <p>
                Đội {w.team} · {w.owner ? "Bạn là đội trưởng" : "Đội trưởng đại diện nộp bài"}
              </p>
            )}
            {c.venue && <p>{c.venue}</p>}
            <p>{c.end ? "Hạn nộp " + stamp(localTime(c.end)) : "Chưa đặt hạn nộp"}</p>
            {w.request && <p>Mentor yêu cầu bổ sung · {w.request}</p>}
            {task.quiz ? (
              <Link className="festival-button outlined" href={"/danh-gia/truc-tuyen/" + task.quiz}>
                Làm bài
              </Link>
            ) : editable ? (
              localTime(c.start) > now ? (
                <p>Mở từ {stamp(localTime(c.start))}</p>
              ) : c.end && localTime(c.end) < now ? (
                <p>Đã hết hạn nộp</p>
              ) : (
                <Submission work={w.id} revision={w.revision} task={task} entry={entry} />
              )
            ) : (
              entry && (
                <>
                  <p>{entry.note}</p>
                  <Gallery photos={entry.photos} />
                  {entry.link && (
                    <a href={entry.link} rel="noreferrer" target="_blank">
                      Xem sản phẩm ↗
                    </a>
                  )}
                </>
              )
            )}
            {w.result && <a href="#hanh-trinh-danh-gia">Xem kết quả trong hồ sơ năng lực</a>}
          </TaskPanel>
        );
      })}
    </section>
  );
}

import { CalendarClock, ClipboardList, Hash, ImageIcon, MessageSquare, Award } from "lucide-react";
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
          <article className="profile-pass xp-result" key={w.id}>
            <strong>
              Cụm {task.group} · {task.title}
            </strong>
            <p>{stamp(w.registered)} · Hoàn thành</p>
            <b><Award size={18} aria-hidden />
              {w.team ? "Điểm đội " + w.team : "Điểm cá nhân"} · {w.result.score}/{w.result.maximum}
            </b>
            {w.result.outcome.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
            {w.result.feedback.map((x, i) => (
              <p className="xp-comment" key={i}><strong>Nhận xét của Mentor</strong>{x}</p>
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
            <dl className="xp-facts">
              <div><dt><Hash size={16} aria-hidden />Mã tham gia</dt><dd>{w.code}</dd></div>
              <div><dt><CalendarClock size={16} aria-hidden />Hạn nộp</dt><dd>{c.end ? stamp(localTime(c.end)) : "Chưa đặt hạn nộp"}</dd></div>
            </dl>
            <section className="xp-work-part">
              <h5><ClipboardList size={17} aria-hidden />Nhiệm vụ</h5>
              <p>{c.instruction}</p>
            {w.team && (
              <p>
                Đội {w.team} · {w.owner ? "Bạn là đội trưởng" : "Đội trưởng đại diện nộp bài"}
              </p>
            )}
            {c.venue && <p>{c.venue}</p>}
            </section>
            {w.request && <p className="xp-comment"><strong>Mentor yêu cầu bổ sung</strong>{w.request}</p>}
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
                  {entry.note && <section className="xp-work-part">
                    <h5><MessageSquare size={17} aria-hidden />Ghi chú bài làm</h5>
                    <p>{entry.note}</p>
                  </section>}
                  {!!entry.photos.length && <section className="xp-work-part">
                    <h5><ImageIcon size={17} aria-hidden />Ảnh minh chứng ({entry.photos.length})</h5>
                    <Gallery photos={entry.photos} />
                  </section>}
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

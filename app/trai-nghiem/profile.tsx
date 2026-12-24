import { Award } from "lucide-react";
import { catalog, mine } from "@/lib/experience";
import { stages, localTime } from "@/lib/experience-model";
import { TaskPanel } from "./forms";

import "./experience.css";

export default function MyExperiences({
  works,
}: {
  works: ReturnType<typeof mine>;
}) {
  const now = new Date().getTime();
  if (!works.length) return null;
  const tasks = catalog();
  return (
    <section className="xp xp-stack">
      <h3>Hoạt động trải nghiệm</h3>
      {works.map((w) => {
        const task = tasks.find((t) => t.id === w.activity)!;
        const c = task.config;
        const editable = w.owner && ["new", "draft", "revise"].includes(w.state);
        return (
          <TaskPanel
            key={w.id}
            href={"/trai-nghiem/nop-bai/" + w.id}
            id={"task-" + task.id}
            title={`Cụm ${task.group} · ${task.title}`}
            status={stages[w.state]}
            canSubmit={editable && !task.quiz && localTime(c.start) <= now && (!c.end || localTime(c.end) >= now)}
          >
            {w.result && <section className="xp-result" aria-label="Kết quả hoạt động">
              <div className="xp-score">
                <Award size={28} aria-hidden/>
                <strong>{w.team ? "Điểm đội " + w.team : "Điểm cá nhân"}</strong>
                <b>{w.result.score}<small>/{w.result.maximum}</small></b>
              </div>
              {w.result.feedback.map((x,i) => <p key={i}><strong>Nhận xét của Mentor</strong>{x}</p>)}
            </section>}
          </TaskPanel>
        );
      })}
    </section>
  );
}

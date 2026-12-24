import { CalendarClock, ClipboardList, Hash, ImageIcon, MessageSquare, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { catalog, latestEntries, mine } from "@/lib/experience";
import { stages, stamp, localTime } from "@/lib/experience-model";
import { Submission } from "../../forms";
import Gallery from "../../gallery";
import "../../experience.css";


import { currentParticipant } from "@/lib/participant-access";
import { notFound, redirect } from "next/navigation";

export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentParticipant();
  if (!user) redirect("/dang-nhap");
  const { id } = await params;
  const w = mine(user.email).find(item => item.id === id);
  if (!w) notFound();
  const task = catalog().find(item => item.id === w.activity);
  if (!task) notFound();
  const c = task.config;
  const now = new Date().getTime();
  const editable = w.owner && ["new", "draft", "revise"].includes(w.state);
  const entry = latestEntries([w]).get(w.id);
  return (
    <main className="xp xp-stack xp-submission" id={"task-" + task.id}>
      <Link href={"/tai-khoan#task-" + task.id}><ArrowLeft size={18} aria-hidden /> Hồ sơ</Link>
      <header className="xp-work-heading">
        <div>
          <small>Cụm {task.group} · Hoạt động trải nghiệm</small>
          <h1>{task.title}</h1>
        </div>
        <span className="xp-status">{stages[w.state]}</span>
      </header>
      <div className="xp-columns">
        <aside className="xp-stack">
            <dl className="xp-facts">
              <div><dt><Hash size={16} aria-hidden />Mã tham gia</dt><dd>{w.code}</dd></div>
              <div><dt><CalendarClock size={16} aria-hidden />Hạn nộp</dt><dd>{c.end ? stamp(localTime(c.end)) : "Chưa đặt hạn nộp"}</dd></div>
            </dl>
            <section className="xp-work-part">
              <h2><ClipboardList size={17} aria-hidden />Nhiệm vụ</h2>
              <p>{c.instruction}</p>
            {w.team && (
              <p>
                Đội {w.team} · {w.owner ? "Bạn là đội trưởng" : "Đội trưởng đại diện nộp bài"}
              </p>
            )}
            {c.venue && <p>{c.venue}</p>}
            </section>
            {w.request && <p className="xp-comment"><strong>Mentor yêu cầu bổ sung</strong>{w.request}</p>}
        </aside>
        <section className="xp-stack">
          <h2>{task.quiz ? "Bài đánh giá" : editable ? "Nộp bài" : "Bài làm"}</h2>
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
              !entry ? <p>Chưa có bài làm.</p> : (
                <>
                  {entry.note && <section className="xp-work-part">
                    <h3><MessageSquare size={17} aria-hidden />Ghi chú bài làm</h3>
                    <p>{entry.note}</p>
                  </section>}
                  {!!entry.photos.length && <section className="xp-work-part">
                    <h3><ImageIcon size={17} aria-hidden />Ảnh minh chứng ({entry.photos.length})</h3>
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
        </section>
      </div>
    </main>
  );
}

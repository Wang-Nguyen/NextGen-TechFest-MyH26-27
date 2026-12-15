import Link from "next/link";
import { BookOpen, Layers, Check, ListChecks, Clock3, CalendarDays, Repeat2 } from "lucide-react";
import { notFound } from "next/navigation";
import { currentParticipant } from "@/lib/participant-access";
import { onlineAssessmentInfo } from "@/lib/assessment-store";
import { digitalGroups, interestGroups, skillGroups } from "@/lib/assessment-model";
import { InteriorHero } from "../../../festival-ui";
import AssessmentStart from "../../assessment-start";
import "../../online-assessment.css";

export const dynamic = "force-dynamic";
const displayDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export default async function OnlineAssessmentIntro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const participant = await currentParticipant();
  const info = onlineAssessmentInfo(id, participant?.email);
  if (!info) notFound();
  const active = info.attempts.find(attempt => attempt.status === "active" || attempt.status === "expired");
  const now = info.serverNow;
  const notYet = info.opensAt !== undefined && now < info.opensAt;
  const closed = info.state !== "published" || (info.closesAt !== undefined && now >= info.closesAt);
  const groups = info.document ? { document: "Trắc nghiệm tài liệu" } : info.track === "digital" ? digitalGroups : { ...interestGroups, ...skillGroups };
  return <main className="festival-page" data-theme="assessment">
    <InteriorHero category="Đánh giá năng lực" title={info.title} description={info.purpose}>
      <Link href="/danh-gia#bai-danh-gia" className="festival-button outlined">Các bài đánh giá</Link>
    </InteriorHero>
    <section className="section container assessment-intro">
      <div className="tile">
        <h2><BookOpen size={21} aria-hidden />Hướng dẫn làm bài</h2><p>{info.instructions}</p>
        <dl className="assessment-facts">
          <div><dt><ListChecks aria-hidden />Số câu</dt><dd>{info.count}</dd></div>
          <div><dt><Clock3 aria-hidden />Thời lượng</dt><dd>{info.minutes} phút{!info.timed && " dự kiến"}</dd></div>
          <div><dt><CalendarDays aria-hidden />Trạng thái</dt><dd data-open={!closed && !notYet}>{closed ? "Đã đóng" : notYet ? `Mở lúc ${displayDate.format(info.opensAt)}` : "Đang mở"}</dd></div>
          {participant && <div><dt><Repeat2 aria-hidden />Lượt còn lại</dt><dd>{info.remaining}</dd></div>}
        </dl>
        <div className="action-row">
          {active ? <Link href={`/danh-gia/lam-bai/${active.id}`} className="festival-button filled">
            {active.status === "expired" ? "Xem trạng thái bài làm" : "Tiếp tục làm bài"}
          </Link> : !closed && !notYet && (participant ? info.remaining > 0 && <AssessmentStart id={id} /> :
            <Link href="/dang-nhap" className="festival-button filled">Đăng nhập để làm bài</Link>)}
        </div>
        {!!info.attempts.length && <ul className="assessment-attempt-links">{info.attempts.filter(attempt => attempt !== active).map((attempt, index) =>
          <li key={attempt.id}><Link href={`/danh-gia/lam-bai/${attempt.id}`}>Bài làm {info.attempts.length - index} · {attempt.status === "released" ? "Đã phát hành" : "Chờ phát hành"}</Link></li>)}</ul>}
      </div>
      <div className="tile"><h2><Layers size={21} aria-hidden />Nhóm được đánh giá</h2>
        <ul className="assessment-groups">{Object.values(groups).map(group => <li key={group}><Check size={16} aria-hidden />{group}</li>)}</ul>
      </div>
    </section>
  </main>;
}

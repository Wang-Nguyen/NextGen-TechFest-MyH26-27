import Link from "next/link";
import { Trophy } from "lucide-react";
import { publicSeo } from "@/lib/public-seo";
import { publishedSites, publishedTracks, publicResults, registeredProgramIds } from "@/lib/admin-operations";
import { currentParticipant } from "@/lib/participant-access";
import { contestFormats, editorialData, programRegistrationStatus } from "@/lib/program-editorial";
import { contestEntryPath } from "@/lib/access-context";
import { programDate, programDateTime } from "../program-public";
import { FaqList, SectionTitle } from "../festival-ui";
import { RegistrationBanner } from "../festival-sections";
import { CompetitionList, Locations, Scoreboard, Submissions, type Track } from "./competitions";
import "../festival-home.css";
import "../home-frame.css";
import "@fontsource/manrope/800.css";
import "./competitions.css";

export function generateMetadata() { return { title: "Cuộc thi", ...publicSeo("/cuoc-thi","Cuộc thi") }; }
export const dynamic = "force-dynamic";

const examples = [
  ["creative", "AI Creative", "Dùng AI để phát triển ý tưởng và tạo nội dung sáng tạo."],
  ["life", "AI for Life Innovation", "Khám phá cách AI có thể giải quyết một vấn đề trong đời sống."],
  ["game", "Game & Đồ họa số", "Kể chuyện bằng hình ảnh, đồ họa số hoặc một trò chơi."],
  ["quest", "AI Quest", "Vận dụng kiến thức AI để giải các nhiệm vụ khám phá."],
  ["robot", "Robotics", "Thử lập trình và điều khiển robot qua các nhiệm vụ thực hành."],
  ["drone", "Drone mô phỏng", "Rèn khả năng điều khiển drone trong môi trường mô phỏng."],
].map(([id,title,summary], index): Track => ({
  id, title, summary, image: `/techfest/competitions/${id}.webp`,
  group: index < 3 ? "Cuộc thi sản phẩm" : "Thử thách tại ngày hội",
  status: "Chưa công bố đăng ký", audience: "Học sinh THPT",
  ...(id === "quest" ? { format: "Cá nhân", submission: "Gửi đáp án trực tiếp trên thiết bị tại trạm.",
    rubric: "Độ chính xác, cách kiểm chứng và thời gian.", dates: "Check-in lúc 07:00, thi trong khung 08:20–10:20 tại ngày hội đã chọn." } : {}),
}));

export default async function Competitions() {
  const user = await currentParticipant();
  const registered = registeredProgramIds("contests", user?.email);
  const tracks = publishedTracks().map((track,index): Track => {
    const info = editorialData(track.details);
    const title = String(track.title);
    const id = String(track.id);
    const match = examples.find(e => title.toLowerCase().includes(e.title.toLowerCase()));
    const deadline = Number(track.deadline);
    const status = programRegistrationStatus(info, deadline);
    const enrolled = registered.has(id);
    const open = !track.ended_at && !enrolled && status === "open";
    return {
      id, title, summary: info.summary, venue: info.venue, href: `/cuoc-thi/${id}`,
      group: match?.group, image: info.coverUrl || match?.image || examples[index % examples.length].image,
      format: contestFormats.find(f => f.value === info.format)?.label,
      deadline: programDateTime.format(deadline), dates: info.milestones || programDateTime.format(deadline),
      submission: info.submission, rubric: info.rubric, audience: info.audience,
      status: enrolled ? "Đã đăng ký" : track.ended_at ? "Đã kết thúc" : {
        scheduled: "Sắp mở đăng ký", unavailable: "Chưa công bố đăng ký", closed: "Đã đóng", open: "Đang mở đăng ký",
      }[status],
      entry: open ? contestEntryPath(id) : undefined,
    };
  });
  const sites = publishedSites().map(s => ({
    id: String(s.id), title: String(s.label), venue: String(s.venue), day: programDate(String(s.day)),
  }));
  const results = publicResults().map(r => ({
    title: String(r.title), alias: String(r.alias), rank: Number(r.rank), score: Number(r.result), provisional: Boolean(r.provisional),
  }));
  return <main className="festival-home competitions">
    <section className="interior-hero comp-intro" data-page-intro>
      <nav aria-label="Đường dẫn">
        <div><Link href="/">Trang chủ</Link> 〉 <span aria-current="page">Cuộc thi</span></div>
        {tracks.length > 0 && <Link href="/cuoc-thi/ket-qua"><Trophy size={18} /> Bảng xếp hạng</Link>}
      </nav>
      <h1>Các hạng mục dự thi</h1>
      <p>{!tracks.length && "Các hạng mục minh họa. "}Bạn có thể tham gia nhiều bảng nếu đáp ứng thể lệ từng bảng. Chọn hình thức thi để tìm thử thách phù hợp với bạn.</p>
    </section>
    <CompetitionList tracks={tracks.length ? tracks : examples} preview={!tracks.length} />
    <Locations sites={sites} />
    <div className="comp-panels">
      <Submissions tracks={tracks.filter(t => registered.has(t.id))} signedIn={Boolean(user)} />
      <Scoreboard results={results} preview={!tracks.length && !results.length} />
    </div>
    <div className="comp-end">
      <section id="hoi-dap" className="section home-faq">
        <div className="container"><SectionTitle title="Câu hỏi thường gặp" /><FaqList firstOpen /></div>
      </section>
      <RegistrationBanner />
    </div>
  </main>;
}

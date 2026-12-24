import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { accessAuthPath } from "@/lib/access-context";
import { currentParticipant } from "@/lib/participant-access";
import { catalog, mine } from "@/lib/experience";
import "../../experience.css";

export default async function ActivityQR({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const task = catalog().find(item => item.id === id);
  if (!task) notFound();
  const user = await currentParticipant();
  if (!user) redirect(accessAuthPath("/dang-nhap", { destination: "nop-bai", site: id }));

  const work = mine(user.email).find(item => item.activity === id);
  if (work) redirect("/trai-nghiem/nop-bai/" + work.id);

  return (
    <main className="xp xp-submission xp-stack">
      <h1>Cụm {task.group} · {task.title}</h1>
      <p>Bạn cần đăng ký hoạt động này trước khi nộp bài.</p>
      <Link className="festival-button filled" href={"/trai-nghiem#experience-" + id}>
        Xem hoạt động
      </Link>
    </main>
  );
}

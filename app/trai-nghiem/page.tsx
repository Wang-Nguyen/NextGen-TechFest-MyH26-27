import Link from "next/link";
import { currentParticipant } from "@/lib/participant-access";
import Experiences from "./catalog";

export const metadata = { title: "Hoạt động trải nghiệm" };

export default async function ActivitiesPage() {
  return <main className="festival-page">
    <nav className="container xp-back" aria-label="Đường dẫn">
      <Link href="/ngay-hoi#trai-nghiem">← Ngày hội</Link>
    </nav>
    <Experiences user={await currentParticipant()} />
  </main>;
}

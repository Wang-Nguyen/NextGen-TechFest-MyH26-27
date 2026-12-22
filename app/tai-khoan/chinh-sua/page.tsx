import { profileReady, verifiedPhone } from "@/lib/phone-verification";
import { signOutParticipant } from "../../actions";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext, type AccessQuery } from "@/lib/access-context";
import { participantProfile, profileSession } from "@/lib/participant-profile";
import { PersonalDetailsForm } from "../profile-forms";
import "../profile.css";

export const metadata = { title: "Chỉnh sửa hồ sơ", robots: { index: false, follow: false } };

export default async function EditProfilePage({ searchParams }: { searchParams: Promise<AccessQuery> }) {
  const session = await profileSession(true);
  if (!session) redirect("/dang-nhap");
  const profile = participantProfile(session.email, session.mode);
  if (!profile) redirect("/dang-nhap");

  const ready = profileReady(session.email);
  return <main className="profile-page">
    <div className="profile-wrap setup-wrap">
      <header className="profile-banner profile-edit-banner">
        <h1>{ready ? "Chỉnh sửa hồ sơ" : "Hoàn tất tài khoản"}</h1>
        {ready ? <Link href="/tai-khoan" className="button profile-signout"><ArrowLeft size={17} aria-hidden="true" /> Về hồ sơ</Link> : <form action={signOutParticipant}><button className="button profile-signout">Đăng xuất</button></form>}
      </header>
      <div className="profile-edit-grid">
        <section className="profile-card" aria-labelledby="profile-edit-title">
          <h2 id="profile-edit-title">Thông tin cá nhân</h2>
          <PersonalDetailsForm email={session.email} verified={verifiedPhone(session.email,profile.phone)} profile={profile} context={accessContext(await searchParams)} />
        </section>

      </div>
    </div>
  </main>;
}

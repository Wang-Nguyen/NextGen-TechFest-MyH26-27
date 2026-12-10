import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext, type AccessQuery } from "@/lib/access-context";
import { participantProfile, profileSession } from "@/lib/participant-profile";
import { PersonalDetailsForm } from "../profile-forms";
import "../profile.css";

export const metadata = { title: "Chỉnh sửa hồ sơ", robots: { index: false, follow: false } };

export default async function EditProfilePage({ searchParams }: { searchParams: Promise<AccessQuery> }) {
  const session = await profileSession();
  if (!session) redirect("/tai-khoan");
  const profile = participantProfile(session.email, session.mode);
  if (!profile) redirect("/tai-khoan");

  return <main className="profile-page">
    <div className="profile-wrap">
      <header className="profile-banner profile-edit-banner">
        <h1>Chỉnh sửa hồ sơ</h1>
        <Link href="/tai-khoan" className="button profile-signout"><ArrowLeft size={17} aria-hidden="true" /> Về hồ sơ</Link>
      </header>
      <div className="profile-edit-grid">
        <section className="profile-card" aria-labelledby="profile-edit-title">
          <h2 id="profile-edit-title">Thông tin cá nhân</h2>
          <PersonalDetailsForm profile={profile} context={accessContext(await searchParams)} />
        </section>
        <section className="profile-card" aria-labelledby="profile-email-title">
          <h2 id="profile-email-title">Tài khoản Microsoft 365</h2>
          <p className="profile-email-note">Email trên hồ sơ <strong>{session.email}</strong></p>
          <p className="profile-email-note">Email đăng nhập được quản lý trong Microsoft 365.</p>
        </section>
      </div>
    </div>
  </main>;
}

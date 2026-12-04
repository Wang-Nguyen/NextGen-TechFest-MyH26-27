import {
  BadgeCheck, BookOpenCheck, BriefcaseBusiness, CalendarDays, ClipboardCheck, GraduationCap,
  LogOut, Mail, MapPin, QrCode, Ticket, Trophy, UserRound,
} from "lucide-react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { participantPasses, participantProgramRegistrations } from "@/lib/admin-operations";
import { accessAuthPath, accessContext, accessDestination, type AccessQuery } from "@/lib/access-context";
import { verificationMode } from "@/lib/mail";
import { studentIdLabel } from "@/lib/registration";
import { legacyParticipantCookieName, participantCookieName, participantForSession } from "@/lib/store";
import { continueRegistration, signOutParticipant } from "../actions";
import AccountAuthLayout from "../account-auth-layout";
import AccessContextFields from "../access-context-fields";
import ParticipantSignIn from "./sign-in";
import "./profile.css";

export const metadata = { title: "Hồ sơ cá nhân" };

const festivalDate = new Intl.DateTimeFormat("vi-VN", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});

function AssessmentStatus({ value }: { value: string | null }) {
  const label = value === "done" ? "Đã hoàn tất" : value === "paper" ? "Chờ nhập phiếu giấy" : "Chưa hoàn tất";
  return <span className="profile-status" data-state={value === "done" ? "complete" : value === "paper" ? "waiting" : "idle"}>{label}</span>;
}

export default async function Profile({ searchParams }: { searchParams: Promise<AccessQuery> }) {
  const context = accessContext(await searchParams);
  const jar = await cookies();
  const session = jar.get(participantCookieName);
  const participant = participantForSession((session ?? jar.get(legacyParticipantCookieName))?.value, verificationMode());
  if (participant && session && context) redirect(accessDestination(context));
  if (!participant || context) return <AccountAuthLayout description={context ? "Dùng tài khoản đã xác nhận email để tiếp tục." : "Xem mã tham gia và kết quả đánh giá trong hồ sơ của bạn."}>
      <section aria-labelledby="profile-login-title">
        <span className="account-auth-icon"><UserRound size={22} aria-hidden="true" /></span>
        <h1 id="profile-login-title">{participant ? "Tiếp tục đăng ký" : "Đăng nhập TechFest"}</h1>
        {participant ? <form action={continueRegistration}>
          <AccessContextFields context={context} />
          <button className="button primary" type="submit">Tiếp tục đăng ký</button>
        </form> : <>
          <ParticipantSignIn context={context} />
          <p className="account-auth-footer">Chưa có tài khoản? <Link href={accessAuthPath("/dang-ky-ngay-hoi", context)}>Đăng ký tài khoản</Link></p>
        </>}
      </section>
  </AccountAuthLayout>;

  const name = `${participant.lastName} ${participant.firstName}`;
  const initials = [participant.lastName, participant.firstName].map(part => Array.from(part.trim())[0] ?? "").join("").toLocaleUpperCase("vi");
  const programRegistrations = participantProgramRegistrations(participant.email);
  const issuedPasses = participantPasses(participant.email);
  const issuedSiteIds = new Set(issuedPasses.map(pass => pass.site_id));
  const registrationsWithoutPass = programRegistrations.filter(program => program.kind === "contest" || !issuedSiteIds.has(program.id));
  const passes = await Promise.all(issuedPasses.map(async pass => ({
    ...pass, qr: await QRCode.toDataURL(pass.code, { width: 176, margin: 4, errorCorrectionLevel: "M" }),
  })));

  return <main className="profile-page">
    <div className="profile-wrap">
      <header className="profile-banner">
        <div className="profile-identity" data-parallax-copy>
          <span className="profile-avatar" aria-hidden="true">{initials}</span>
          <div>
            <p>Hồ sơ cá nhân</p>
            <h1>Chào {participant.firstName}!</h1>
          </div>
        </div>
        <form action={signOutParticipant}>
          <button type="submit" className="button profile-signout"><LogOut size={18} aria-hidden="true" /> Đăng xuất</button>
        </form>
      </header>

      <div className="profile-grid">
        <section className="profile-card profile-details" aria-labelledby="profile-details-title">
          <h2 id="profile-details-title">Thông tin tài khoản</h2>
          <dl>
            <div><dt><span className="profile-icon" aria-hidden="true"><UserRound size={17} /></span>Họ và tên</dt><dd>{name}</dd></div>
            <div><dt><span className="profile-icon" aria-hidden="true"><Mail size={17} /></span>Email đăng ký</dt><dd>{participant.email}
              <span className="profile-status" data-state="complete"><BadgeCheck size={15} aria-hidden="true" /> Đã xác nhận</span></dd></div>
            <div><dt><span className="profile-icon" aria-hidden="true"><GraduationCap size={18} /></span>{studentIdLabel}</dt><dd>{participant.studentId || "Chưa cung cấp"}</dd></div>
          </dl>
        </section>

        <section className="profile-card profile-passes" aria-labelledby="profile-passes-title">
          <div className="profile-section-head">
            <span className="profile-icon"><Ticket size={21} aria-hidden="true" /></span>
            <h2 id="profile-passes-title">Suất ngày hội của tôi</h2>
          </div>
          {passes.length === 0 && registrationsWithoutPass.length === 0 ? <div className="profile-empty">
            <span className="profile-icon"><QrCode size={26} aria-hidden="true" /></span>
            <h3>Chưa có suất ngày hội</h3>
            <p>Địa điểm, mã tham gia và mã QR sẽ hiện ở đây khi Ban tổ chức cấp suất cho bạn.</p>
            <Link className="button secondary" href="/ngay-hoi">Xem thông tin ngày hội</Link>
          </div> : <div className="profile-pass-list">{passes.map(pass => <article className="profile-pass" key={pass.code}>
            <div className="profile-pass-top">
              <div>
                <h3><MapPin size={18} aria-hidden="true" />{pass.label}</h3>
                <p className="profile-pass-date"><CalendarDays size={16} aria-hidden="true" />
                  <time dateTime={pass.day}>{festivalDate.format(new Date(pass.day + "T00:00:00+07:00"))}</time></p>
              </div>
              <span className="profile-status" data-state={pass.checked_at ? "complete" : "waiting"}>
                <ClipboardCheck size={15} aria-hidden="true" />{pass.checked_at ? "Đã check-in" : "Chưa check-in"}
              </span>
            </div>
            <div className="profile-qr">
              <Image src={pass.qr} alt="Mã QR dùng để check-in tại ngày hội" width={176} height={176} unoptimized />
              <div><span>Mã tham gia</span><strong>{pass.code}</strong><p>Đưa mã QR này cho Ban tổ chức khi check-in.</p></div>
            </div>
            <div className="profile-assessments">
              <h4>Tiến độ đánh giá</h4>
              <dl>
                <div><dt><BookOpenCheck size={18} aria-hidden="true" /> Năng lực số</dt><dd><AssessmentStatus value={pass.digital} /></dd></div>
                <div><dt><BriefcaseBusiness size={18} aria-hidden="true" /> Năng lực nghề nghiệp</dt><dd><AssessmentStatus value={pass.career} /></dd></div>
              </dl>
            </div>
            {pass.summary && <section className="profile-assessment-result">
              <h4>Hồ sơ năng lực đã phát hành</h4>
              {pass.score !== null && <p>Điểm bài số <strong>{pass.score}/100</strong></p>}
              <p>{pass.summary}</p>
            </section>}
          </article>)}
            {registrationsWithoutPass.map(program => {
              const event = program.kind === "event";
              const Icon = event ? MapPin : Trophy;
              const href = `${event ? "/ngay-hoi" : "/cuoc-thi"}/${encodeURIComponent(program.id)}`;
              return <article className="profile-pass" key={`${program.kind}:${program.id}`}>
                <div className="profile-pass-top">
                  <div>
                    <h3><Icon size={18} aria-hidden="true" /><Link href={href}>{program.label}</Link></h3>
                    {program.day && <p className="profile-pass-date"><CalendarDays size={16} aria-hidden="true" />
                      <time dateTime={program.day}>{festivalDate.format(new Date(program.day + "T00:00:00+07:00"))}</time>
                    </p>}
                  </div>
                  <span className="profile-status" data-state="complete"><ClipboardCheck size={15} aria-hidden="true" />Đã đăng ký</span>
                </div>
              </article>;
            })}
          </div>}
        </section>

        <nav className="profile-card profile-shortcuts" aria-label="Các trang liên quan">
          <Link href="/danh-gia"><span className="profile-icon"><BookOpenCheck size={19} aria-hidden="true" /></span>Đánh giá năng lực</Link>
          <Link href="/cuoc-thi"><span className="profile-icon"><Trophy size={19} aria-hidden="true" /></span>Cuộc thi và kết quả</Link>
        </nav>
      </div>
    </div>
  </main>;
}

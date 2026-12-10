import {
  ArrowRight, BadgeCheck, BookOpenCheck, BriefcaseBusiness, CalendarDays, ChevronRight, ClipboardCheck, ClipboardList, GraduationCap,
  LogOut, Mail, MapPin, Pencil, Phone, QrCode, Ticket, Trophy, UserRound,
} from "lucide-react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { participantPasses, participantProgramRegistrations } from "@/lib/admin-operations";
import { accessAuthPath, accessContext, accessDestination, type AccessQuery } from "@/lib/access-context";
import { verificationMode } from "@/lib/mail";
import { participantProfile } from "@/lib/participant-profile";
import { studentIdLabel } from "@/lib/registration";
import { legacyParticipantCookieName, participantCookieName, participantForSession } from "@/lib/store";
import { signOutParticipant } from "../actions";
import ProgramRegistrationQr from "../program-registration-qr";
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
  const params = await searchParams;
  const context = accessContext(params);
  const jar = await cookies();
  const session = jar.get(participantCookieName);
  const mode = verificationMode();
  const participant = participantForSession((session ?? jar.get(legacyParticipantCookieName))?.value, mode);
  if (!participant) redirect(accessAuthPath("/dang-nhap", context));
  if (context) redirect(accessDestination(context));

  const profile = participantProfile(participant.email, mode);
  if (!profile) redirect("/dang-nhap");
  const name = `${participant.lastName} ${participant.firstName}`.trim();
  const initials = [participant.lastName, participant.firstName].map(part => Array.from(part.trim())[0] ?? "").join("").toLocaleUpperCase("vi");
  const birthday = new Date(profile.birthDate + "T00:00:00+07:00");
  const gender = profile.gender === "male" ? "Nam" : profile.gender === "female" ? "Nữ" : "Chưa cung cấp";
  const programRegistrations = participantProgramRegistrations(participant.email);
  const eventRegistrations = new Map(programRegistrations.filter(program => program.kind === "event").map(program => [program.id, program]));
  const issuedPasses = participantPasses(participant.email);
  const issuedSiteIds = new Set(issuedPasses.map(pass => pass.site_id));
  const registrationsWithoutPass = programRegistrations.filter(program => program.kind === "contest" || !issuedSiteIds.has(program.id));
  const passes = await Promise.all(issuedPasses.map(async pass => ({
    ...pass, qr: pass.code ? await QRCode.toDataURL(pass.code, { width: 176, margin: 4, errorCorrectionLevel: "M" }) : null,
    registration: eventRegistrations.get(pass.site_id),
  })));

  return <main className="profile-page profile-overview">
    <div className="profile-wrap">
      <header className="profile-banner profile-overview-banner">
        <div className="profile-identity">
          {profile.avatarAt ? <Image src={`/tai-khoan/anh-dai-dien?v=${profile.avatarAt}`} alt="" width={64} height={64}
            className="profile-avatar" unoptimized /> : <span className="profile-avatar" aria-hidden="true">{initials || <UserRound size={24} />}</span>}
          <div>
            <p>Hồ sơ cá nhân</p>
            <h1>{name || "Tài khoản của bạn"}</h1>
          </div>
        </div>
        <div className="profile-banner-actions">
          <Link href="/tai-khoan/chinh-sua" className="button profile-edit-link"><Pencil size={16} aria-hidden="true" /> Chỉnh sửa</Link>
          <form action={signOutParticipant}>
            <button type="submit" className="button profile-signout"><LogOut size={16} aria-hidden="true" /> Đăng xuất</button>
          </form>
        </div>
      </header>

      <div className="profile-grid">
        <div className="profile-column">
          <section className="profile-card" id="suat-ngay-hoi" aria-labelledby="profile-passes-title">
            <div className="profile-section-head">
              <span className="profile-icon"><Ticket size={21} aria-hidden="true" /></span>
              <h2 id="profile-passes-title">Suất ngày hội của tôi</h2>
            </div>
            {passes.length === 0 && registrationsWithoutPass.length === 0 && <div className="profile-empty">
              <span className="profile-icon"><QrCode size={26} aria-hidden="true" /></span>
              <h3>Chưa có suất ngày hội</h3>
              <p>Địa điểm, mã tham gia và mã QR sẽ hiện ở đây khi Ban tổ chức cấp suất cho bạn.</p>
              <Link className="button secondary" href="/ngay-hoi">Xem thông tin ngày hội <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>}
            {passes.length > 0 && <div className="profile-pass-list">{passes.map(pass => <article className="profile-pass" key={pass.id}>
              <div className="profile-pass-top">
                <div>
                  <h3><MapPin size={18} aria-hidden="true" />{pass.label}</h3>
                  <p className="profile-pass-date"><CalendarDays size={16} aria-hidden="true" />
                    <time dateTime={pass.day}>{festivalDate.format(new Date(pass.day + "T00:00:00+07:00"))}</time></p>
                </div>
                <span className="profile-status" data-state={pass.cancelled ? "idle" : pass.checked_at || pass.registration?.checked_in_at ? "complete" : "waiting"}>
                  <ClipboardCheck size={15} aria-hidden="true" />
                  {pass.cancelled ? "Đã hủy" : pass.registration?.checked_out_at ? "Đã check-out" : pass.checked_at || pass.registration?.checked_in_at ? "Đã check-in" : "Chưa check-in"}
                </span>
              </div>
              {pass.qr && <div className="profile-qr">
                <Image src={pass.qr} alt="Mã QR dùng để check-in tại ngày hội" width={176} height={176} unoptimized />
                <div><span>Mã tham gia</span><strong>{pass.code}</strong><p>Đưa mã QR này cho Ban tổ chức khi check-in.</p></div>
              </div>}
              {pass.registration?.code && <ProgramRegistrationQr code={pass.registration.code} title={pass.label} />}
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
            </article>)}</div>}
            {registrationsWithoutPass.length > 0 && <section className="profile-registration-group" aria-labelledby="profile-registrations-title">
              <div className="profile-section-head">
                <span className="profile-icon"><ClipboardList size={18} aria-hidden="true" /></span>
                <h3 id="profile-registrations-title">Chương trình đã đăng ký</h3>
              </div>
              <div className="profile-registration-list">{registrationsWithoutPass.map(program => {
                const event = program.kind === "event";
                const Icon = event ? MapPin : Trophy;
                const href = `${event ? "/ngay-hoi" : "/cuoc-thi"}/${encodeURIComponent(program.id)}`;
                return <article className="profile-pass profile-registration" key={`${program.kind}:${program.id}`}>
                  <div className="profile-pass-top">
                    <div>
                      <h3><Icon size={18} aria-hidden="true" /><Link href={href}>{program.label}</Link></h3>
                      {program.day && <p className="profile-pass-date"><CalendarDays size={16} aria-hidden="true" />
                        <time dateTime={program.day}>{festivalDate.format(new Date(program.day + "T00:00:00+07:00"))}</time>
                      </p>}
                    </div>
                    <span className="profile-status" data-state="complete"><ClipboardCheck size={15} aria-hidden="true" />
                      {program.checked_out_at ? "Đã check-out" : program.checked_in_at ? "Đã check-in" : "Đã đăng ký"}
                    </span>
                  </div>
                  {program.code && <ProgramRegistrationQr code={program.code} title={program.label} />}
                </article>;
              })}</div>
            </section>}
          </section>
        </div>

        <div className="profile-column">
          <section className="profile-card profile-details" aria-labelledby="profile-details-title">
            <div className="profile-section-head">
              <span className="profile-icon"><UserRound size={20} aria-hidden="true" /></span>
              <h2 id="profile-details-title">Thông tin tài khoản</h2>
            </div>
            <dl>
              <div><dt><span className="profile-icon" aria-hidden="true"><UserRound size={17} /></span>Họ và tên</dt><dd>{name || "Chưa cung cấp"}</dd></div>
              <div><dt><span className="profile-icon" aria-hidden="true"><Mail size={17} /></span>Email đăng ký</dt><dd>{participant.email}
                <span className="profile-status" data-state="complete"><BadgeCheck size={15} aria-hidden="true" /> Đã xác nhận</span></dd></div>
              <div><dt><span className="profile-icon" aria-hidden="true"><CalendarDays size={17} /></span>Ngày sinh</dt><dd>{
                Number.isFinite(birthday.getTime()) ? <time dateTime={profile.birthDate}>{festivalDate.format(birthday)}</time> : "Chưa cung cấp"
              }</dd></div>
              <div><dt><span className="profile-icon" aria-hidden="true"><Phone size={17} /></span>Số điện thoại</dt><dd>{profile.phone || "Chưa cung cấp"}</dd></div>
              <div><dt><span className="profile-icon" aria-hidden="true"><UserRound size={17} /></span>Giới tính</dt><dd>{gender}</dd></div>
              <div><dt><span className="profile-icon" aria-hidden="true"><GraduationCap size={18} /></span>{studentIdLabel}</dt><dd>{participant.studentId || "Chưa cung cấp"}</dd></div>
            </dl>
          </section>
          <nav className="profile-card profile-shortcuts" aria-labelledby="profile-shortcuts-title">
            <h2 id="profile-shortcuts-title">Liên kết nhanh</h2>
            <Link href="/danh-gia"><span className="profile-icon"><BookOpenCheck size={19} aria-hidden="true" /></span>Đánh giá năng lực <ChevronRight size={16} aria-hidden="true" /></Link>
            <Link href="/cuoc-thi"><span className="profile-icon"><Trophy size={19} aria-hidden="true" /></span>Cuộc thi và kết quả <ChevronRight size={16} aria-hidden="true" /></Link>
          </nav>
        </div>
      </div>
    </div>
  </main>;
}

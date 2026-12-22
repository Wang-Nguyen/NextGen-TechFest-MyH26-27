import { profileReady, setupPath } from "@/lib/phone-verification";
import ImagePermission from "./image-permission";
import {
  ArrowRight, BadgeCheck, BookOpenCheck, BriefcaseBusiness, CalendarDays, ChevronRight, ClipboardCheck, ClipboardList, GraduationCap,
  LogOut, Mail, Pencil, Phone, Ticket, Trophy, UserRound,
} from "lucide-react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import {mine} from "@/lib/experience";
import MyExperiences from "../trai-nghiem/profile";
import ProfileQr from "./profile-qr";
import { assessmentVisits, guestPrograms, participantActivities, personalQrPayload, participantPasses, participantProgramRegistrations } from "@/lib/admin-operations";
import { accessAuthPath, accessContext, accessDestination, type AccessQuery } from "@/lib/access-context";
import { verificationMode } from "@/lib/mail";
import { latestReleasedAssessments, onlineAssessmentHistory } from "@/lib/assessment-store";
import { participantProfile } from "@/lib/participant-profile";

import { legacyParticipantCookieName, participantCookieName, participantForSession } from "@/lib/store";
import { signOutParticipant } from "../actions";
import ProgramRegistrationQr from "../program-registration-qr";
import RegistrationQrDialog from "../registration-qr-dialog";
import AssessmentResult from "../danh-gia/assessment-result";
import "../danh-gia/online-assessment.css";
import "./profile.css";

export const metadata = { title: "Hồ sơ cá nhân" };

const festivalDate = new Intl.DateTimeFormat("vi-VN", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});

function AssessmentStatus({ value }: { value: string | null }) {
  const label = value === "done" ? "Đã hoàn tất" : value === "paper" ? "Chờ nhập phiếu giấy" : "Chưa hoàn tất";
  return <span className="profile-status" data-state={value === "done" ? "complete" : value === "paper" ? "waiting" : "idle"}>{label}</span>;
}

function ActivityProgress({ email, kind, id }: { email: string; kind: "events" | "contests"; id: string }) {
  const items = participantActivities(kind, id, email);
  if (!items.length) return null;
  const count = items.filter(item => item.scannedAt).length;
  const next = items.find(item => !item.scannedAt);
  return <details className="profile-activities">
    <summary>{next ? "Lịch hoạt động" : "Hoàn thành chương trình"} · {count}/{items.length}</summary>
    <ol>{items.map(item => <li key={item.activityId}>
      <strong>{item.title}</strong>
      <span>{[item.day.split("-").reverse().join("/"), item.time, item.location].filter(Boolean).join(" · ")}</span>
      <span className="profile-status" data-state={item.scannedAt ? "complete" : item === next ? "waiting" : "idle"}>
        {item.scannedAt ? "Đã quét · " + new Date(item.scannedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) :
          item === next ? "Tiếp theo" : "Chưa quét"}
      </span>
    </li>)}</ol>
  </details>;
}

function ProgramRegistrationItems({ programs, email }: { email: string; programs: ReturnType<typeof participantProgramRegistrations> }) {
  return programs.map(program => {
    const href = `${program.kind === "event" ? "/ngay-hoi" : "/cuoc-thi"}/${encodeURIComponent(program.id)}`;
    return <article className="profile-pass" key={program.id}>
      <div className="profile-pass-top">
        <div className="profile-program-info">
          <h4><Link href={href}>{program.label}</Link></h4>
          {program.day && <p className="profile-pass-date"><CalendarDays size={15} aria-hidden="true" />
            <time dateTime={program.day}>{festivalDate.format(new Date(program.day + "T00:00:00+07:00"))}</time>
          </p>}
        </div>
        <div className="profile-program-actions">
          <span className="profile-status" data-state="complete"><ClipboardCheck size={15} aria-hidden="true" />
            {program.checked_out_at ? "Đã check-out" : program.checked_in_at ? "Đã check-in" : "Đã đăng ký"}
          </span>
          {program.code && <ProgramRegistrationQr code={program.code} title={program.label} />}
        </div>
      </div>
      <ActivityProgress email={email} kind={program.kind === "event" ? "events" : "contests"} id={program.id} />
    </article>;
  });
}

export default async function Profile({ searchParams }: { searchParams: Promise<AccessQuery> }) {
  const params = await searchParams;
  const context = accessContext(params);
  const jar = await cookies();
  const session = jar.get(participantCookieName);
  const mode = verificationMode();
  const participant = participantForSession((session ?? jar.get(legacyParticipantCookieName))?.value, mode);
  if (!participant) redirect(accessAuthPath("/dang-nhap", context));
  if (!profileReady(participant.email)) redirect(setupPath(context));
  if (context) redirect(accessDestination(context));

  const profile = participantProfile(participant.email, mode);
  if (!profile) redirect("/dang-nhap");
  const name = `${participant.lastName} ${participant.firstName}`.trim();
  const initials = [participant.lastName, participant.firstName].map(part => Array.from(part.trim())[0] ?? "").join("").toLocaleUpperCase("vi");
  const birthday = new Date(profile.birthDate + "T00:00:00+07:00");
  const gender = profile.gender === "male" ? "Nam" : profile.gender === "female" ? "Nữ" : "Chưa cung cấp";
  const programRegistrations = [...participantProgramRegistrations(participant.email), ...guestPrograms(participant.email)];
  const experiences=mine(participant.email);
  const visits = assessmentVisits(participant.email);
  const personalQr = await QRCode.toDataURL(personalQrPayload(participant.email), { width: 256, margin: 4 });
  const assessmentHistory = onlineAssessmentHistory(participant.email);
  const releasedAssessments = latestReleasedAssessments(participant.email);
  const eventRegistrations = new Map(programRegistrations.filter(program => program.kind === "event").map(program => [program.id, program]));
  const issuedPasses = participantPasses(participant.email);
  const issuedSiteIds = new Set(issuedPasses.map(pass => pass.site_id));
  const eventSignups = programRegistrations.filter(program => program.kind === "event" && !issuedSiteIds.has(program.id));
  const contests = programRegistrations.filter(program => program.kind === "contest");
  const passes = await Promise.all(issuedPasses.map(async pass => ({
    ...pass, qr: pass.code ? await QRCode.toDataURL(pass.code, { width: 256, margin: 4, errorCorrectionLevel: "M" }) : null,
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
          <ProfileQr image={personalQr} name={name} />
          <Link href="/tai-khoan/chinh-sua" className="button profile-edit-link"><Pencil size={16} aria-hidden="true" /> Chỉnh sửa</Link>
          <form action={signOutParticipant}>
            <button type="submit" className="button profile-signout"><LogOut size={16} aria-hidden="true" /> Đăng xuất</button>
          </form>
        </div>
      </header>

      <div className="profile-grid">
        <div className="profile-column">
          <section className="profile-card" id="suat-ngay-hoi" aria-labelledby="profile-programs-title">
            <div className="profile-section-head">
              <span className="profile-icon"><ClipboardList size={21} aria-hidden="true" /></span>
              <h2 id="profile-programs-title">Chương trình đã đăng ký</h2>
            </div>
            <MyExperiences works={experiences}/>
            <ImagePermission email={participant.email}/>
            {visits.length > 0 && <section className="profile-program-group">
              <h3><BookOpenCheck size={17} aria-hidden /> Đánh giá năng lực</h3>
              {visits.map(visit => <article key={visit.id} className="profile-pass">
                <strong>{visit.title}</strong>
                <p className="profile-pass-date">Đã điểm danh · {festivalDate.format(Number(visit.scanned_at))}</p>
              </article>)}
            </section>}
            {experiences.length===0 && visits.length === 0 && passes.length === 0 && eventSignups.length === 0 && contests.length === 0 && <div className="profile-empty">
              <span className="profile-icon"><Ticket size={24} aria-hidden="true" /></span>
              <h3>Bạn chưa đăng ký chương trình nào</h3>
              <div className="profile-empty-links">
                <Link className="button secondary" href="/ngay-hoi">Xem ngày hội <ArrowRight size={16} aria-hidden="true" /></Link>
                <Link className="button secondary" href="/cuoc-thi">Xem cuộc thi <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            </div>}
            {(passes.length > 0 || eventSignups.length > 0) && <section className="profile-program-group" aria-labelledby="profile-events-title">
              <h3 id="profile-events-title"><Ticket size={17} aria-hidden="true" /> Ngày hội</h3>
              <div className="profile-pass-list">
                {passes.map(pass => <article className="profile-pass" key={pass.id}>
                  <div className="profile-pass-top">
                    <div className="profile-program-info">
                      <h4>{pass.cancelled ? pass.label : <Link href={`/ngay-hoi/${encodeURIComponent(pass.site_id)}`}>{pass.label}</Link>}</h4>
                      <p className="profile-pass-date"><CalendarDays size={16} aria-hidden="true" />
                        <time dateTime={pass.day}>{festivalDate.format(new Date(pass.day + "T00:00:00+07:00"))}</time></p>
                    </div>
                    <div className="profile-program-actions">
                      <span className="profile-status" data-state={pass.cancelled ? "idle" : pass.checked_at || pass.registration?.checked_in_at ? "complete" : "waiting"}>
                        <ClipboardCheck size={15} aria-hidden="true" />
                        {pass.cancelled ? "Đã hủy" : pass.checked_out_at || pass.registration?.checked_out_at ? "Đã check-out" : pass.checked_at || pass.registration?.checked_in_at ? "Đã check-in" : "Chưa check-in"}
                      </span>
                      {pass.qr && <RegistrationQrDialog image={pass.qr} title={pass.label} code={pass.code ?? undefined}
                        label="QR cấp suất" issuedPass />}
                    </div>
                  </div>
                  {!pass.cancelled && <ActivityProgress email={participant.email} kind="events" id={pass.site_id} />}
                  <div className="profile-assessments">
                    <h5>Tiến độ đánh giá</h5>
                    <dl>
                      <div><dt><BookOpenCheck size={18} aria-hidden="true" /> Năng lực số</dt><dd><AssessmentStatus value={pass.digital} /></dd></div>
                      <div><dt><BriefcaseBusiness size={18} aria-hidden="true" /> Năng lực nghề nghiệp</dt><dd><AssessmentStatus value={pass.career} /></dd></div>
                    </dl>
                  </div>
                  {pass.summary && <section className="profile-assessment-result">
                    <h5>Hồ sơ năng lực đã phát hành</h5>
                    {pass.score !== null && <p>Điểm bài số <strong>{pass.score}/100</strong></p>}
                    <p>{pass.summary}</p>
                  </section>}
                </article>)}
                <ProgramRegistrationItems email={participant.email} programs={eventSignups} />
              </div>
            </section>}
            {contests.length > 0 && <section className="profile-program-group" aria-labelledby="profile-contests-title">
              <h3 id="profile-contests-title"><Trophy size={17} aria-hidden="true" /> Cuộc thi</h3>
              <div className="profile-pass-list"><ProgramRegistrationItems email={participant.email} programs={contests} /></div>
            </section>}
          </section>
        </div>

        <div className="profile-column">
          <section className="profile-card" id="hanh-trinh-danh-gia" aria-labelledby="assessment-history-title">
            <div className="profile-section-head">
              <span className="profile-icon"><BookOpenCheck size={20} aria-hidden="true" /></span>
              <h2 id="assessment-history-title">Hồ sơ năng lực số và nghề nghiệp</h2>
            </div>
            <MyExperiences works={experiences} results/>
            {releasedAssessments.map(assessment => <details key={assessment.id} className="profile-assessment-result">
              <summary>{assessment.result.track === "digital" ? "Năng lực số" : "Nghề nghiệp nền tảng"} · {festivalDate.format(assessment.releasedAt)}</summary>
              <AssessmentResult value={assessment.result} recommendations={assessment.recommendations} activityLinks={assessment.activityLinks} />
            </details>)}
            {assessmentHistory.length ? <ul className="profile-attempts">{assessmentHistory.map(attempt => <li key={attempt.id}>
              <Link href={`/danh-gia/lam-bai/${attempt.id}`} aria-label={attempt.title}>
                {attempt.title}<ChevronRight size={18} aria-hidden />
                <span data-status={attempt.status}>{attempt.status === "released" ? `Phát hành ${festivalDate.format(attempt.releasedAt!)}`
                  : attempt.status === "active" ? "Đang làm" : attempt.status === "expired" ? "Đã hết thời gian" : "Chờ phát hành"}</span>
              </Link>
            </li>)}</ul> : <p>Chưa có lượt đánh giá trực tuyến.</p>}
            <Link className="festival-button outlined profile-assessment-link" href="/danh-gia#bai-danh-gia">Xem các bài đánh giá <ArrowRight size={16} aria-hidden /></Link>
          </section>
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
              <div><dt><span className="profile-icon" aria-hidden="true"><GraduationCap size={18} /></span>Mã số học sinh</dt><dd>{participant.studentId || "Chưa cung cấp"}</dd></div>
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

import Link from "next/link";
import type { ReactNode } from "react";
import type { rows } from "@/lib/admin-operations";
import { contestEntryPath } from "@/lib/access-context";
import { contestFormats, editorialData, eventRegistrationDeadline, formatProgramFee, localProgramDateTime, programRegistrationStatus, programSchedule } from "@/lib/program-editorial";
import { ProgramHero, ProgramSection, programDate, programDateTime } from "./program-public";

type Program = ReturnType<typeof rows>[number];

function Schedule({ value, firstDay }: { value?: string; firstDay?: string }) {
  const entries = programSchedule(value);
  if (!entries.length) return null;
  return <ol className="program-agenda">{entries.map(({ day, time, title, location }, index) => {
    const date = day || firstDay;
    return <li key={index}>
      <time dateTime={date ? date + (time ? "T" + time : "") : time}>
        {date && <small>{programDate(date)}</small>}{time}
      </time>
      <div><strong>{title}</strong>{location && <small>{location}</small>}</div>
    </li>;
  })}</ol>;
}

function ProgramLink({ href, label }: { href?: string; label: string }) {
  return href && <a className="festival-button outlined" href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

function ProgramTime({ value }: { value?: string }) {
  if (!value) return null;
  const date = localProgramDateTime(value);
  return <time dateTime={new Date(date).toISOString()}>{programDateTime.format(date)}</time>;
}

function ContestFacts({ title, tone, children }: { title: string; tone: "organizers" | "entry" | "dates"; children: ReactNode }) {
  return <div className="program-fact-group" data-tone={tone}>
    <h3>{title}</h3>
    <dl className="rule-details">{children}</dl>
  </div>;
}

export function ProgramRegistration({ info, fallbackDeadline, entryHref, ended, registered }: {
  info: Record<string, string>; fallbackDeadline?: number; entryHref?: string; ended?: boolean; registered?: boolean;
}) {
  if (ended || registered) return <>
    {ended && <span className="festival-button program-ended">ĐÃ KẾT THÚC</span>}
    {registered && <span className="festival-button program-registered">Đã đăng ký</span>}
  </>;
  const status = programRegistrationStatus(info, fallbackDeadline);
  if (status === "closed") return <span className="program-registration-note">Đã hết hạn đăng ký</span>;
  if (status !== "open") return <span className="program-registration-note">Chưa mở đăng ký</span>;
  const label = "Đăng ký tham dự chương trình";
  if (entryHref) return <Link className="festival-button program-registration-action" href={entryHref}>{label}</Link>;
  if (info.registrationMode === "internal") return <span className="program-registration-note">Biểu mẫu đăng ký trên TechFest</span>;
  return <a className="festival-button program-registration-action" href={info.registrationUrl} rel="noopener noreferrer">{label}</a>;
}

type DetailProps = { record: Program; coverSrc?: string; registered?: boolean };

export function EventProgram({ record: site, coverSrc, entryHref, registered }: DetailProps & { entryHref?: string }) {
  const info = editorialData(site.details);
  const day = String(site.day);
  return <>
    <ProgramHero category="Ngày hội" title={String(site.label)} info={info} image="event" coverSrc={coverSrc}>
      <Link className="festival-button outlined" href="/ngay-hoi">Lịch ngày hội</Link>
      <ProgramRegistration info={info} fallbackDeadline={eventRegistrationDeadline(day, info.endDay)} entryHref={entryHref}
        ended={Boolean(site.ended_at)} registered={registered} />
    </ProgramHero>
    <div className="section container program-detail">
      <div>
        <ProgramSection title="Giới thiệu chương trình" text={info.description} />
        <ProgramSection title="Điểm nổi bật" text={info.highlights} />
        {info.agenda && <ProgramSection title="Lịch hoạt động"><Schedule value={info.agenda} firstDay={day} /></ProgramSection>}
        <ProgramSection title="Cách tham gia và check-in" text={info.participation}>
          {info.documentUrl && <ProgramLink href={info.documentUrl} label="Mở tài liệu và biểu mẫu" />}
        </ProgramSection>
        <ProgramSection title="Chuẩn bị trước khi đến" text={info.preparation} />
        <ProgramSection title="Hỗ trợ tiếp cận và lưu ý an toàn" text={info.accessibility} />
        <ProgramSection title="Câu hỏi thường gặp" text={info.faq} />
      </div>
      <div>
        <ProgramSection title="Thông tin ngày hội">
          <dl className="rule-details">
            <div><dt>Ngày tổ chức</dt><dd><time dateTime={day}>{programDate(day)}</time>
              {info.endDay && info.endDay !== day && <> – <time dateTime={info.endDay}>{programDate(info.endDay)}</time></>}</dd></div>
            <div><dt>Địa điểm</dt><dd>{site.venue}</dd></div>
            <div><dt>Sức chứa</dt><dd>{site.capacity} người</dd></div>
            {info.organizer && <div><dt>Đơn vị tổ chức</dt><dd>{info.organizer}</dd></div>}
            {info.coorganizers && <div><dt>Đơn vị phối hợp và đối tác</dt><dd>{info.coorganizers}</dd></div>}
            {info.audience && <div><dt>Đối tượng tham gia</dt><dd>{info.audience}</dd></div>}
            {info.fee && <div><dt>Phí tham gia</dt><dd>{formatProgramFee(info.fee)}</dd></div>}
            {info.registrationClose && <div><dt>Hạn đăng ký</dt><dd><ProgramTime value={info.registrationClose} /></dd></div>}
          </dl>
          <ProgramLink href={info.mapUrl} label="Mở bản đồ" />
        </ProgramSection>
        <ProgramSection title="Liên hệ" text={info.contact} />
      </div>
    </div>
  </>;
}

export function ContestProgram({ record: contest, coverSrc, preview = false, registered }: DetailProps & { preview?: boolean }) {
  const info = editorialData(contest.details);
  const deadline = contest.deadline ? Number(contest.deadline) : undefined;
  const format = contestFormats.find(item => item.value === info.format)?.label;
  return <>
    <ProgramHero category="Hạng mục dự thi" title={String(contest.title)} info={info} image="robot" coverSrc={coverSrc}>
      <ProgramRegistration info={info} fallbackDeadline={deadline} entryHref={preview ? undefined : contestEntryPath(String(contest.id))}
        ended={Boolean(contest.ended_at)} registered={registered} />
      <Link className="festival-button outlined" href="/cuoc-thi">Tất cả hạng mục</Link>
    </ProgramHero>
    <div className="section container program-detail">
      <div>
        <ProgramSection title="Giới thiệu hạng mục" text={info.description} />
        <ProgramSection title="Chủ đề và đề bài" text={info.theme} />
        <ProgramSection title="Các vòng thi và mốc thời gian" text={info.milestones}>
          {info.rounds && <Schedule value={info.rounds} />}
        </ProgramSection>
        <ProgramSection title="Thể lệ và điều kiện" text={String(contest.rules || "")}>
          {info.rulesUrl && <ProgramLink href={info.rulesUrl} label="Mở văn bản thể lệ" />}
        </ProgramSection>
        <ProgramSection title="Yêu cầu và cách nộp bài" text={info.submission}>
          {info.documentUrl && <ProgramLink href={info.documentUrl} label="Mở tài liệu và biểu mẫu" />}
        </ProgramSection>
        <ProgramSection title="Tiêu chí chấm" text={info.rubric} />
        <ProgramSection title="Phúc khảo" text={info.appeals} />
        <ProgramSection title="Câu hỏi thường gặp" text={info.faq} />
      </div>
      <div>
        <ProgramSection title="Thông tin dự thi">
          {(info.organizer || info.coorganizers || info.venue) && <ContestFacts title="Đơn vị và địa điểm" tone="organizers">
            {info.organizer && <div><dt>Đơn vị tổ chức</dt><dd>{info.organizer}</dd></div>}
            {info.coorganizers && <div><dt>Đơn vị phối hợp và đối tác</dt><dd>{info.coorganizers}</dd></div>}
            {info.venue && <div><dt>Địa điểm hoặc hình thức tổ chức</dt><dd>{info.venue}</dd></div>}
          </ContestFacts>}
          <ContestFacts title="Tham gia và suất chung kết" tone="entry">
            {info.audience && <div><dt>Đối tượng</dt><dd>{info.audience}</dd></div>}
            {format && <div><dt>Hình thức dự thi</dt><dd>{format}</dd></div>}
            {info.format!=="individual" && info.teamMin && info.teamMax && <div><dt>Thành viên mỗi đội</dt><dd>{info.teamMin}–{info.teamMax} người</dd></div>}
            {info.fee && <div><dt>Phí tham gia</dt><dd>{formatProgramFee(info.fee)}</dd></div>}
            <div><dt>Suất chung kết</dt><dd>{contest.quota}</dd></div>
          </ContestFacts>
          {(info.registrationOpen || info.registrationClose || deadline) ? <ContestFacts title="Lịch đăng ký và nộp bài" tone="dates">
            {info.registrationOpen && <div><dt>Mở đăng ký</dt><dd><ProgramTime value={info.registrationOpen} /></dd></div>}
            {info.registrationClose && <div><dt>Đóng đăng ký</dt><dd className="program-deadline"><ProgramTime value={info.registrationClose} /></dd></div>}
            {deadline && <div><dt>Hạn nộp (giờ Việt Nam)</dt><dd className="program-deadline"><time dateTime={new Date(deadline).toISOString()}>{programDateTime.format(deadline)}</time></dd></div>}
          </ContestFacts> : null}
        </ProgramSection>
        <ProgramSection title="Giải thưởng và quyền lợi" text={info.prizes} />
        <ProgramSection title="Liên hệ" text={info.contact} />
      </div>
    </div>
  </>;
}

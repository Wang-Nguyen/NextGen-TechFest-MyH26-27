import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CalendarDays, MapPin, UsersRound, type LucideIcon } from "lucide-react";
import { InteriorHero } from "./festival-ui";
import type { PrototypeImageName } from "@/lib/festival";
import { programRegistrationStatus } from "@/lib/program-editorial";
import "./program-public.css";

export type ProgramIconTone = "blue" | "purple" | "green" | "amber" | "rose" | "teal";

export const programDateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Ho_Chi_Minh",
});
export const programDate = (day:string) => day.split("-").reverse().join("/");
export function ProgramHero({ category, title, info, image, children, coverSrc = info.coverUrl }: {
  category:string; title:string; info:Record<string,string>; image:PrototypeImageName; children:ReactNode; coverSrc?:string;
}) {
  return <InteriorHero category={category} title={title} description={info.summary || ""} image={image}
    cover={coverSrc ? { src: coverSrc, alt: info.coverAlt || "" } : undefined}>
    {children}
  </InteriorHero>;
}

export function ProgramSection({ title, text, children, icon: Icon, tone = "blue" }: {
  title:string; text?:string; children?:ReactNode; icon:LucideIcon; tone?:ProgramIconTone;
}) {
  if (!text && !children) return null;
  return <section className="tile program-section">
    <h2 className="program-section-heading">
      <span className="program-section-icon" data-tone={tone} aria-hidden="true"><Icon size={19} strokeWidth={2.1} /></span>
      <span>{title}</span>
    </h2>
    {text && <p className="program-prose">{text}</p>}
    {children}
  </section>;
}

export function ProgramCard({ href, title, info, time, venue, ended, registered, registrationHref, registrationDeadline, image, registrationCount, capacity, fallbackImage, homeDate }: {
  href:string; title:string; info:Record<string,string>; time:string; venue?:string; ended?:boolean;
  registered?:boolean; registrationHref:string; registrationDeadline:number; image:"event" | "robot"; registrationCount:number;
  capacity?:number; fallbackImage?:string; homeDate?:{day:string;end?:string};
}) {
  const [year, month, day] = homeDate?.day.split("-") ?? [];
  const end = homeDate?.end;
  const countLabel = `${registrationCount} người đăng ký trên TechFest${capacity === undefined ? "" : `, sức chứa ${capacity} người`}`;
  const registrationStatus = !ended && !registered ? programRegistrationStatus(info, registrationDeadline) : undefined;
  return <article className="program-list-card">
    <div className="program-card-cover">
      <img src={info.coverUrl || fallbackImage || `/techfest/prototype/${image}.webp`}
        alt={info.coverUrl ? info.coverAlt || "" : ""} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
    </div>
    <div className="program-card-content">
      <h3><Link href={href}>{title}
        <span className="program-card-arrow" aria-hidden="true"><ArrowRight size={18} /></span>
      </Link></h3>
      {homeDate && day && (!end || end.slice(0,7)===homeDate.day.slice(0,7))
        ? <p className="program-card-meta frame-date" aria-label={time}><b>{day}{end && end!==homeDate.day && " - "+end.slice(8,10)}</b><span>Th {Number(month)}<br/>{year}</span></p>
        : <p className="program-card-meta"><CalendarDays size={17} aria-hidden="true" /><span>{time}</span></p>}
      {venue && <p className="program-card-meta"><MapPin size={17} aria-hidden="true" /><span>{venue}</span></p>}
      {info.summary && <p className="program-card-summary">{info.summary}</p>}
      <div className="program-card-footer">
        <div className="program-card-states">
          {homeDate && !ended && !registered && (registrationStatus==="unavailable" || registrationStatus==="scheduled") && <Link className="frame-details" href={href}>Xem tất cả »</Link>}
          {ended && <span className="program-card-status program-registration-closed">Đã kết thúc</span>}
          {registered && <span className="program-card-status program-registered">Đã đăng ký</span>}
          {registrationStatus === "open" &&
            <Link className="program-card-status program-registration-action" href={registrationHref}>Đăng ký <ArrowRight size={14} aria-hidden="true" /></Link>}
          {registrationStatus === "closed" && <span className="program-card-status program-registration-closed">Đã hết hạn đăng ký</span>}
        </div>
        <span className="program-card-count" role="img" aria-label={countLabel} title={countLabel}>
          <UsersRound size={16} aria-hidden="true" />{registrationCount}{capacity !== undefined && `/${capacity}`}
        </span>
      </div>
    </div>
  </article>;
}

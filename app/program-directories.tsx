import type { ReactNode } from "react";
import { contestEntryPath, festivalEntryPath } from "@/lib/access-context";
import type { publishedSites, publishedTracks } from "@/lib/admin-operations";
import { editorialData, eventRegistrationDeadline } from "@/lib/program-editorial";
import ProgramDirectory from "./program-directory";
import { ProgramCard, programDate, programDateTime } from "./program-public";

export function EventProgramList({ heading, sites, registered, showSearch = true, homeVariant = false, limit }: {
  heading: ReactNode; sites: ReturnType<typeof publishedSites>; registered: Set<string>; showSearch?: boolean;
  homeVariant?: boolean; limit?: number;
}) {
  const eventSites = limit === undefined ? sites : sites.slice(0, limit);
  const items = eventSites.map((site, index) => {
    const id = String(site.id);
    const title = String(site.label);
    const venue = String(site.venue);
    const info = editorialData(site.details);
    const day = String(site.day);
    const firstDate = programDate(day);
    const dates = info.endDay && info.endDay !== day ? `${firstDate} – ${programDate(info.endDay)}` : firstDate;
    return { id, searchText: [title, venue, info.summary].join(" "),
      content: <ProgramCard href={`/ngay-hoi/${id}`} image="event" title={title} time={dates} venue={venue}
        info={info} ended={Boolean(site.ended_at)} registrationCount={Number(site.registration_count)} capacity={Number(site.capacity)}
        registered={registered.has(id)} registrationHref={festivalEntryPath(id)} registrationDeadline={eventRegistrationDeadline(day, info.endDay)}
        homeDate={homeVariant ? { day, end: info.endDay } : undefined}
        fallbackImage={homeVariant ? `/techfest/home/day${index % 4}.webp` : undefined} /> };
  });
  return <ProgramDirectory heading={heading} items={items} label="ngày hội" placeholder={showSearch ? "Tên ngày hội hoặc địa điểm" : undefined}
    empty="Chưa có ngày hội nào được công bố." />;
}

export function ContestProgramList({ heading, tracks, registered, entryOnly = false, showSearch = true }: {
  heading: ReactNode; tracks: ReturnType<typeof publishedTracks>; registered: Set<string>; entryOnly?: boolean; showSearch?: boolean;
}) {
  const items = tracks.map(track => {
    const id = String(track.id);
    const title = String(track.title);
    const info = editorialData(track.details);
    const registrationHref = contestEntryPath(id);
    const deadline = Number(track.deadline);
    const time = `Hạn nộp ${programDateTime.format(deadline)}`;
    return { id, searchText: [title, info.venue, info.summary].join(" "),
      content: <ProgramCard href={entryOnly ? registrationHref : `/cuoc-thi/${id}`} image="robot" title={title}
        time={time} venue={info.venue} info={info} ended={Boolean(track.ended_at)} registrationCount={Number(track.registration_count)}
        registered={registered.has(id)} registrationHref={registrationHref} registrationDeadline={deadline} /> };
  });
  return <ProgramDirectory heading={heading} items={items} label="hạng mục" placeholder={showSearch ? "Tên hạng mục hoặc địa điểm" : undefined}
    empty={entryOnly ? "Hiện chưa có hạng mục nào mở đăng ký." : "Chưa có hạng mục nào được công bố."} />;
}

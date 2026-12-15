import Link from "next/link";
import { publishedSites, publishedTracks } from "@/lib/admin-operations";
import { digitalGroups, interestGroups, skillGroups, groupName, type AssessmentDefinition } from "@/lib/assessment-model";
import { scoreLabel, type AssessmentResult as Score } from "@/lib/assessment-score";

function ScoreBars({ scores, names }: { scores: Record<string, number | null>; names: Record<string, string> }) {
  return <dl className="assessment-score-bars">{Object.entries(names).map(([key, name]) => <div key={key}>
    <dt>{name}</dt><dd>{scores[key] === null ? "Chưa đủ dữ liệu" : `${scores[key]}/100`}</dd>
    {scores[key] !== null && <meter min={0} max={100} value={scores[key] ?? 0} aria-label={name} />}
  </div>)}</dl>;
}

export default function AssessmentResult({ value, recommendations, activityLinks }: {
  value: Score; recommendations?: AssessmentDefinition["recommendations"]; activityLinks?: AssessmentDefinition["activityLinks"];
}) {
  if ("correct" in value) return <section><h2>{scoreLabel(value)}</h2>
    <ScoreBars scores={value.groups} names={{ document: "Điểm trắc nghiệm" }} /></section>;
  const names = value.track === "digital" ? digitalGroups : interestGroups;
  const ranked = Object.keys(names).filter(key => value.groups[key] !== null)
    .sort((a, b) => (value.groups[b] ?? 0) - (value.groups[a] ?? 0));
  const strengths = ranked.slice(0, Math.min(2, Math.ceil(ranked.length / 2)));
  const priority = value.track === "digital" ? ranked.slice(strengths.length).slice(-2).reverse() : value.holland.split("");
  const suggestions = [...new Set(priority.flatMap(key => recommendations?.[key] ?? []))];
  const skillPriorities = value.track === "career" ? Object.keys(skillGroups).filter(key => value.skills[key] !== null && (value.skills[key] ?? 100) < 80)
    .sort((a, b) => (value.skills[a] ?? 0) - (value.skills[b] ?? 0)).slice(0, 2) : [];
  const skillSuggestions = [...new Set(skillPriorities.flatMap(key => recommendations?.[key] ?? []))];
  const linked = new Set([...strengths, ...priority, ...skillPriorities].flatMap(key => activityLinks?.[key]?.map(item => `${item.kind}/${item.id}`) ?? []));
  const activities = linked.size ? [
    ...publishedSites().filter(site => !site.ended_at && linked.has(`event/${site.id}`)).map(site => ({ href: `/ngay-hoi/${site.id}`, title: String(site.label) })),
    ...publishedTracks().filter(track => !track.ended_at && linked.has(`contest/${track.id}`)).map(track => ({ href: `/cuoc-thi/${track.id}`, title: String(track.title) })),
  ].slice(0, 5) : [];
  const radar = Object.keys(digitalGroups).map((key, index) => {
    const angle = index * Math.PI / 3 - Math.PI / 2;
    const radius = (value.groups[key] ?? 0) * .45;
    return `${50 + Math.cos(angle) * radius}% ${50 + Math.sin(angle) * radius}%`;
  }).join(", ");
  return <section className="tile assessment-result">
    <h2>{scoreLabel(value)}</h2>
    {value.track === "digital" ? <>
      <p>Đây là thang điểm nội bộ của TechFest.</p>
      <div className="assessment-result-grid">
        <div className="assessment-radar" aria-hidden="true"><div style={{ clipPath: `polygon(${radar})` }} /></div>
        <ScoreBars names={digitalGroups} scores={value.groups} />
      </div>
      {!!strengths.length && <p><strong>Nổi bật</strong> {strengths.map(key => groupName(key, value.track)).join(", ")}</p>}
      {!!priority.length && <p><strong>Nên rèn luyện</strong> {priority.map(key => groupName(key, value.track)).join(", ")}</p>}
    </> : <>
      <p>Kết quả giúp khám phá sở thích nghề nghiệp và chỉ có tính tham khảo.</p>
      {!!priority.length && <p><strong>Nhóm sở thích nổi bật</strong> {priority.map(key => groupName(key, value.track)).join(", ")}</p>}
      <ScoreBars names={interestGroups} scores={value.groups} />
      <h3>Kỹ năng nền tảng</h3>
      <ScoreBars names={skillGroups} scores={value.skills} />
      {!!skillPriorities.length && <p><strong>Kỹ năng nên rèn luyện</strong> {skillPriorities.map(key => groupName(key, value.track)).join(", ")}</p>}
      {!!skillSuggestions.length && <ul>{skillSuggestions.map(item => <li key={item}>{item}</li>)}</ul>}
    </>}
    {!!suggestions.length && <><h3>{value.track === "digital" ? "Gợi ý học tập" : "Ngành nghề và hoạt động nên khám phá"}</h3>
      <ul>{suggestions.map(item => <li key={item}>{item}</li>)}</ul></>}
    {!!activities.length && <><h3>Hoạt động TechFest phù hợp</h3>
      <ul>{activities.map(activity => <li key={activity.href}><Link href={activity.href}>{activity.title}</Link></li>)}</ul></>}
  </section>;
}

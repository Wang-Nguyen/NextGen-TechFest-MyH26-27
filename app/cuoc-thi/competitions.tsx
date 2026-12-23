"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import ProgramDirectory from "../program-directory";

export type Track = {
  id: string; title: string; image: string; status: string; summary?: string; group?: string;
  href?: string; entry?: string; venue?: string; format?: string; audience?: string;
  submission?: string; rubric?: string; dates?: string; deadline?: string;
};

export function CompetitionList({ tracks, preview }: { tracks: Track[]; preview: boolean }) {
  const [group, setGroup] = useState("");
  const [chosen, setChosen] = useState("");
  const selected = tracks.find(t => t.id === chosen) || tracks.find(t => t.id === "quest") || tracks[0];
  const visible = group ? tracks.filter(t => t.group === group) : tracks;
  const groups = ["Thử thách tại ngày hội","Cuộc thi sản phẩm"].filter(g => tracks.some(t => t.group === g));
  const items = visible.map(t => ({
    id: t.id, searchText: [t.title,t.venue,t.summary,t.group].join(" "),
    content: <article className="comp-card">
      <div className="comp-cover"><Image unoptimized src={t.image} fill alt="" referrerPolicy="no-referrer" /></div>
      <div>
        <small>{t.group || "Hạng mục dự thi"}</small>
        <h3>{t.href ? <Link href={t.href}>{t.title}</Link> : t.title}</h3>
        <p>{t.summary || t.venue}</p>
        <span>Hình thức cá nhân/đội: {t.format || "sẽ cập nhật"}</span>
        <span>{preview ? "Hạn đăng ký" : "Hạn nộp"}: {t.deadline || "sẽ cập nhật"}</span>
        <strong>{t.status}</strong>
        <div className="comp-actions">
          <a href="#the-le" onClick={() => setChosen(t.id)}>Xem thể lệ</a>
          {t.entry ? <Link href={t.entry}>Đăng ký dự thi</Link> :
            <button type="button" disabled>{t.status === "Đã đăng ký" ? t.status : "Đăng ký dự thi"}</button>}
        </div>
      </div>
    </article>,
  }));
  return <>
    <section id="hang-muc" aria-label="Hạng mục dự thi" data-preview={preview}>
      <ProgramDirectory label="hạng mục" placeholder={preview ? undefined : "Tên hạng mục hoặc địa điểm"} items={items}
        empty="Chưa có hạng mục phù hợp." heading={<>
          <h2 className="comp-sr">{preview ? "Hạng mục minh họa" : "Hạng mục đã công bố"}</h2>
          <div className="comp-tabs">
            {groups.map(g => <button type="button" key={g} aria-pressed={g === group}
              onClick={() => setGroup(group === g ? "" : g)}>{g}</button>)}
          </div>
        </>} />
    </section>
    <section id="the-le" className="comp-rules">
      <div>
        <h2>{selected.title}</h2>
        <p>Đọc kỹ điều kiện và cách chấm điểm trước khi đăng ký.{preview && " Thông tin bên dưới là ví dụ minh họa."}</p>
        <select aria-label="Chọn hạng mục xem thể lệ" value={selected.id} onChange={e => setChosen(e.target.value)}>
          {tracks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        {selected.href ? <Link href={selected.href}>Đọc văn bản thể lệ ›</Link> :
          <details className="comp-sample"><summary>Đọc văn bản thể lệ mẫu</summary>
            <p>{selected.summary} {selected.submission} {selected.dates}</p>
            <p>Thể lệ chính thức sẽ được cập nhật khi Ban tổ chức công bố hạng mục.</p>
          </details>}
      </div>
      <dl>{[["Đối tượng",selected.audience],["Hình thức",selected.format],["Yêu cầu",selected.submission || selected.summary],
        ["Tiêu chí",selected.rubric],["Lịch dự kiến",selected.dates]].map(([title,value]) =>
          <div key={title}><dt>{title}</dt><dd>{value || "Sẽ cập nhật"}</dd></div>)}</dl>
    </section>
  </>;
}

type Site = { id: string; title: string; venue: string; day: string };
export function Locations({ sites }: { sites: Site[] }) {
  const [current, setCurrent] = useState(0);
  const points = sites.length ? sites : [1,2,3].map(n => ({
    id: String(n), title: "Điểm trải nghiệm 0" + n, venue: "Chưa xác nhận tọa độ", day:""
  }));
  const active = points[current] || points[0];
  return <section className="comp-map">
    <h2>Bản đồ địa điểm</h2>
    <div>
      <div className="comp-region">
        <Image src="/techfest/competitions/map.webp" alt="Bản đồ minh họa miền Nam" width={832} height={432} unoptimized />
        {[["39%","40%"],["61%","31%"],["55%","64%"]].map(([left,top],i) => points[i] &&
          <button key={i} style={{left,top}} aria-label={points[i].title} aria-pressed={current === i}
            onClick={() => setCurrent(i)}>●　0{i+1}</button>)}
      </div>
      <div className="comp-places">
        <h3>Chọn điểm trải nghiệm</h3>
        <p>Bản đồ minh họa, không thể hiện vị trí chính thức.</p>
        <div>{points.map((s,i) => <button key={s.id} aria-pressed={active.id === s.id} onClick={() => setCurrent(i)}>
          <strong>◉　{s.title}</strong><span>{s.venue}</span>
        </button>)}</div>
        {sites.length > 0 && <Link href={`/ngay-hoi/${active.id}`}>Xem địa điểm · {active.day} ›</Link>}
      </div>
    </div>
  </section>;
}

export function Submissions({ tracks, signedIn }: { tracks: Track[]; signedIn: boolean }) {
  const [id,setId] = useState("");
  const selected = tracks.find(t => t.id === id) || tracks[0];
  return <section>
    <h2>Quản lý bài nộp</h2>
    <p>Theo dõi từng sản phẩm sau khi đăng ký.</p>
    <div className="comp-panel">
      <strong className="comp-draft">Nháp</strong>
      <select aria-label="Chọn hạng mục nộp bài" disabled={!selected} value={selected?.id || ""} onChange={e => setId(e.target.value)}>
        {!selected && <option>{signedIn ? "Chưa đăng ký hạng mục nào" : "Đăng nhập để xem hạng mục"}</option>}
        {tracks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
      </select>
      <div className="comp-steps"><span>Nháp</span> → <span>Đã nộp</span> → <span>Rà soát</span></div>
      <p>{selected?.submission || "Xem hướng dẫn nộp bài trong thể lệ của từng hạng mục."}</p>
      <form key={selected?.id} onSubmit={event => {
        event.preventDefault();
        const url = new FormData(event.currentTarget).get("work");
        const draft = new Blob([`${selected?.title || "NEXTGEN TECHFEST"}\n${url}\n`], {type: "text/plain;charset=utf-8"});
        const link = document.createElement("a");
        link.href = URL.createObjectURL(draft);
        link.download = "techfest-ban-nhap.txt";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }}>
        <label htmlFor="contest-link">Liên kết bài dự thi</label>
        <input id="contest-link" type="url" name="work" placeholder="https://…" required pattern="https?://.+" />
        <small>Bản nháp được tải về máy. Để nộp bài, làm theo hướng dẫn của hạng mục.</small>
        <div className="comp-actions">
          <button type="submit">Tải bản nháp</button>
          <Link href={selected?.href || (signedIn ? "/dang-ky-du-thi" : "/dang-nhap")}>
            {selected ? "Cách nộp bài" : signedIn ? "Đăng ký dự thi" : "Đăng nhập"}
          </Link>
        </div>
      </form>
    </div>
  </section>;
}

type Result = { title: string; alias: string; rank: number; score: number; provisional: boolean };
const sampleScores = ["NG-1017","NG-1042","NG-1086","NG-1058"].map((alias,i) => ({
  title: "AI Creative", alias, rank: i+1, score: [96,92,89,85][i], provisional: false,
}));

export function Scoreboard({ results, preview }: { results: Result[]; preview: boolean }) {
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const scores = preview ? sampleScores : results;
  const rows = scores.filter(r => (!title || r.title === title) && r.alias.toLowerCase().includes(code.trim().toLowerCase()));
  return <section>
    <h2>Kết quả dự thi</h2>
    <p>{preview ? "Tra cứu theo mã dự thi. Bảng điểm dưới đây là dữ liệu mẫu." : "Tra cứu theo mã hồ sơ đã được công bố."}</p>
    <div className="comp-panel">
      <select aria-label="Hạng mục tra cứu" value={title} onChange={e => setTitle(e.target.value)}>
        <option value="">{preview ? "AI Creative · Minh họa" : "Tất cả hạng mục"}</option>
        {Array.from(new Set(results.map(r => r.title))).map(t => <option key={t}>{t}</option>)}
      </select>
      <label htmlFor="contest-code">Tra cứu mã dự thi</label>
      <input id="contest-code" type="search" placeholder="Nhập mã dự thi" value={code} onChange={e => setCode(e.target.value)} />
      <div className="comp-scores">
        <table><thead><tr><th>Hạng</th><th>Mã dự thi</th><th>Điểm / 100</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.alias}><td>{r.rank}{r.provisional && " (tạm thời)"}</td>
            <td>{r.alias}{!title && !preview && <small>{r.title}</small>}</td><td>{r.score}</td></tr>)}</tbody>
        </table>
        {!rows.length && <p role="status">{scores.length ? "Không tìm thấy mã phù hợp." : "Chưa có kết quả được công bố."}</p>}
      </div>
    </div>
  </section>;
}

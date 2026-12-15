"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { Building2, Calendar, Check, Copy, Download, ExternalLink, FileText, Filter, HardDrive, Lock, Plus, RefreshCw, Save, Square, Trash2, Upload, Video, X } from "lucide-react";
import { articleLibraryImagePath } from "@/lib/article-document";
import type { libraryFiles } from "@/lib/admin-operations";
import { operate } from "./operations-actions";
import "./media-library.css";

type Item = ReturnType<typeof libraryFiles>[number];
const formats = ["PNG","JPG","JPEG","GIF","WEBP","PDF","DOC","DOCX","XLS","XLSX","MP4"];
const pageSize = 24;
const subscribe = () => () => {};
const day = (time: number) => new Date(time + 7 * 3600000).toISOString().slice(0, 10);
const size = (bytes: number) => Math.max(1, Math.round(bytes / 1024)) + " KB";
const url = (item: Item) => articleLibraryImagePath + item.id;

function Preview({ item, large = false }: { item: Item; large?: boolean }) {
  if (item.mime.startsWith("image/")) return <Image unoptimized src={url(item)} alt={item.name} width={320} height={320} />;
  if (item.format === "MP4") return large ? <video controls src={url(item)} preload="metadata" /> : <Video size={46} />;
  return <FileText size={46} />;
}

function Unit() {
  return <div><strong><Building2 /> Đơn vị phụ trách</strong>
    <div className="ml-unit"><Lock /> TechFest <small>Cố định theo tài khoản</small></div>
  </div>;
}

function Modal({ title, close, children }: { title: ReactNode; close: () => void; children: ReactNode }) {
  return <dialog className="ml-modal" ref={node => { if (node && !node.open) node.showModal(); }}
    aria-label={typeof title === "string" ? title : "Chi tiết tệp"} onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <header>{title}<button aria-label="Đóng cửa sổ" onClick={close}><X /></button></header>
    {children}
  </dialog>;
}

export default function MediaLibrary({ files, manager, editor }: { files: Item[]; manager: boolean; editor?: string }) {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [busy, start] = useTransition();
  const [upload, setUpload] = useState(false);
  const [queue, setQueue] = useState<File[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<Item>();
  const [deleting, setDeleting] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [format, setFormat] = useState("");
  const [mode, setMode] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (!notice || detail || deleting.length) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice, detail, deleting.length]);
  const address = useRef<HTMLInputElement>(null);
  const matches = files.filter(item => {
    const date = day(item.createdAt);
    return (!format || format === item.format) && (!mode || ((!from || (mode === "day" ? date === from : date >= from)) &&
      (mode !== "range" || !to || date <= to)));
  });
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const current = Math.min(pages, page);
  const visible = matches.slice((current - 1) * pageSize, current * pageSize);
  const all = visible.length > 0 && visible.every(item => selected.includes(item.id));
  const editable = manager || (!!editor && editor === detail?.author);
  const reset = () => { setPage(1); setSelected([]); setNotice(""); };
  const close = () => { if (!busy) { setDetail(undefined); setNotice(""); } };
  const ask = (ids: string[]) => { setDeleting(ids); setNotice(""); };
  const message = notice && <p className="ml-message" role="status">{notice}</p>;
  function submit(operation: string, data: FormData) {
    if (busy) return;
    setNotice("");
    data.set("operation", operation);
    start(async () => {
      try {
        const result = await operate("content", { ok: false, message: "" }, data);
        if (result.ok) {
          if (operation === "media-upload") {
            setUpload(false); setQueue([]); setFormat(""); setMode(""); setFrom(""); setTo(""); setPage(1);
          }
          setSelected([]); setDetail(undefined); setDeleting([]);
        }
        setNotice(result.message);
      } catch { setNotice("Không thể hoàn tất thao tác. Vui lòng kiểm tra kết nối và thử lại."); }
    });
  }

  async function copy() {
    const field = address.current;
    if (!field) return;
    try {
      await navigator.clipboard.writeText(field.value);
      setNotice("Đã sao chép đường dẫn tệp.");
    } catch {
      field.select();
      setNotice("Đã chọn đường dẫn. Hãy dùng lệnh Sao chép trên thiết bị.");
    }
  }

  return <div className="ml" aria-busy={busy}>
    <header className="ml-panel ml-heading">
      <div><h1><span><HardDrive /></span>Thư Viện Đa Phương Tiện (Medias) <b>{matches.length} tệp</b></h1>
        <p>Lưu trữ tập trung hình ảnh, tài liệu PDF, Word, Excel và video MP4.</p></div>
      <div className="ml-row">
        <button title="Làm mới danh sách media" aria-label="Làm mới danh sách media" disabled={busy}
          onClick={() => { setSelected([]); setNotice(""); start(() => router.refresh()); }}><RefreshCw /></button>
        {(manager || editor) && <button className={upload ? "ml-dark" : "ml-blue"} disabled={!ready || busy} aria-expanded={upload}
          onClick={() => { setUpload(!upload); setQueue([]); setNotice(""); }}>
          {upload ? <><X />Đóng Form Tải Lên</> : <><Plus />Tải Lên Tệp Tin Mới</>}
        </button>}
      </div>
    </header>

    {upload && <form className="ml-panel ml-upload" onSubmit={event => {
      event.preventDefault();
      if (queue.length > 24 || queue.reduce((sum, file) => sum + file.size, 0) > 24000000) {
        setNotice("Mỗi lần tải tối đa 24 tệp, tổng dung lượng tối đa 24 MB."); return;
      }
      const data = new FormData(event.currentTarget);
      if (data.get("publish") === "yes") data.set("resource", "on");
      submit("media-upload", data);
    }}>
      <span><Upload size={24} /></span><h2>Tải Tệp Tin Lên Thư Viện</h2>
      <p>Chọn một hoặc nhiều tệp công khai. Ảnh và tài liệu tối đa 8 MB/tệp, video 20 MB/tệp.</p>
      <input type="file" aria-label="Chọn tệp" multiple required name="mediaFile" disabled={busy}
        accept={formats.map(x => "." + x.toLowerCase()).join(",")} onChange={event => {setQueue(Array.from(event.target.files ?? [])); setNotice("");}} />
      <div className="ml-fields">
        <label>Gắn vào Trung tâm tài nguyên?
          <select name="publish" disabled={busy}>
            <option value="no">Không (Tệp tin thông thường)</option><option value="yes">Có (Hiển thị tại Trung tâm tài nguyên)</option>
          </select>
        </label>
        <Unit />
      </div>
      {queue.length > 0 && <button className="ml-blue" disabled={busy}><Upload />{busy ? "Đang tải…" : `Tải lên ${queue.length} tệp`}</button>}
    </form>}

    <section className="ml-panel ml-filters" aria-label="Bộ lọc tệp">
      <label><Filter />Định dạng:
        <select aria-label="Định dạng" value={format} onChange={e => {setFormat(e.target.value); reset();}}>
          <option value="">Tất cả định dạng</option>{formats.map(f => <option key={f}>{f}</option>)}
        </select>
      </label>
      <label><Building2 />Đơn vị: <select aria-label="Đơn vị"><option>Tất cả (TechFest)</option></select></label>
      <label><Calendar />Ngày upload:
        <select aria-label="Ngày upload" value={mode} onChange={e => {setMode(e.target.value); setFrom(""); setTo(""); reset();}}>
          <option value="">Tất cả ngày</option><option value="day">Theo ngày cụ thể</option><option value="range">Trong khoảng ngày</option>
        </select>
      </label>
      {mode && <input aria-label={mode === "day" ? "Ngày cụ thể" : "Từ ngày"} type="date" value={from} max={to || undefined}
        onChange={e => {setFrom(e.target.value); reset();}} />}
      {mode === "range" && <input type="date" aria-label="Đến ngày" value={to} min={from || undefined} onChange={e => {setTo(e.target.value); reset();}} />}
      <p>Hiển thị trang {current} (Tối đa 24 tệp/trang)</p>
    </section>
    {!detail && !deleting.length && message}
    <section className="ml-panel" aria-label="Danh sách tệp">
      {manager && <div className="ml-row ml-actions">
        <button disabled={!visible.length} aria-pressed={all} onClick={() => setSelected(all ? selected.filter(id => !visible.some(file => file.id === id))
          : [...new Set([...selected, ...visible.map(item => item.id)])])}>
          {all ? <Check /> : <Square />} {all ? "Bỏ chọn trang này" : "Chọn tất cả trang này"} ({visible.length})
        </button>
        {selected.length > 0 && <><b>Đã chọn {selected.length} tệp</b>
          <button className="ml-clear" onClick={() => setSelected([])}>Bỏ chọn</button>
          <button className="ml-danger" onClick={() => ask(selected)}><Trash2 />Xoá đã chọn ({selected.length})</button></>}
      </div>}
      <div className="library-grid">{visible.map(item => {
        const checked = selected.includes(item.id);
        return <article key={item.id} data-checked={checked}>
          <button className="ml-card" disabled={!ready} title={item.name} onClick={() => { setDetail(item); setNotice(""); }}>
            <span className="ml-thumb"><Preview item={item} /><small>{item.format}</small>{item.resource && <em>Tài nguyên</em>}</span>
            <span className="ml-info"><strong>{item.name}</strong><span>{size(item.size)}<span>techfest</span></span>
              <span><Calendar />{day(item.createdAt).split("-").reverse().join("/")}</span></span>
          </button>
          {manager && <button className="ml-check" disabled={!ready} aria-label={`Chọn tệp này: ${item.name}`} aria-pressed={checked}
            onClick={() => setSelected(checked ? selected.filter(id => id !== item.id) : [...selected, item.id])}>{checked ? <Check /> : <Square />}</button>}
        </article>;
      })}</div>
      {!visible.length && <p className="ml-empty">{files.length ? "Không tìm thấy tệp phù hợp." : "Chưa có tệp trong thư viện."}</p>}
      <nav className="ml-row" aria-label="Phân trang tệp">
        <button disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Trang trước">«</button>
        {Array.from({ length: pages }, (_, i) => i + 1).filter(n => Math.abs(n - current) <= 2).map(n =>
          <button key={n} aria-current={current === n ? "page" : undefined} disabled={current === n} onClick={() => setPage(n)}>{n}</button>)}
        <button disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Trang sau">»</button>
      </nav>
    </section>

    {detail && <Modal title={<><small>{detail.format}</small><strong>{detail.name}</strong></>} close={close}>
      <form onSubmit={event => { event.preventDefault(); if (editable) submit("media-edit", new FormData(event.currentTarget)); }}>
        <input type="hidden" name="id" value={detail.id} />
        <div className="ml-detail">
          <div className="ml-preview"><Preview item={detail} large /></div>
          <div className="ml-meta">
            <label><span>Tên tệp tin (tiêu đề):</span><input name="name" required maxLength={160} defaultValue={detail.name} readOnly={!editable} /></label>
            <Unit />
            <div className="ml-stats"><div><span>Dung lượng:</span>{size(detail.size)}</div><div><span>Định dạng:</span>{detail.format}</div></div>
            <div><span>Đường dẫn tệp tin:</span><div className="ml-row">
              <input aria-label="Đường dẫn tệp tin" readOnly ref={address} value={location.origin + url(detail)} onFocus={e => e.target.select()} />
              <button type="button" title="Sao chép đường dẫn" aria-label="Sao chép đường dẫn" onClick={copy}><Copy /></button>
            </div></div>
            <label><input type="checkbox" name="resource" defaultChecked={detail.resource} disabled={!editable} />Hiển thị ở Trung tâm tài nguyên</label>
            {detail.resource && <a href="/trung-tam-tai-nguyen" target="_blank" rel="noopener">Xem Trung tâm tài nguyên</a>}
          </div>
        </div>
        {!deleting.length && message}
        <footer className="ml-row">
          <a href={url(detail)} target="_blank" rel="noopener noreferrer"><ExternalLink />Mở tệp</a>
          <a href={url(detail) + "?download=1"} download><Download />Tải xuống</a>
          {manager && <button type="button" className="ml-red" disabled={busy} onClick={() => ask([detail.id])}><Trash2 />Xoá tệp</button>}
          <button className="ml-clear" type="button" onClick={close}>Đóng</button>
          {editable && <button className="ml-save" disabled={busy}><Save />Lưu Thay Đổi</button>}
        </footer>
      </form>
    </Modal>}
    {deleting.length > 0 && <Modal title="Xác nhận xoá tệp" close={() => { if (!busy) ask([]); }}>
      <div className="ml-warning">Xoá vĩnh viễn {deleting.length === 1 ? "“" + files.find(f => f.id === deleting[0])?.name + "”" : deleting.length + " tệp đã chọn"}?
        Các liên kết đến tệp trong bài viết sẽ ngừng hoạt động.{message}</div>
      <footer className="ml-row"><button className="ml-clear" disabled={busy} onClick={() => ask([])}>Huỷ</button>
        <button className="ml-danger" disabled={busy} onClick={() => {
          const data = new FormData();
          deleting.forEach(id => data.append("selectedId", id));
          submit("media-delete-many", data);
        }}>Xác nhận xoá</button></footer>
    </Modal>}
  </div>;
}

"use client";

import DeleteDialog from "./delete-dialog";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { ArrowLeft, Calendar, Copy, Download, ExternalLink, FileText, Filter, ImagePlus, Inbox, Plus, RefreshCw, Save, Search, Trash2, Upload, Video, X } from "lucide-react";
import { articleLibraryImagePath } from "@/lib/article-document";
import type { libraryFiles } from "@/lib/admin-operations";
import { operate } from "./operations-actions";
import { PaginationControls } from "./paginated-list";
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

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <dialog className="admin-staff-dialog admin-details-dialog ml-modal" ref={node => { if (node && !node.open) node.showModal(); }}
    aria-label={title} onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    }}>
    <div className="admin-dialog-heading">
      <h2>{title}</h2>
      <button className="admin-icon-button" aria-label="Đóng cửa sổ" onClick={close}><X size={20} /></button>
    </div>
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
  const [search, setSearch] = useState("");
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
  const query = search.trim().toLocaleLowerCase("vi");
  const matches = files.filter(item => {
    const date = day(item.createdAt);
    return item.name.toLocaleLowerCase("vi").includes(query) && (!format || format === item.format) && (!mode || ((!from || (mode === "day" ? date === from : date >= from)) &&
      (mode !== "range" || !to || date <= to)));
  });
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const current = Math.min(pages, page);
  const visible = matches.slice((current - 1) * pageSize, current * pageSize);
  const selectable = visible.filter(file=>manager && (!editor || file.author===editor));
  const all = selectable.length > 0 && selectable.every(item => selected.includes(item.id));
  const editable = (manager && !editor) || (!!editor && editor === detail?.author);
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
            setUpload(false); setQueue([]); setSearch(""); setFormat(""); setMode(""); setFrom(""); setTo(""); setPage(1);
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

  const cancelUpload = () => {
    if (!busy) { setUpload(false); setQueue([]); setNotice(""); }
  };
  return <div className="ml" aria-busy={busy}>
    <header className="admin-page-intro ops-module-intro">
      <div className="admin-intro-copy">
        <span className="admin-intro-icon"><ImagePlus size={22} aria-hidden /></span>
        <div><h1>Medias</h1></div>
      </div>
      {(manager || editor) && <button className="admin-primary ops-create-link" disabled={!ready || busy} aria-haspopup="dialog"
        onClick={() => { setUpload(true); setNotice(""); }}>
        <Plus size={16} aria-hidden />Tải tệp lên
      </button>}
    </header>

    {upload && <Modal title="Tải tệp lên" close={cancelUpload}>
      <form className="ml-upload" onSubmit={event => {
        event.preventDefault();
        if (queue.length > 24 || queue.reduce((sum, file) => sum + file.size, 0) > 24000000) {
          setNotice("Mỗi lần tải tối đa 24 tệp, tổng dung lượng tối đa 24 MB."); return;
        }
        submit("media-upload", new FormData(event.currentTarget));
      }}>
        <label className="ops-field">Chọn tệp
          <input type="file" aria-label="Chọn tệp" multiple required name="mediaFile" disabled={busy}
            accept={formats.map(x => "." + x.toLowerCase()).join(",")} onChange={event => {setQueue(Array.from(event.target.files ?? [])); setNotice("");}} />
        </label>
        <p className="supporting">Ảnh, tài liệu ≤ 8 MB. Video ≤ 20 MB. Tối đa 24 tệp và 24 MB mỗi lần.</p>
        {queue.length > 0 && <ul className="ml-queue">{queue.map((file, index) =>
          <li key={index}><span>{file.name}</span><span>{size(file.size)}</span></li>)}</ul>}
        <label className="ml-option"><input type="checkbox" name="resource" disabled={busy} />Hiển thị ở Trung tâm tài nguyên</label>
        <p className="supporting">Bất kỳ ai có đường dẫn đều có thể xem tệp đã tải lên.</p>
        {message}
        <footer>
          <button type="button" className="festival-button outlined ops-back-action" onClick={cancelUpload}><ArrowLeft size={16}/>Hủy</button>
          <button className="festival-button filled" disabled={busy || !queue.length}><Upload size={16} />{busy ? "Đang tải…" : queue.length ? `Tải lên ${queue.length} tệp` : "Tải lên"}</button>
        </footer>
      </form>
    </Modal>}

    <section className="admin-directory-toolbar article-filter-toolbar ml-filters" aria-label="Bộ lọc tệp">
      <label className="admin-directory-input article-filter-field">
        <Search size={18} aria-hidden />
        <input type="search" placeholder="Tìm theo tên tệp" aria-label="Tìm theo tên tệp" value={search}
          onChange={e => {setSearch(e.target.value); reset();}} />
      </label>
      <label className="admin-directory-input admin-role-filter article-filter-field"><Filter size={17} aria-hidden />
        <select aria-label="Định dạng" value={format} onChange={e => {setFormat(e.target.value); reset();}}>
          <option value="">Tất cả định dạng</option>{formats.map(f => <option key={f}>{f}</option>)}
        </select>
      </label>
      <label className="admin-directory-input admin-role-filter article-filter-field"><Calendar size={17} aria-hidden />
        <select aria-label="Ngày tải lên" value={mode} onChange={e => {setMode(e.target.value); setFrom(""); setTo(""); reset();}}>
          <option value="">Tất cả ngày</option><option value="day">Theo ngày cụ thể</option><option value="range">Trong khoảng ngày</option>
        </select>
      </label>
      <div className="article-filter-actions">
        <button className="admin-icon-button" title="Làm mới danh sách tệp" aria-label="Làm mới danh sách tệp" disabled={busy}
          onClick={() => { reset(); setSearch(""); setFormat(""); setMode(""); setFrom(""); setTo(""); start(() => router.refresh()); }}><RefreshCw size={18} /></button>
      </div>
      {mode && <div className="ml-dates">
        <label className="ops-field">{mode === "day" ? "Ngày cụ thể" : "Từ ngày"}<input type="date" value={from} max={to || undefined}
          onChange={e => {setFrom(e.target.value); reset();}} /></label>
        {mode === "range" && <label className="ops-field">Đến ngày<input type="date" value={to} min={from || undefined} onChange={e => {setTo(e.target.value); reset();}} /></label>}
      </div>}
    </section>
    {!upload && !detail && !deleting.length && message}
    <section className="ops-block" aria-label="Danh sách tệp">
      <div className="ops-block-toolbar">
        <h2 className="ops-block-heading"><span><FileText size={19} aria-hidden /></span>Danh sách tệp ({matches.length})</h2>
        {manager && (selectable.length > 0 || selected.length > 0) && <div className="ml-actions">
          <label className="ml-option"><input type="checkbox" checked={all} onChange={() => setSelected(all ? selected.filter(id => !selectable.some(file => file.id === id))
            : [...new Set([...selected, ...selectable.map(item => item.id)])])} />Chọn tất cả trang này</label>
          {selected.length > 0 && <>
            <button className="festival-button outlined" onClick={() => setSelected([])}>Bỏ chọn</button>
            <button className="festival-button outlined ml-danger" onClick={() => ask(selected)}><Trash2 size={16} />Xóa đã chọn ({selected.length})</button>
          </>}
        </div>}
      </div>
      <div className="library-grid">{visible.map(item => {
        const checked = selected.includes(item.id);
        return <article key={item.id} data-checked={checked}>
          <button className="ml-card" disabled={!ready} title={item.name} onClick={() => { setDetail(item); setNotice(""); }}>
            <span className="ml-thumb"><Preview item={item} /></span>
            <span className="ml-info">
              <strong>{item.name}</strong>
              <span>{item.format} · {size(item.size)}</span>
              <span>{day(item.createdAt).split("-").reverse().join("/")}</span>
              {item.resource && <span className="ml-resource">Tài nguyên</span>}
            </span>
          </button>
          {selectable.includes(item) && <input type="checkbox" className="ml-check" disabled={!ready} aria-label={`Chọn tệp ${item.name}`} checked={checked}
            onChange={() => setSelected(checked ? selected.filter(id => id !== item.id) : [...selected, item.id])} />}
        </article>;
      })}</div>
      {!visible.length && <div className="ops-empty"><Inbox size={22} aria-hidden /><p>{files.length ? "Không tìm thấy tệp phù hợp." : "Chưa có tệp trong thư viện."}</p></div>}
      <PaginationControls page={current} pages={pages} total={matches.length} label="tệp" onPageChange={setPage} />
    </section>

    {detail && <Modal title="Chi tiết tệp" close={close}>
      <form data-confirm-save={editable ? "Lưu thay đổi" : undefined} onSubmit={event => { event.preventDefault(); if (editable) submit("media-edit", new FormData(event.currentTarget)); }}>
        <input type="hidden" name="id" value={detail.id} />
        <div className="ml-detail">
          <div className="ml-preview"><Preview item={detail} large /></div>
          <div className="ml-meta">
            <label className="ops-field">Tên tệp tin<input name="name" required maxLength={160} defaultValue={detail.name} readOnly={!editable} /></label>
            <p className="supporting">{detail.format} · {size(detail.size)} · {day(detail.createdAt).split("-").reverse().join("/")}</p>
            <div className="ops-field">Đường dẫn tệp tin<div className="ml-link">
              <input aria-label="Đường dẫn tệp tin" readOnly ref={address} value={location.origin + url(detail)} onFocus={e => e.target.select()} />
              <button className="admin-icon-button" type="button" title="Sao chép đường dẫn" aria-label="Sao chép đường dẫn" onClick={copy}><Copy size={18} /></button>
            </div></div>
            <label className="ml-option"><input type="checkbox" name="resource" defaultChecked={detail.resource} disabled={!editable} />Hiển thị ở Trung tâm tài nguyên</label>
            {detail.resource && <a href="/trung-tam-tai-nguyen" target="_blank" rel="noopener">Xem Trung tâm tài nguyên</a>}
          </div>
        </div>
        {!deleting.length && message}
        <footer>
          <a className="festival-button outlined" href={url(detail)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />Mở tệp</a>
          <a className="festival-button outlined" href={url(detail) + "?download=1"} download><Download size={16} />Tải xuống</a>
          {manager && editable && <button type="button" className="festival-button outlined ml-danger" disabled={busy} onClick={() => ask([detail.id])}><Trash2 size={16} />Xóa tệp</button>}
          <button className="festival-button outlined ml-clear ops-back-action" type="button" onClick={close}><ArrowLeft size={16}/>Trở lại</button>
          {editable && <button className="festival-button filled" disabled={busy}><Save size={16} />Lưu thay đổi</button>}
        </footer>
      </form>
    </Modal>}
    {deleting.length > 0 && <DeleteDialog title="Xác nhận xóa tệp" busy={busy} onCancel={() => ask([])}
      message={<>Xóa vĩnh viễn <strong>{deleting.length === 1 ? "“" + files.find(f => f.id === deleting[0])?.name + "”" : deleting.length + " tệp đã chọn"}</strong>?
        <div>Các liên kết đến tệp trong bài viết sẽ ngừng hoạt động.</div>{message}</>}
      onConfirm={() => {
        const data = new FormData();
        deleting.forEach(id => data.append("selectedId", id));
        submit("media-delete-many", data);
      }} />}
  </div>;
}

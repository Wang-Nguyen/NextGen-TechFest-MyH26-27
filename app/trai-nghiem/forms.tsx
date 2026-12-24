"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Camera, ImagePlus, Upload, ChevronUp, Eye } from "lucide-react";
import type { Task, Entry, Notice } from "@/lib/experience-model";
import { enroll, saveWork, sendPhoto } from "./actions";
import ConfirmAction from "./confirm-action";
import Gallery from "./gallery";

export function TaskPanel({
  href,
  id,
  title,
  status,
  canSubmit,
  children,
}: {
  href: string;
  id: string;
  title: string;
  status: string;
  canSubmit: boolean;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const Icon = expanded ? ChevronUp : Eye;
  const label = expanded ? "Thu gọn" : "Xem kết quả";
  return (
    <article className="profile-pass" id={id}>
      <header className="xp-work-heading">
        <div>
          <h4>{title}</h4>
          <small className="xp-status">{status}</small>
        </div>
        <Link href={href} className={canSubmit ? "xp-open xp-main" : "xp-open"} aria-label={(canSubmit ? "Nộp bài" : "Xem bài") + " · " + title}>
          {canSubmit ? <><Upload size={17} aria-hidden /> Nộp bài</> : "Xem bài"}
        </Link>
        {children && <button
          type="button"
          title={label}
          className="xp-view"
          aria-controls={id + "-body"}
          aria-expanded={expanded}
          aria-label={label + " · " + title}
          onClick={() => setExpanded((open) => !open)}
        >
          <Icon size={17} aria-hidden />
        </button>}
      </header>
      <div className="xp-work-body" id={id + "-body"} hidden={!expanded}>
        {children}
      </div>
    </article>
  );
}

export function Enroll({
  task,
  teams,
  participant,
}: {
  task: Task;
  teams: { ref: string; name: string; title: string }[];
  participant: string;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [notice, action, busy] = useActionState(enroll.bind(null, task.id, task.revision), {});
  return (
    <div>
      <button type="button" className="festival-button outlined" onClick={() => modal.current?.showModal()}>
        Đăng ký tham gia
      </button>
      <dialog ref={modal} className="xp-modal xp" aria-label={"Đăng ký " + task.title}>
        <form action={action} className="xp-stack">
          <h2>{task.title}</h2>
          <strong>{participant}</strong>
          <p>{task.config.instruction}</p>
          {task.config.mode !== "solo" && (
            <label>
              Đăng ký với
              <select name="team" required={task.config.mode === "team"}>
                {task.config.mode === "both" && <option value="">Cá nhân</option>}
                {teams.map((team) => (
                  <option key={team.ref} value={team.ref}>
                    {team.name} · {team.title}
                  </option>
                ))}
              </select>
              {!teams.length && <small>Chưa có đội do bạn làm đội trưởng trong Cuộc thi.</small>}
            </label>
          )}
          {notice.error && <p role="alert">{notice.error}</p>}
          <div className="xp-bar">
            <button type="button" onClick={() => modal.current?.close()}>
              Trở lại
            </button>
            <button className="xp-main" disabled={busy || (task.config.mode === "team" && !teams.length)}>
              {busy ? "Đang lưu…" : "Xác nhận đăng ký"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

type Photo = { key: string; image?: string; file?: File; error?: string };
const accepted = "image/jpeg,image/webp,image/png";
async function compress(file: File) {
  if (file.size < 1500000 || !window.createImageBitmap) return file;
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const magic =
    file.type === "image/jpeg"
      ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : file.type === "image/png"
        ? bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71
        : String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8)) === "WEBP";
  if (!magic) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  return blob && blob.size < file.size && blob.type === "image/webp"
    ? new File([blob], "photo.webp", { type: blob.type })
    : file;
}

export function Submission({
  work,
  revision,
  task,
  entry,
}: {
  work: string;
  revision: number;
  task: Task;
  entry?: Entry;
}) {
  const [photos, setPhotos] = useState<Photo[]>(() => entry?.photos.map((image) => ({ key: image, image })) ?? []);
  const [notice, setNotice] = useState<Notice>({});
  const [busy, transition] = useTransition();
  const [sending, setSending] = useState(false);
  const queue = useRef(Promise.resolve());
  const config = task.config;
  function enqueue(photo: Photo) {
    const update = (change: Partial<Photo>) =>
      setPhotos((list) => list.map((p) => (p.key === photo.key ? { ...p, ...change } : p)));
    update({ error: undefined });
    setSending(true);
    const next = queue.current.then(async () => {
      const file = photo.file!;
      if (!accepted.split(",").includes(file.type) || file.size > config.mb * 1048576 || !file.size) {
        update({ error: "Chọn JPG, PNG hoặc WEBP tối đa " + config.mb + " MB." });
        return;
      }
      try {
        const data = new FormData();
        data.set("file", await compress(file).catch(() => file));
        const result = await sendPhoto(work, data);
        if (result.image) update({ image: result.image, file: undefined });
        else update({ error: result.error });
      } catch {
        update({ error: "Mất kết nối. Vui lòng thử lại." });
      }
    });
    queue.current = next;
    void next.then(() => {
      if (queue.current === next) setSending(false);
    });
  }
  function add(input: HTMLInputElement, index?: number) {
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    input.value = "";
    if (index === undefined && files.length + photos.length > config.count) {
      setNotice({ error: "Tối đa " + config.count + " ảnh." });
      return;
    }
    setNotice({});
    const additions = files.map((file) => ({ key: crypto.randomUUID(), file }));
    setPhotos((list) =>
      index === undefined ? [...list, ...additions] : list.map((p, i) => (i === index ? additions[0] : p)),
    );
    additions.forEach(enqueue);
  }
  const uploaded = photos.flatMap((p) => (p.image ? [p.image] : []));
  return (
    <form
      className="xp-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const final = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "submit";
        if (final && !uploaded.length) {
          setNotice({ error: "Chọn ít nhất một ảnh minh chứng trước khi nộp." });
          return;
        }
        data.set("intent", final ? "submit" : "draft");
        data.set("revision", String(revision));
        uploaded.forEach((id) => data.append("image", id));
        transition(async () => {
          try {
            setNotice(await saveWork(work, data));
          } catch {
            setNotice({ error: "Chưa thể kết nối. Hãy thử lưu lại." });
          }
        });
      }}
    >
      <small>
        JPG, PNG, WEBP · Tối đa {config.count} ảnh, {config.mb} MB mỗi ảnh. Tránh để lộ thông tin cá nhân.
      </small>
      <div className="xp-bar">
        <label className="xp-picker">
          <Camera size={18} />
          Chụp ảnh
          <input type="file" accept={accepted} capture="environment" disabled={busy} onChange={(e) => add(e.target)} />
        </label>
        <label className="xp-picker">
          <ImagePlus size={18} />
          Chọn ảnh
          <input type="file" accept={accepted} multiple disabled={busy} onChange={(e) => add(e.target)} />
        </label>
      </div>
      {sending && (
        <label>
          Đang tải {uploaded.length}/{photos.length}
          <progress value={uploaded.length} max={photos.length || 1} />
        </label>
      )}
      <Gallery photos={uploaded} />
      {photos.map((p, i) => (
        <div className="xp-bar" key={p.key}>
          <strong>Ảnh {i + 1}</strong>
          {p.error ? (
            <>
              <span role="alert">{p.error}</span>
              <button type="button" disabled={sending} onClick={() => enqueue(p)}>
                Thử lại
              </button>
            </>
          ) : p.image ? (
            "Đã tải"
          ) : (
            "Đang tải…"
          )}
          {i > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const list = [...photos];
                list.splice(i - 1, 0, ...list.splice(i, 1));
                setPhotos(list);
              }}
            >
              Lên
            </button>
          )}
          <label className="xp-picker">
            Thay ảnh
            <input type="file" disabled={busy || sending} accept={accepted} onChange={(e) => add(e.target, i)} />
          </label>
          <button type="button" disabled={busy} onClick={() => setPhotos((list) => list.filter((x) => x !== p))}>
            Xóa
          </button>
        </div>
      ))}
      <label>
        Ghi chú bài làm
        <textarea name="note" maxLength={3000} defaultValue={entry?.note} />
      </label>
      <div className="xp-bar">
        <button disabled={busy || sending || uploaded.length !== photos.length} value="draft">
          Lưu bản nháp
        </button>
        <ConfirmAction disabled={busy || sending || uploaded.length !== photos.length} intent="submit"
          onOpen={() => {
            if (uploaded.length) return true;
            setNotice({ error: "Chọn ít nhất một ảnh minh chứng trước khi nộp." });
            return false;
          }} />
      </div>
      {notice.error && <p role="alert">{notice.error}</p>}
      {notice.success && <p role="status">{notice.success}</p>}
    </form>
  );
}

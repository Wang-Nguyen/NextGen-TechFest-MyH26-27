import { articleFileBytes, articleFileInfo, type Viewer } from "./admin-operations";

function byteRange(value: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end) return { start, end };
}

export function articleFileResponse(request: Request, id: string, viewer?: Viewer) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return new Response(null, { status: 404 });
  const file = articleFileInfo(id, viewer);
  if (!file) return new Response(null, { status: 404 });
  return fileResponse(request, file, file.kind === "video", (start, length) => articleFileBytes(id, start, length, viewer));
}

export function fileResponse(request: Request, file: { size: number; name: string; mime: string }, inline: boolean,
  read: (start: number, length: number) => Uint8Array | undefined) {
  const rangeHeader = request.headers.get("range");
  const range = rangeHeader ? byteRange(rangeHeader, file.size) : undefined;
  const responseHeaders = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "Content-Type": file.mime,
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": (inline ? "inline" : "attachment") + "; filename*=UTF-8''" +
      encodeURIComponent(file.name.toWellFormed()).replace(/['()*]/g, c => "%" + c.charCodeAt(0).toString(16)),
  });
  if (rangeHeader && !range) {
    responseHeaders.set("Content-Range", "bytes */" + file.size);
    return new Response(null, { status: 416, headers: responseHeaders });
  }
  const length = range ? range.end - range.start + 1 : file.size;
  responseHeaders.set("Content-Length", String(length));
  if (range) responseHeaders.set("Content-Range", `bytes ${range.start}-${range.end}/${file.size}`);
  const status = range ? 206 : 200;
  if (request.method === "HEAD") return new Response(null, { status, headers: responseHeaders });
  const bytes = read(range?.start ?? 0, length);
  return bytes ? new Response(new Uint8Array(bytes), { status, headers: responseHeaders }) : new Response(null, { status: 404 });
}

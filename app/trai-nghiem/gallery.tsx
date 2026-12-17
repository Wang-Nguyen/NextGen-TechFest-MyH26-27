"use client";
import { adminPath } from "@/lib/admin-path";
import Image from "next/image";
import { useRef, useState } from "react";

export default function Gallery({
  photos,
  staff = false,
  download = false,
}: {
  photos: string[];
  staff?: boolean;
  download?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0),
    [zoom, setZoom] = useState(1),
    [angle, setAngle] = useState(0);
  const url = (id: string) =>
    (staff ? adminPath : "") + "/trai-nghiem/anh/" + id + "?view=1" + (staff ? "&staff=1" : "");
  function show(n: number) {
    setVisible(true);
    setIndex((n + photos.length) % photos.length);
    setZoom(1);
    setAngle(0);
    dialog.current?.showModal();
  }
  if (!photos.length) return null;
  return (
    <div className="xp-gallery">
      {photos.map((id, i) => (
        <button key={id} type="button" onClick={() => show(i)}>
          <Image
            alt={"Xem ảnh " + (i + 1)}
            unoptimized
            loading="lazy"
            src={url(id) + "&thumb=1"}
            width={88}
            height={88}
          />
        </button>
      ))}
      <dialog ref={dialog} className="xp-modal xp-view" aria-label="Xem minh chứng" onClose={() => setVisible(false)}>
        <div className="xp-bar">
          <button type="button" onClick={() => show(index - 1)}>
            Trước
          </button>
          {index + 1}/{photos.length}
          <button type="button" onClick={() => show(index + 1)}>
            Sau
          </button>
          <button type="button" aria-label="Thu nhỏ" onClick={() => setZoom(Math.max(1, zoom - 0.5))}>
            −
          </button>
          <button type="button" aria-label="Phóng to" onClick={() => setZoom(Math.min(4, zoom + 0.5))}>
            +
          </button>
          <button type="button" onClick={() => setAngle(angle + 90)}>
            Xoay
          </button>
          {download && <a href={url(photos[index]) + "&download=1"}>Tải ảnh</a>}
          <button type="button" onClick={() => dialog.current?.close()}>
            Đóng ảnh
          </button>
        </div>
        {visible && photos[index] && (
          <div className="xp-canvas">
            <div style={{ width: zoom * 100 + "%", height: zoom * 100 + "%", position: "relative" }}>
              <Image
                alt="Ảnh bài làm"
                src={url(photos[index])}
                unoptimized
                fill
                style={{ objectFit: "contain", transform: "rotate(" + angle + "deg)" }}
              />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

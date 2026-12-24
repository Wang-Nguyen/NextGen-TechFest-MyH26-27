"use client";

import { Download, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { accessDestination } from "@/lib/access-context";
import RowDetailsDialog from "../row-details-dialog";

function Code({ id }: { id: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  const path = accessDestination({ destination: "nop-bai", site: id });
  useEffect(() => {
    const element = canvas.current!;
    QRCode.toCanvas(element, new URL(path, window.location.origin).href, {
      width: 1024, margin: 4, errorCorrectionLevel: "M",
    }).then(() => setImage(element.toDataURL())).catch(() => setFailed(true));
  }, [path]);
  return (
    <div className="xp-qr">
      {failed ? <p role="alert">Không thể tạo mã QR.</p> :
        <canvas ref={canvas} aria-label="Mã QR nộp bài" />}
      {image && <a className="festival-button filled" download={"nop-bai-" + id + ".png"} href={image}>
        <Download size={17} aria-hidden /> Tải mã QR
      </a>}
      <a href={path} target="_blank" rel="noreferrer">Mở liên kết nộp bài</a>
    </div>
  );
}

export default function ActivityQR({ id, title, group }: { id: string; title: string; group: string }) {
  return (
    <RowDetailsDialog title={`Cụm ${group} · ${title}`} label={"QR nộp bài · " + title}
      icon={<QrCode size={17} aria-hidden />}>
      <Code id={id} />
    </RowDetailsDialog>
  );
}

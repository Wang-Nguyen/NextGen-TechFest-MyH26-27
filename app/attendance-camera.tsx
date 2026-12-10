"use client";

import { useEffect, useRef, useState } from "react";

export default function AttendanceCamera({ onRead, className, unavailableMessage }: {
  onRead: (payload: string) => string | void | Promise<string | void>;
  className: string;
  unavailableMessage: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let closed = false;
    let reading = false;
    let lastPayload: string | undefined;
    const player = video.current!;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia || !context) {
        setMessage(unavailableMessage);
        return;
      }
      try {
        const { default: decodeQr } = await import("jsqr");
        if (closed) return;
        const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (closed) {
          opened.getTracks().forEach(track => track.stop());
          return;
        }
        stream = opened;
        player.srcObject = stream;
        await player.play();
        if (closed) return;
        timer = window.setInterval(async () => {
          if (reading || player.readyState < 2 || !player.videoWidth) return;
          const scale = Math.min(1, 640 / Math.max(player.videoWidth, player.videoHeight));
          const width = Math.round(player.videoWidth * scale);
          const height = Math.round(player.videoHeight * scale);
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          context!.drawImage(player, 0, 0, width, height);
          const frame = context!.getImageData(0, 0, width, height);
          const qr = decodeQr(frame.data, width, height, { inversionAttempts: "dontInvert" });
          if (!qr) {
            lastPayload = undefined;
            return;
          }
          if (qr.data === lastPayload) return;
          lastPayload = qr.data;
          reading = true;
          try {
            const error = await onRead(qr.data);
            if (closed) return;
            if (error) setMessage(error);
            else window.clearInterval(timer);
          } catch {
            if (!closed) setMessage("Chưa xử lý được mã QR. Vui lòng thử lại.");
          } finally {
            reading = false;
          }
        }, 150);
      } catch {
        stream?.getTracks().forEach(track => track.stop());
        if (!closed) setMessage("Không mở được camera. Hãy kiểm tra quyền truy cập camera.");
      }
    }

    void start();
    return () => {
      closed = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach(track => track.stop());
      player.srcObject = null;
    };
  }, [onRead, unavailableMessage]);

  return <div className={className}>
    <video ref={video} muted playsInline aria-label="Khung quét mã QR" />
    {message && <p className="supporting" role="status">{message}</p>}
  </div>;
}

"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

export default function HomeBanner({ custom }: { custom?: { src: string; alt: string } }) {
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = player.current;
    if (!video) return;
    // Native autoplay can start before React attaches the playing handler.
    const resume = () => {
      if (document.hidden) return;
      void video.play().then(() => {
        video.dataset.ready = "true";
      }).catch(() => {
        // Keep the poster when the browser blocks playback.
        delete video.dataset.ready;
      });
    };
    resume();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [custom]);

  return <div className="home-stage-art">
    <div className="home-stage-photos">
      <Image unoptimized fill preload sizes="100vw" src={custom?.src || "/techfest/home/sky.webp"}
        alt={custom?.alt ?? "Robot và máy bay không người lái tại ngày hội công nghệ"} />
      {!custom && <video ref={player} src="/techfest/home/hero.mp4" autoPlay muted playsInline loop
        aria-hidden="true" onPlaying={event => { event.currentTarget.dataset.ready = "true"; }}
        onError={event => { delete event.currentTarget.dataset.ready; }} />}
    </div>
  </div>;
}

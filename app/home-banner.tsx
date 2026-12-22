"use client";

import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function HomeBanner({ custom }: { custom?: { src: string; alt: string } }) {
  const player = useRef<HTMLVideoElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      setEnabled(!custom && !preference.matches);
      setReady(false);
    }
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, [custom]);

  useEffect(() => {
    const video = player.current;
    if (!enabled || !video || paused) {
      video?.pause();
      return;
    }
    let current = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause();
      else video.play().catch(error => {
        if (current && error.name !== "AbortError") setEnabled(false);
      });
    });
    observer.observe(video);
    return () => {
      current = false;
      observer.disconnect();
      video.pause();
    };
  }, [enabled, paused]);

  return <div className="home-stage-art">
    <div className="home-stage-photos">
      <Image unoptimized fill preload sizes="100vw" src={custom?.src || "/techfest/home/sky.webp"}
        alt={custom?.alt ?? "Robot và máy bay không người lái tại ngày hội công nghệ"} />
      {enabled && <video ref={player} src="/techfest/home/hero.mp4" muted playsInline loop
        aria-hidden="true" data-ready={ready} onPlaying={() => setReady(true)}
        onError={() => setEnabled(false)} />}
    </div>
    {enabled && ready && <button className="banner-playback" type="button"
      aria-label={paused ? "Phát tiếp video nền" : "Tạm dừng video nền"}
      onClick={() => setPaused(value => !value)}>
      {paused ? <Play size={18}/> : <Pause size={18}/>}
    </button>}
  </div>;
}

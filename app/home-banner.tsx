"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";

const standardPhotos = [
  { src: "/techfest/home/sky.webp", alt: "Robot và máy bay không người lái mô phỏng tại ngày hội công nghệ" },
  { src: "/techfest/techfest-stage.webp", alt: "Học sinh cùng lắp ráp robot tại khu trải nghiệm công nghệ" },
  { src: "/techfest/techfest-stage-workshop.webp", alt: "Nhóm học sinh dùng máy tính để phát triển sản phẩm công nghệ" },
] as const;

const rotationDelay = 10_000;
const motionPreference = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(update: () => void) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener("change", update);
  return () => preference.removeEventListener("change", update);
}

const prefersLessMotion = () => window.matchMedia(motionPreference).matches;
const initialMotionPreference = () => false;

export default function HomeBanner({custom}:{custom?:{src:string;alt:string}}) {
  const photos=custom?[custom]:standardPhotos;
  const [slide, setSlide] = useState<{ active: number; previous: number | null }>({ active: 0, previous: null });
  const { active, previous } = slide;
  const reduceMotion = useSyncExternalStore(subscribeToMotionPreference, prefersLessMotion, initialMotionPreference);

  useEffect(() => {
    if (reduceMotion || photos.length<2) return;
    let timer: number | undefined;

    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden) {
        timer = window.setTimeout(() => {
          setSlide(({ active }) => ({ active: (active + 1) % photos.length, previous: active }));
        }, rotationDelay);
      }
    }

    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [active, reduceMotion, photos.length]);

  return <div className="home-stage-art" role="group" aria-label="Ảnh banner TechFest">
    <div className="home-stage-photos">
      {photos.map(({ src, alt }, index) => <div className="home-stage-slide" key={src}
        data-active={index === active} data-previous={index === previous}
        data-reveal={index === active && previous !== null} aria-hidden={index !== active}>
        <Image unoptimized={!!custom} src={src} alt={alt} fill preload={index === 0}
          sizes="(max-width: 820px) 100vw, (max-width: 1248px) 65vw, calc(50vw + 156px)" />
      </div>)}
    </div>
    {photos.length>1 && <div className="home-stage-controls">
      {photos.map(({ src }, index) => <button key={src} type="button" className="home-stage-dot"
        aria-label={`Xem ảnh banner ${index + 1}`} aria-pressed={index === active}
        onClick={() => setSlide(current => index === current.active ? current : { active: index, previous: current.active })} />)}
    </div>}
  </div>;
}

import Image from "next/image";
import type { PrototypeImageName } from "@/lib/festival";

export default function SectionArtwork({ image = "event", fullWidth = false }: { image?: PrototypeImageName | "mentor"; fullWidth?: boolean }) {
  const src = image === "mentor" ? "/techfest/techfest-stage-showcase.webp" : `/techfest/prototype/${image}.webp`;
  return <div className={fullWidth ? "banner-backdrop" : "section-artwork"} aria-hidden="true">
    <Image src={src} alt="" fill preload sizes={fullWidth ? "100vw" : "(max-width: 820px) 89vw, (max-width: 1600px) 43vw, 680px"} />
  </div>;
}

import Image from "next/image";
import logo from "@/assets/images/nextgen-techfest-logo.png";
import logoOnDark from "@/assets/images/logo-nextgen-techfest-br-black.png";

export default function SiteLogo({ onDark = false }: { onDark?: boolean }) {
  return <span className={onDark ? "festival-logo festival-logo-on-dark" : "festival-logo"}>
    <Image src={onDark ? logoOnDark : logo} alt="" sizes={onDark ? "256px" : undefined} unoptimized={!onDark} />
  </span>;
}

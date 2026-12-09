import type { Metadata } from "next";
import type { ReactNode } from "react";
import { currentParticipant } from "@/lib/participant-access";
import { articleCategories } from "@/lib/admin-operations";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "./styles.css";
import "./festival.css";
import "./festival-identity.css";
import "./festival-pages.css";
import "./page-arrival.css";
import SiteHeader from "./site-header";
import SiteFooter from "./site-footer";
import ScrollEffects from "./scroll-effects";
import ProgramUpdates from "./program-updates";

export const metadata: Metadata = {
  title: { default: "NEXTGEN TECHFEST 2027", template: "%s | NEXTGEN TECHFEST 2027" },
  description: "Ngày hội công nghệ số dành cho học sinh THPT. Khám phá AI, Robotics, Drone mô phỏng, Game và sáng tạo số.",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const signedIn = Boolean(await currentParticipant());
  const categories = articleCategories();
  return (
    <html lang="vi">
      <body>
        <a className="skip-link" href="#noi-dung">Đến nội dung chính</a>
        <SiteHeader key={signedIn ? "participant" : "guest"} signedIn={signedIn} categories={categories} />
        <div id="noi-dung" className="site-content" tabIndex={-1}>{children}</div>
        <SiteFooter />
        <ScrollEffects />
        <ProgramUpdates />
      </body>
    </html>
  );
}

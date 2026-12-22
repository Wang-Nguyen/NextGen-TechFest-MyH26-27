import type { Metadata } from "next";
import type { ReactNode } from "react";
import { currentParticipant } from "@/lib/participant-access";
import SiteNews from "./site-news";
import { articleExcerpt } from "@/lib/article-document";
import { articlePublicPath } from "@/lib/article-editorial";
import { categoryPage } from "@/lib/page-categories";
import { siteSettings, articleCategories, articleCategoryIds, sitewideNews } from "@/lib/admin-operations";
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
import "./public-banner.css";
import "./techfest-ui.css";
import "./site-footer.css";
import SiteHeader from "./site-header";
import SiteFooter from "./site-footer";
import ScrollEffects from "./scroll-effects";
import DateInputPolicy from "./date-input-policy";
import ProgramUpdates from "./program-updates";

// Site settings use the private PostgreSQL network, available only at runtime.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "NEXTGEN TECHFEST 2027", template: "%s | NEXTGEN TECHFEST 2027" },
  description: "Ngày hội công nghệ số dành cho học sinh THPT. Khám phá AI, Robotics, Drone mô phỏng, Game và sáng tạo số.",
  referrer: "same-origin",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const {options}=siteSettings();
  const signedIn = Boolean(await currentParticipant());
  const allCategories = articleCategories();
  const categories = allCategories.filter(category => !categoryPage(category.name));
  const news = sitewideNews();
  const links = articleCategoryIds(news.map(item => String(item.id)));
  const pages = new Map(allCategories.map(category => [category.id, categoryPage(category.name)]));
  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#noi-dung">Đến nội dung chính</a>
        <SiteHeader labels={options.labels} key={signedIn ? "participant" : "guest"} signedIn={signedIn} categories={categories} />
        <div id="noi-dung" className="site-content" tabIndex={-1}>{children}</div>
        <SiteNews categories={categories} items={news.map(item => ({
          pages: (links.get(String(item.id)) ?? []).flatMap(id => pages.get(id) ?? []),
          href: articlePublicPath(item.id, item.slug), title: String(item.title), category: String(item.category ?? ""),
          description: String(item.excerpt || articleExcerpt(String(item.body), 170)),
          featured: Boolean(Number(item.featured)), date: new Date(Number(item.published_at)).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
        }))} />
        <SiteFooter contact={options.contact}/>
        <ScrollEffects />
        <ProgramUpdates />
        <DateInputPolicy />
      </body>
    </html>
  );
}

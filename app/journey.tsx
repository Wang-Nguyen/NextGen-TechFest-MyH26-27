import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { FaqList } from "./festival-ui";
import "./journey.css";

export function JourneyHeader({label,title,description,calendar=false,children}:{
  label:string; title:string; description:string; calendar?:boolean; children:ReactNode;
}) {
  return <header className="journey-header container">
    <nav className="breadcrumb" aria-label="Đường dẫn trang">
      <Link href="/">Trang chủ</Link><ChevronRight size={14} aria-hidden /><span aria-current="page">{label}</span>
    </nav>
    {calendar && <Image className="journey-calendar" src="/techfest/journey/calendar.webp" width={490} height={286} alt="" priority unoptimized />}
    <h1>{title}</h1>
    <p>{description}</p>
    <div className="action-row">{children}</div>
  </header>;
}

export function JourneyFaq() {
  return <section id="faq" className="journey-faq">
    <div className="container">
      <h2>Câu hỏi thường gặp</h2>
      <FaqList firstOpen />
    </div>
  </section>;
}

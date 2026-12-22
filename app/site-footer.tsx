"use client";
import { usePathname } from "next/navigation";
import PublicAnalytics from "./public-analytics";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { schoolSection } from "@/lib/festival";
import { adminPath } from "@/lib/admin-path";

export default function SiteFooter({contact}:{contact:string}) {
  const path = usePathname();
  if (path.startsWith(adminPath)) return null;
  return <footer className="frame-footer">
    <div className="frame-links">
      <div><Link href="/" aria-label="NextGen TechFest 2027" className="frame-logo"/>
        <p>Ngày hội trải nghiệm công nghệ dành cho học sinh THPT.</p>
        <a href={contact?"mailto:"+contact:"/huong-dan"}>Liên hệ ban tổ chức</a>
      </div>
      <nav><h2>Khám phá</h2><Link href="/gioi-thieu">Giới thiệu</Link><Link href="/ngay-hoi#lich">Lịch và địa điểm</Link><Link href="/#trai-nghiem">Ba cụm trải nghiệm</Link><Link href="/dang-nhap">Đăng nhập</Link><Link href="/tin-tuc">Tin tức và media</Link></nav>
      <nav><h2>Tham gia</h2><Link href="/dang-ky-ngay-hoi">Đăng ký ngày hội</Link><Link href="/cuoc-thi">Các cuộc thi</Link><Link href="/danh-gia">Đánh giá năng lực</Link><Link href="/dang-ky-du-thi">Đăng ký dự thi</Link><Link href="/tai-khoan">Hồ sơ dự thi</Link></nav>
      <nav><h2>Hỗ trợ</h2><Link href="/huong-dan">Hướng dẫn tham gia</Link><Link href={schoolSection.href}>{schoolSection.label}</Link><Link href="/huong-dan">Dành cho phụ huynh</Link><Link href="/#hoi-dap">Câu hỏi thường gặp</Link></nav>
      <a href={path === "/" ? "#home-top" : "#noi-dung"} aria-label="Lên đầu trang"><ArrowUp/></a>
    </div>
    <div className="frame-policy"><span>© 2027 NextGen TechFest</span><Link href="/chinh-sach-bao-mat">Quyền riêng tư</Link><Link href="/dieu-khoan-va-dieu-kien">Điều khoản sử dụng</Link></div>
    <PublicAnalytics/>
  </footer>;
}

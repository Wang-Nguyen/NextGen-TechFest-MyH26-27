"use client";
import { usePathname } from "next/navigation";
import PublicAnalytics from "./public-analytics";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { schoolSection } from "@/lib/festival";
import SiteLogo from "./site-logo";

export default function SiteFooter({contact}:{contact:string}) {
  if(usePathname()==="/") return <footer className="frame-footer">
    <div className="frame-links">
      <div><Link href="/" aria-label="NextGen TechFest 2027" className="frame-logo"/>
        <p>Ngày hội trải nghiệm công nghệ dành cho học sinh THPT.</p>
        <a href={contact?"mailto:"+contact:"/huong-dan"}>Liên hệ ban tổ chức</a>
      </div>
      <nav><h2>Khám phá</h2><Link href="/gioi-thieu">Giới thiệu</Link><Link href="/ngay-hoi#lich">Lịch và địa điểm</Link><a href="#trai-nghiem">Ba cụm trải nghiệm</a><Link href="/tin-tuc">Tin tức và media</Link></nav>
      <nav><h2>Tham gia</h2><Link href="/dang-ky-ngay-hoi">Đăng ký ngày hội</Link><Link href="/cuoc-thi">Các cuộc thi</Link><Link href="/danh-gia">Đánh giá năng lực</Link><Link href="/tai-khoan">Hồ sơ dự thi</Link></nav>
      <nav><h2>Hỗ trợ</h2><Link href="/huong-dan">Hướng dẫn tham gia</Link><Link href="/cong-truong">Cổng trường</Link><Link href="/huong-dan">Dành cho phụ huynh</Link><a href="#hoi-dap">Câu hỏi thường gặp</a></nav>
      <a href="#home-top" aria-label="Lên đầu trang"><ArrowUp/></a>
    </div>
    <div className="frame-policy"><span>© 2027 NextGen TechFest</span><Link href="/chinh-sach-bao-mat">Quyền riêng tư</Link><Link href="/dieu-khoan-va-dieu-kien">Điều khoản sử dụng</Link></div>
    <PublicAnalytics/>
  </footer>;
  return <footer className="festival-footer">
    <div className="container footer-grid">
      <a className="footer-back-to-top" href="#dau-trang" aria-label="Lên đầu trang"><ArrowUp size={20} aria-hidden="true" /></a>
      <div className="footer-brand"><Link className="festival-brand" href="/" aria-label="NEXTGEN TECHFEST 2027, trang chủ"><SiteLogo onDark /></Link><p>Ngày hội công nghệ số và khám phá năng lực dành cho học sinh THPT.</p></div>
      <nav aria-label="Chương trình TechFest"><h2>Chương trình</h2><Link href="/gioi-thieu">Giới thiệu</Link><Link href="/ngay-hoi">Ngày hội</Link><Link href="/cuoc-thi">Cuộc thi</Link><Link href="/danh-gia">Đánh giá năng lực</Link></nav>
      <nav aria-label="Hỗ trợ tham gia"><h2>Hỗ trợ</h2>{contact && <a href={"mailto:"+contact}>{contact}</a>}<Link href="/huong-dan">Hướng dẫn tham gia</Link><Link href="/tin-tuc">Tin tức và tài liệu</Link><Link href={schoolSection.href}>{schoolSection.label}</Link><Link href="/tai-khoan">Hồ sơ cá nhân</Link></nav>
      <nav aria-label="Tham gia TechFest"><h2>Tham gia</h2><Link href="/dang-nhap">Đăng nhập</Link><Link href="/ngay-hoi#lich">Xem lịch ngày hội</Link><Link href="/dang-ky-du-thi">Đăng ký dự thi</Link></nav>
    </div>
    <div className="container"><PublicAnalytics/></div>
    <div className="container footer-bottom"><span>© 2027 NEXTGEN TECHFEST</span><nav className="footer-policy-links" aria-label="Chính sách và điều khoản">
      <Link href="/chinh-sach-bao-mat">Chính sách bảo mật</Link>
      <Link href="/dieu-khoan-va-dieu-kien">Điều khoản và điều kiện</Link>
    </nav></div>
  </footer>;
}

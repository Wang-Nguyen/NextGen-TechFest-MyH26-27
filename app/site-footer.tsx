import PublicAnalytics from "./public-analytics";
import Link from "next/link";
import { schoolSection } from "@/lib/festival";
import SiteLogo from "./site-logo";

export default function SiteFooter({contact}:{contact:string}) {
  return <footer className="festival-footer">
    <div className="container footer-grid">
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

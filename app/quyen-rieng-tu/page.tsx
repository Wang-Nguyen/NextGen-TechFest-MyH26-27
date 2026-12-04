import { ChevronRight, ClipboardCheck, FileText, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import "./privacy.css";

export const metadata = {
  title: "Quyền riêng tư",
  description: "Tìm hiểu TechFest lưu thông tin nào khi bạn đăng ký, dùng thông tin đó để làm gì và ai được phép xem.",
};

const topics = [
  {
    id: "tai-khoan",
    title: "Thông tin tài khoản",
    icon: UserRound,
    paragraphs: [
      "TechFest lưu họ tên, ngày sinh, số điện thoại, email và mã số học sinh (nếu bạn cung cấp) để xử lý và đối chiếu thông tin đăng ký.",
      "TechFest dùng địa chỉ email để gửi liên kết xác nhận tài khoản. Hệ thống lưu mật khẩu dưới dạng băm để kiểm tra khi bạn đăng nhập.",
    ],
  },
  {
    id: "bieu-mau",
    title: "Đăng ký ngày hội và cuộc thi",
    icon: FileText,
    paragraphs: [
      "Khi bạn gửi biểu mẫu đăng ký ngày hội hoặc cuộc thi, hệ thống lưu họ tên, email và các câu trả lời để Ban tổ chức xử lý đăng ký của bạn.",
    ],
  },
  {
    id: "dong-y",
    title: "Sự đồng ý của bạn",
    icon: ClipboardCheck,
    paragraphs: [
      "Khi bạn xác nhận email, hệ thống lưu phiên bản nội dung bạn đã đồng ý và thời điểm bạn đồng ý trên biểu mẫu.",
      "Việc sử dụng hình ảnh của bạn cần có sự đồng ý riêng.",
    ],
  },
  {
    id: "quyen-truy-cap",
    title: "Ai có thể xem thông tin?",
    icon: ShieldCheck,
    paragraphs: [
      "Người dùng trang quản trị phải đăng nhập và chỉ xem được dữ liệu trong phạm vi quyền được cấp.",
    ],
  },
];

export default function Privacy() {
  return <main className="festival-page privacy-page">
    <header className="interior-hero privacy-hero">
      <div className="container privacy-container privacy-hero-inner">
        <div>
          <nav className="breadcrumb" aria-label="Đường dẫn trang">
            <Link href="/">Trang chủ</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">Quyền riêng tư</span>
          </nav>
          <h1>Quyền riêng tư tại TechFest</h1>
          <p>{metadata.description}</p>
        </div>
        <div className="privacy-hero-icon" aria-hidden="true">
          <ShieldCheck strokeWidth={1.4} />
        </div>
      </div>
    </header>

    <div className="container privacy-container privacy-layout">
      <nav className="privacy-nav" aria-labelledby="privacy-nav-title">
        <h2 id="privacy-nav-title">Trên trang này</h2>
        <ul role="list">
          {topics.map(({ id, title }) => <li key={id}>
            <a href={`#${id}`}>{title}<ChevronRight size={15} aria-hidden="true" /></a>
          </li>)}
          <li><a href="#chinh-sach">Cập nhật chính sách<ChevronRight size={15} aria-hidden="true" /></a></li>
        </ul>
      </nav>

      <div className="privacy-topics">
        {topics.map(({ id, title, icon: Icon, paragraphs }) => <section
          key={id} id={id} className="tile privacy-topic" aria-labelledby={`${id}-title`} data-page-intro
        >
          <div className="privacy-topic-heading">
            <span className="icon-box"><Icon size={21} aria-hidden="true" /></span>
            <h2 id={`${id}-title`}>{title}</h2>
          </div>
          {paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>)}

        <section id="chinh-sach" className="privacy-note" aria-labelledby="privacy-policy-title" data-page-intro>
          <h2 id="privacy-policy-title">Cập nhật chính sách</h2>
          <p>Sau khi Ban tổ chức phê duyệt chính sách chính thức, TechFest sẽ cập nhật tại đây thời hạn lưu thông tin và đầu mối tiếp nhận yêu cầu về dữ liệu cá nhân.</p>
        </section>
      </div>
    </div>
  </main>;
}

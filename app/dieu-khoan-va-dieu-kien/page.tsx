import { CalendarDays, ClipboardCheck, FileText, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import PolicyDocument from "../policy-document";

export const metadata = {
  title: "Điều khoản và điều kiện",
  description: "Các quy định khi sử dụng tài khoản TechFest, đăng ký và tham gia chương trình.",
};

export default function Terms() {
  return <PolicyDocument {...metadata} icon={FileText} topics={[
    { id: "tai-khoan", title: "Sử dụng tài khoản", icon: UserRound, content: <>
      <p>Đăng nhập bằng tài khoản Microsoft 365 được cấp và cập nhật hồ sơ khi thông tin thay đổi.</p>
      <p>Hãy giữ riêng mã tham gia và quản lý các phương thức xác thực trong tài khoản Microsoft 365 của bạn.</p>
    </> },
    { id: "tham-gia", title: "Đăng ký và tham gia", icon: CalendarDays, content: <>
      <p>Mỗi ngày hội hoặc cuộc thi có thời hạn, điều kiện và hướng dẫn tham gia riêng. Hãy đọc thông tin chương trình trước khi gửi đăng ký và theo dõi các thông báo của Ban tổ chức.</p>
      <p>Bạn có thể xem các chương trình đã đăng ký qua TechFest trong Hồ sơ cá nhân. Khi Ban tổ chức cấp suất ngày hội, mã tham gia và mã QR sẽ xuất hiện trong hồ sơ.</p>
    </> },
    { id: "bai-du-thi", title: "Nội dung gửi và ứng xử", icon: ClipboardCheck, content: <>
      <p>Chỉ gửi bài dự thi, tệp và ảnh mà bạn có quyền sử dụng. Hãy tuân thủ thể lệ từng hạng mục, tôn trọng người tham gia và làm theo hướng dẫn của Ban tổ chức tại điểm diễn ra chương trình.</p>
      <p>Tránh chia sẻ dữ liệu cá nhân của người khác khi chưa được họ cho phép.</p>
    </> },
    { id: "du-lieu", title: "Bảo mật và cập nhật", icon: ShieldCheck, content: <>
      <p><Link href="/chinh-sach-bao-mat">Chính sách bảo mật</Link> mô tả cách TechFest xử lý thông tin tài khoản và dữ liệu đăng ký.</p>
      <p>Hãy kiểm tra trang chương trình và thông báo chính thức để biết các thay đổi về lịch, địa điểm và thể lệ.</p>
    </> },
  ]} />;
}

import { ClipboardCheck, FileText, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import PolicyDocument from "../policy-document";

export const metadata = {
  title: "Chính sách bảo mật",
  description: "Tìm hiểu TechFest lưu thông tin nào, dùng thông tin đó để làm gì và cách cập nhật hồ sơ của bạn.",
};

export default function PrivacyPolicy() {
  return <PolicyDocument {...metadata} icon={ShieldCheck} topics={[
    { id: "tai-khoan", title: "Thông tin tài khoản", icon: UserRound, content: <>
      <p>TechFest lưu họ tên, ngày sinh, số điện thoại, email và mã số học sinh nếu bạn cung cấp để xử lý và đối chiếu thông tin đăng ký.</p>
      <p>Bạn có thể bổ sung giới tính và ảnh đại diện trong hồ sơ. Ảnh đại diện hiển thị trong tài khoản của bạn.</p>
      <p>TechFest dùng email để xác nhận tài khoản và gửi liên kết đặt lại mật khẩu. Hệ thống lưu mật khẩu dưới dạng băm để kiểm tra khi bạn đăng nhập.</p>
    </> },
    { id: "bieu-mau", title: "Đăng ký ngày hội và cuộc thi", icon: FileText, content: <p>Khi bạn gửi biểu mẫu, hệ thống lưu họ tên, email và câu trả lời để Ban tổ chức xử lý đăng ký của bạn.</p> },
    { id: "dong-y", title: "Sự đồng ý của bạn", icon: ClipboardCheck, content: <>
      <p>Khi bạn xác nhận email, hệ thống ghi nhận phiên bản nội dung và thời điểm bạn đã đồng ý trên biểu mẫu.</p>
      <p>Việc sử dụng hình ảnh của bạn cho hoạt động truyền thông cần có sự đồng ý riêng.</p>
    </> },
    { id: "quyen-truy-cap", title: "Ai có thể xem thông tin?", icon: ShieldCheck, content: <p>Nhân sự Ban tổ chức phải đăng nhập và chỉ được xem dữ liệu trong phạm vi quyền được cấp.</p> },
    { id: "chinh-sach", title: "Cập nhật thông tin", icon: UserRound, content: <>
      <p>Bạn có thể chỉnh sửa thông tin trong <Link href="/tai-khoan">Hồ sơ cá nhân</Link>. Khi đổi email, hãy xác nhận địa chỉ mới qua liên kết TechFest gửi cho bạn.</p>
      <p>TechFest sẽ cập nhật tại đây thời hạn lưu thông tin và người đại diện tiếp nhận yêu cầu về dữ liệu cá nhân sau khi Ban tổ chức phê duyệt.</p>
    </> },
  ]} />;
}

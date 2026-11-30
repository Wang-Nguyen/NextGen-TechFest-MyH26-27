import { InteriorHero, SectionTitle } from "../festival-ui";

export const metadata = { title: "Quyền riêng tư" };

export default function Privacy() {
  return <main>
    <InteriorHero category="Quyền riêng tư" title="Thông tin đăng ký của bạn" description="Trang này giải thích cách bản đăng ký TechFest hiện tại xử lý thông tin bạn nhập." />
    <section className="section container"><div className="tile document-card privacy-document">
      <SectionTitle title="Thông tin dùng cho đăng ký" text="Họ tên, ngày sinh, số điện thoại, email và mã số học sinh (nếu bạn cung cấp) được lưu để xử lý đăng ký và đối soát. Địa chỉ email được dùng để gửi liên kết xác nhận. Mật khẩu được lưu dưới dạng băm để phục vụ đăng nhập." />
      <SectionTitle title="Biểu mẫu ngày hội và cuộc thi" text="Khi bạn gửi biểu mẫu trên TechFest, hệ thống lưu họ tên, email và các câu trả lời để Ban tổ chức xử lý đăng ký." />
      <SectionTitle title="Đồng ý khi tạo tài khoản" text="Khi bạn xác nhận email, hệ thống ghi nhận phiên bản nội dung và thời điểm bạn đã đồng ý trên biểu mẫu. Đồng ý xử lý dữ liệu đăng ký không bao gồm quyền sử dụng hình ảnh." />
      <SectionTitle title="Ai có thể xem dữ liệu?" text="Trang quản trị yêu cầu phiên đăng nhập và hiển thị dữ liệu theo quyền được cấp." />
      <SectionTitle title="Chính sách chương trình" text="Thông tin về thời hạn lưu và đầu mối xử lý yêu cầu dữ liệu sẽ được cập nhật khi Ban tổ chức phê duyệt chính sách chính thức." />
    </div></section>
  </main>;
}

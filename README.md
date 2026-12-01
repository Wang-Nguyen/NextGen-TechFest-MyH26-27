# Đăng ký NEXTGEN TECHFEST 2027

Ứng dụng Next.js dùng TypeScript, SQLite và Nodemailer. Yêu cầu Node.js 24 trở lên.

## Chạy trên máy

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Đặt `ADMIN_USERNAME` và `ADMIN_PASSWORD` trong `.env.local` khi cài mới, hoặc dùng `ADMIN_PASSWORD_HASH` nếu đã có bản băm scrypt của hệ thống. Mở [trang chủ](http://127.0.0.1:3000), [form ngày hội](http://127.0.0.1:3000/dang-ky-ngay-hoi), [đăng nhập người tham gia](http://127.0.0.1:3000/tai-khoan) hoặc [trang quản trị](http://127.0.0.1:3000/admin).

Người tham gia dùng mật khẩu đã chọn sau khi xác nhận email. Tài khoản đã xác nhận từ trước có thể gửi lại form bằng đúng email và mã số sinh viên. Mật khẩu mới chỉ được kích hoạt qua liên kết email; thông tin của bản ghi cũ được giữ.

Website công khai chỉ hiển thị lịch, hạng mục và thông báo đã xuất bản. Khi ngày hội hoặc hạng mục đang nhận đăng ký, người tham gia đăng nhập bằng tài khoản đã xác nhận email để mở liên kết biểu mẫu do Ban tổ chức cung cấp. Việc đăng ký đoàn và đối soát của trường dùng link riêng được cấp cho đầu mối trường.

## Vận hành trong trang quản trị

- Đăng nhập `/admin`. Super Admin cấp tài khoản nhân sự ở **Tài khoản và quyền**. Điều phối, check-in và mentor cần chọn một điểm. Đầu mối trường cần chọn trường. Giám khảo chỉ thấy hồ sơ được phân công.
- Cấu hình `OWNER_USERNAME` và `OWNER_PASSWORD_HASH` để cấp quyền **Quản trị viên** cao nhất. Vai trò này có thể tạo, duyệt, khóa và mở khóa Super Admin tại **Tài khoản và quyền**. Tài khoản Super Admin mới cần một khóa TOTP riêng và chỉ đăng nhập được sau khi duyệt. Tài khoản Super Admin cấu hình qua `ADMIN_USERNAME` vẫn dùng thông tin đăng nhập hiện có và Quản trị viên có thể khóa hoặc mở khóa tài khoản đó.
- Tạo điểm, trường và đoàn. Sau khi duyệt đoàn, cấp suất bằng mã sinh viên từ các tài khoản đã xác nhận. Đầu mối trường chỉ có thể cấp suất cho học sinh đã được đối chiếu với trường. Học sinh xem QR trong hồ sơ. Nhập mã hoặc dùng đầu đọc quét QR ở chế độ bàn phím để check-in.
- Ghi riêng bài đánh giá số và nghề. Phiếu giấy chờ nhập chưa được tính hoàn tất. Sau khi đủ hai bài, một người soạn hồ sơ và một người khác phát hành. Báo cáo lấy số thực tế check-in làm mẫu số. Bản CSV chỉ chứa số tổng hợp.
- Tạo hạng mục, nhập hồ sơ, phân công giám khảo, duyệt khi đủ phiếu chấm rồi công bố theo mã hồ sơ. Tin tức đi qua nháp, gửi duyệt, duyệt và xuất bản. Cần tài khoản khác với người soạn để duyệt nội dung, bộ đề và hồ sơ năng lực.
- Khi `APP_URL` dùng HTTPS, đặt `OWNER_TOTP_SECRET` cho Quản trị viên và `ADMIN_TOTP_SECRET` cho Super Admin cấu hình sẵn. Dùng khóa Base32 riêng cho từng tài khoản và nhập khóa vào ứng dụng xác thực. Có thể bật cùng cơ chế trên localhost bằng cách cấu hình khóa. Mã xác thực đã dùng sẽ bị từ chối.

Đây là bản vận hành trên máy. Luồng học sinh tự làm đề chính thức, nộp tệp theo phiên bản, phúc khảo, check-in ngoại tuyến, kiểm thử tải 2.000 phiên và UAT tại điểm vẫn cần triển khai hoặc xác nhận riêng.

## Thử từ form đến trang quản trị

1. Đặt `MAIL_MODE=preview`, giữ `APP_URL` ở địa chỉ chạy thử trên máy, rồi chạy `npm run dev`.
2. Gửi form với một địa chỉ email thử. Màn hình sẽ hiển thị địa chỉ nhận và nút **Mở hộp thư thử**.
3. Mở [Hộp thư thử](http://127.0.0.1:3000/admin/thu-thu), đăng nhập bằng tài khoản Quản trị viên (`OWNER_USERNAME`), rồi chọn **Mở liên kết xác nhận** ở dòng tương ứng. Liên kết có hiệu lực trong 5 phút và tự xác nhận khi mở.
4. Tải lại [Danh sách đăng ký](http://127.0.0.1:3000/admin) để thấy bản ghi vừa xác nhận.

Các thư thử được lưu trong `.data/mail` dưới dạng `.eml` và có thể xem trong hộp thư thử của quản trị. [Nodemailer Stream Transport](https://nodemailer.com/transports/stream)

## Gửi email thật

Đặt `MAIL_MODE=smtp`, điền `SMTP_URL` và `MAIL_FROM` theo cấu hình do dịch vụ gửi mail cung cấp. `APP_URL` là địa chỉ HTTPS bên ngoài mà người nhận có thể mở. Chạy `npm run build` và `npm start` sau khi cấu hình. Lệnh start mặc định lắng nghe loopback để đặt sau reverse proxy. Bảo đảm `DATABASE_PATH` trỏ đến ổ đĩa bền vững có quyền ghi. Dữ liệu và thư thử ở `.data` cùng cấu hình cục bộ được loại khỏi Git.

Trên Railway hoặc môi trường chặn SMTP, đặt `MAIL_MODE=brevo`, thêm khóa Brevo vào `BREVO_API_KEY` và dùng địa chỉ người gửi đã xác minh tại Brevo cho `MAIL_FROM`. Nhập `MAIL_FROM` dưới dạng email, ví dụ `no-reply@example.org`. Lưu khóa API trong biến môi trường của máy chủ.

Để gửi qua Resend HTTPS API, đặt `MAIL_MODE=resend`, lưu khóa gửi vào `RESEND_API_KEY`, và đặt `RESEND_MAIL_FROM` hoặc `MAIL_FROM` thành địa chỉ thuộc tên miền đã xác minh trên Resend.

SMTP, Brevo và Resend dùng chung dữ liệu tài khoản đã xác nhận qua email thật. Bản ghi thử và bản ghi cũ chưa có thông tin về cách gửi vẫn được giữ trong SQLite. Người đã đăng ký bằng thư thử hoặc liên kết cũ có thể gửi lại form ở chế độ gửi thật để nhận liên kết mới.

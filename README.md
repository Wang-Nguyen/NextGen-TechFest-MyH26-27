# NEXTGEN TECHFEST 2027

Website công khai và cổng vận hành dành cho Ban tổ chức NEXTGEN TECHFEST 2027. Người tham gia có thể xem lịch ngày hội, đọc thể lệ cuộc thi, tạo tài khoản, đăng ký chương trình và xem mã QR check-in khi được cấp suất. Ban tổ chức quản lý nội dung, đăng ký, điểm tổ chức, đoàn trường, đánh giá và báo cáo từ `/admin`.

Dự án dùng **Next.js 16 (App Router), React, TypeScript và SQLite** thông qua `node:sqlite`. Yêu cầu **Node.js 24 trở lên**. Email xác nhận hỗ trợ SMTP qua Nodemailer, Brevo HTTPS API và Resend HTTPS API.

## Các luồng chính

- **Tài khoản người tham gia.** Tạo tài khoản tại `/dang-ky-ngay-hoi` với thông tin cá nhân và mật khẩu. Form kiểm tra điều kiện trên 18 tuổi khi gửi. Liên kết xác nhận email có hiệu lực trong 5 phút. Sau khi xác nhận, người tham gia đăng nhập tại `/tai-khoan` bằng email và mật khẩu đã chọn.
- **Ngày hội và cuộc thi.** `/ngay-hoi` và `/cuoc-thi` hiển thị các chương trình đã công bố, ưu tiên chương trình mới công bố. Ban tổ chức chọn biểu mẫu ngoài hoặc tạo biểu mẫu trên TechFest với câu trả lời dạng văn bản ngắn, đoạn văn và ô tích. Hạng mục có thể nhận đăng ký cá nhân, theo đội hoặc cả hai. Biểu mẫu theo đội thu thông tin liên hệ của đội, đội trưởng và các thành viên theo số lượng được cấu hình.
- **Vận hành tại điểm.** Ban tổ chức cấu hình điểm, cụm và khung giờ, duyệt đoàn trường, cấp suất cho người đã xác nhận email, rồi check-in bằng mã tham gia hoặc đầu đọc QR hoạt động ở chế độ bàn phím. Đầu mối trường dùng liên kết đăng nhập riêng do Ban tổ chức cấp.
- **Hồ sơ và đối soát.** Cổng quản trị hỗ trợ ghi nhận đánh giá số và nghề, phát hành hồ sơ năng lực, phân công giám khảo, nhập điểm và công bố kết quả theo mã hồ sơ. Báo cáo CSV có bản tổng hợp và danh sách hỗ trợ theo quyền truy cập.

## Chạy local và thử xác nhận email

Ở bản clone mới, dùng PowerShell để cài các phiên bản phụ thuộc từ `package-lock.json` và tạo cấu hình local.

```powershell
npm ci
Copy-Item .env.example .env.local
```

Trong `.env.local`, đặt `APP_URL=http://127.0.0.1:3000`, `MAIL_MODE=preview` và chọn `OWNER_USERNAME`. Lệnh sau tạo bản băm mật khẩu bằng cùng hàm mà ứng dụng sử dụng.

```powershell
$techfestPassword = Read-Host 'Mật khẩu quản trị' -AsSecureString
$env:TECHFEST_SETUP_PASSWORD = [System.Net.NetworkCredential]::new('', $techfestPassword).Password
try {
  node -e "require('./lib/password.ts').hashPassword(process.env.TECHFEST_SETUP_PASSWORD).then(console.log)"
} finally {
  Remove-Item Env:TECHFEST_SETUP_PASSWORD
}
```

Lưu chuỗi `scrypt-v1:...` vào `OWNER_PASSWORD_HASH`, rồi khởi động máy chủ phát triển.

```powershell
npm run dev
```

1. Mở [form tạo tài khoản](http://127.0.0.1:3000/dang-ky-ngay-hoi) và gửi bằng một địa chỉ thử thuộc miền được hỗ trợ như `gmail.com`. Chế độ `preview` lưu thư `.eml` trong `.data/mail` trên máy.
2. Mở [Hộp thư thử](http://127.0.0.1:3000/admin/thu-thu), đăng nhập bằng tài khoản `OWNER_USERNAME` và mở liên kết xác nhận trong vòng 5 phút.
3. Đăng nhập bằng tài khoản vừa xác nhận tại [trang tài khoản](http://127.0.0.1:3000/tai-khoan). Kiểm tra bản ghi trong [trang quản trị](http://127.0.0.1:3000/admin).

Chế độ `preview` hoạt động khi chạy `npm run dev` với `APP_URL` là loopback. Có thể dùng `npm run typecheck` để kiểm tra TypeScript và `npm run build` để kiểm tra bản production. `npm start` chạy bản đã build và mặc định lắng nghe tại `127.0.0.1`.

## Tài khoản và quyền quản trị

| Vai trò | Cấu hình và phạm vi |
| --- | --- |
| **Quản trị viên** | Tài khoản cấp cao nhất lấy từ `OWNER_USERNAME` và `OWNER_PASSWORD_HASH`. Có quyền công bố trực tiếp ngày hội, hạng mục và tin tức theo điều kiện của từng mục. Có thể quản lý tài khoản nhân sự cấp dưới, duyệt Super Admin và gỡ ngày hội đã công bố khỏi danh sách quản trị lẫn website. |
| **Super Admin** | Có quyền vận hành và duyệt nội dung theo quy trình. Có thể xem danh sách nhân sự cấp dưới trong **Tài khoản và quyền**. Quyền xem tài khoản Quản trị viên và quản lý vòng đời tài khoản Super Admin thuộc Quản trị viên. |
| **Nhân sự theo vai trò** | Điều phối, check-in và mentor được gán theo điểm. Đầu mối được gán theo trường. Giám khảo làm việc trên hồ sơ được phân công. Biên tập viên, người duyệt và kiểm tra báo cáo có quyền theo chức năng. |

Super Admin tạo trong trang **Tài khoản và quyền** cần khóa TOTP Base32 riêng và phải được Quản trị viên duyệt trước khi đăng nhập. Mật khẩu tài khoản nhân sự do cổng quản trị tạo có độ dài từ 5 đến 128 ký tự. Nếu cần giữ Super Admin cấu hình sẵn, dùng `ADMIN_USERNAME` và `ADMIN_PASSWORD_HASH` hoặc `ADMIN_PASSWORD`.

Khi `APP_URL` dùng HTTPS, cấu hình `OWNER_TOTP_SECRET` cho Quản trị viên và `ADMIN_TOTP_SECRET` nếu sử dụng Super Admin cấu hình sẵn. Nhập khóa riêng của mỗi tài khoản vào ứng dụng xác thực để tạo mã 6 số. Trên localhost, hai tài khoản cấu hình qua biến môi trường sẽ yêu cầu mã khi khóa tương ứng đã được đặt.

## Gửi email thật

Đặt `APP_URL` thành URL HTTPS công khai của website. Đây là địa chỉ được dùng trong liên kết xác nhận.

| `MAIL_MODE` | Biến cần cấu hình |
| --- | --- |
| `smtp` | `SMTP_URL` (`smtp://` hoặc `smtps://`) và `MAIL_FROM`. |
| `brevo` | `BREVO_API_KEY` và `MAIL_FROM` đã được xác minh. |
| `resend` | `RESEND_API_KEY` và `RESEND_MAIL_FROM` hoặc `MAIL_FROM` thuộc miền gửi đã xác minh. Nếu đặt cả hai, ứng dụng ưu tiên `RESEND_MAIL_FROM`. |

Với Resend, cấu hình DNS trên miền gửi bạn quản lý. `APP_URL` có thể tiếp tục dùng địa chỉ Railway trong khi email được gửi từ miền riêng đã xác minh. [Miền gửi của Resend](https://resend.com/docs/dashboard/domains/introduction) · [Địa chỉ gửi của Brevo](https://developers.brevo.com/docs/getting-started-with-senders-and-domains)

SMTP, Brevo và Resend dùng chung chế độ dữ liệu gửi thật. Bản ghi tạo qua hộp thư thử thuộc chế độ `preview`. Người dùng đã thử đăng ký ở chế độ đó có thể gửi lại form sau khi bật gửi thật.

## Triển khai trên Railway

1. Kết nối repository GitHub với dịch vụ Railway và chọn nhánh `master`. Dùng Node.js 24 trở lên và chạy `npm run build` khi build. [Lệnh build và start trên Railway](https://docs.railway.com/builds/build-and-start-commands)
2. Cấu hình **Start Command** là `npx next start --hostname 0.0.0.0`. Next.js sẽ dùng `PORT` do Railway cấp. Bật public networking và đặt `APP_URL` theo URL bên ngoài, ví dụ `https://nextgen-techfest.up.railway.app`. [Public Networking](https://docs.railway.com/networking/public-networking)
3. Gắn volume có quyền ghi tại `/data` và đặt `DATABASE_PATH=/data/techfest.sqlite`. Ứng dụng tự tạo cấu trúc SQLite khi chạy. Nếu đã có dữ liệu, sao lưu trước khi thay đổi đường dẫn hoặc chuyển volume. [Volume trên Railway](https://docs.railway.com/volumes)
4. Đặt biến `OWNER_*` và cấu hình gửi email thật trong **Variables**. Sau khi triển khai, kiểm tra trang chủ, `/admin` và luồng đăng ký → nhận email → xác nhận → đăng nhập bằng tài khoản thử.

## Dữ liệu và cấu trúc mã nguồn

| Đường dẫn | Nội dung |
| --- | --- |
| `app/` | Website công khai, tài khoản, đăng ký chương trình và xác nhận email |
| `app/admin/` | Cổng vận hành, biểu mẫu quản trị, xem trước và xuất CSV |
| `lib/store.ts` | Khởi tạo SQLite, đăng ký tài khoản, xác nhận email và phiên đăng nhập |
| `lib/admin-operations.ts` | Quyền truy cập, dữ liệu chương trình và nghiệp vụ vận hành |
| `lib/program-editorial.ts`, `lib/team-registration.ts` | Cấu hình câu hỏi, lịch chương trình và dữ liệu đội thi |
| `lib/mail.ts` | Các chế độ gửi thư xác nhận |

SQLite mặc định lưu tại `.data/techfest.sqlite`. `.gitignore` loại trừ cơ sở dữ liệu, thư thử và `.env.local`. Dùng `.env.example` làm mẫu cho tên biến và lưu mọi khóa, mật khẩu cùng bí mật TOTP ở cấu hình riêng của từng môi trường.

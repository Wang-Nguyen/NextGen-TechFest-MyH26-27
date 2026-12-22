# NEXTGEN TECHFEST 2027

Website công khai và cổng vận hành dành cho Ban tổ chức NEXTGEN TECHFEST 2027. Người tham gia có thể xem lịch ngày hội, đọc thể lệ cuộc thi, đăng nhập, đăng ký chương trình và xem mã QR check-in khi được cấp suất. Ban tổ chức quản lý nội dung, đăng ký, điểm tổ chức, đoàn trường, đánh giá và báo cáo từ `/quyen-quan-tri-admin`.

Trong trang quản lý Ngày hội hoặc Cuộc thi, chọn **Hẹn giờ công bố** và nhập ngày giờ Việt Nam. Chương trình xuất hiện trên website khi đến giờ đã đặt. Có thể hủy lịch trước thời điểm công bố để chỉnh sửa hoặc hẹn lại.

Thẻ chương trình hiển thị số lượt đăng ký. Khối **Phản hồi đăng ký** hiển thị 5 lượt gần nhất. Khi có nhiều hơn 5 lượt, chọn **Xem chi tiết** để xem toàn bộ danh sách theo từng trang 10 lượt. Nút **Xuất Excel** tải toàn bộ phản hồi.

Sau khi công bố chương trình, Admin bấm biểu tượng **Hiện QR chương trình** trên thẻ thông tin để mở và trình chiếu mã **Check-in** hoặc **Check-out**. Hai mã chỉ hiện trong Admin. Người tham gia có thể mở camera điện thoại hoặc chọn **Quét QR check-in/check-out** trên trang chi tiết công khai, và cần có đúng mã đã được Admin mở. Người chưa đăng nhập được dẫn qua Google rồi quay lại để ghi nhận điểm danh. Tài khoản chưa đăng ký chương trình cũng có thể tự điểm danh và lần quét lặp giữ nguyên thời điểm đã ghi.

Dự án dùng **Next.js 16 (App Router), React và TypeScript**. Mặc định ứng dụng dùng SQLite qua `node:sqlite` và có thể dùng PostgreSQL trên Railway. Yêu cầu **Node.js 24 trở lên**. Email xác nhận hỗ trợ SMTP qua Nodemailer và HTTPS API của Brevo, Resend, Mailjet.

## Mục lục

- [Tính năng và đường dẫn](#các-luồng-chính)
- [Cài đặt và biến môi trường](#chạy-local-và-thử-xác-nhận-email)
- [Phân quyền và vận hành](#tài-khoản-và-quyền-quản-trị)
- [Gửi email](#gửi-email)
- [Bảo mật và dữ liệu cá nhân](#bảo-mật-và-dữ-liệu-cá-nhân)
- [Triển khai trên Railway](#triển-khai-trên-railway)
- [Cây thư mục](#cây-thư-mục)
- [ERD SQLite](#erd-của-cơ-sở-dữ-liệu-sqlite)
- [Từ điển dữ liệu](#từ-điển-dữ-liệu)

## Các luồng chính

- **Tài khoản người tham gia.** Mở `/dang-nhap` và chọn **Đăng nhập với Google** bằng tài khoản Gmail. Bổ sung thông tin cá nhân trong hồ sơ trước khi đăng ký chương trình.
- **Ngày hội và cuộc thi.** `/ngay-hoi` và `/cuoc-thi` hiển thị các chương trình đã công bố, ưu tiên chương trình mới công bố. Ban tổ chức chọn biểu mẫu ngoài hoặc tạo biểu mẫu trên TechFest với câu trả lời dạng văn bản ngắn, đoạn văn và ô tích. Hạng mục có thể nhận đăng ký cá nhân, theo đội hoặc cả hai. Biểu mẫu theo đội thu thông tin liên hệ của đội, đội trưởng và các thành viên theo số lượng được cấu hình.
- **Vận hành tại điểm.** Ban tổ chức cấu hình điểm, cụm và khung giờ, duyệt đoàn trường, cấp suất cho người đã xác nhận email, rồi check-in bằng mã tham gia hoặc đầu đọc QR hoạt động ở chế độ bàn phím.
- **Hồ sơ và đối soát.** Cổng quản trị hỗ trợ ghi nhận đánh giá số và nghề, phát hành hồ sơ năng lực, phân công giám khảo, nhập điểm và công bố kết quả theo mã hồ sơ. Báo cáo CSV có bản tổng hợp và danh sách hỗ trợ theo quyền truy cập.
- **Đặt lịch Mentor.** Website có trang `/dat-lich` để xem hồ sơ Mentor và đặt khung giờ. Mỗi tài khoản nhân sự có mục **Mentor** để tự đăng ký, chỉnh sửa hồ sơ và xem người đăng ký với mình. **Toàn thời gian** tạo cùng khung giờ trên tất cả các ngày từ lúc bắt đầu đến hết ngày kết thúc của các Ngày hội đã công bố, bỏ qua giờ đã qua tại lúc lưu. Quản trị viên và Super Admin quản lý Mentor, khung giờ, danh sách người đặt và tải file Excel gồm một sheet tổng hợp cùng một sheet riêng cho từng Mentor tại mục **Đặt lịch Mentor**.
- **Nhắc lịch ngày hội.** Workflow `Daily program reminders` gọi `GET /api/cron/program-reminders` mỗi ngày lúc 08:15 giờ Việt Nam. Tạo GitHub Actions repository secrets `TECHFEST_APP_URL` (origin website, ví dụ `https://techfest.example.org`) và `CRON_SECRET` (cùng giá trị với biến môi trường `CRON_SECRET` trên website). Hệ thống gửi email trước một ngày cho tài khoản đã đăng ký ngày hội, kèm ngày giờ, địa điểm, mô tả và hoạt động đầu tiên; bản ghi gửi giúp không lặp thư khi cron chạy lại. Có thể chạy thử workflow bằng **Run workflow**.

### Đường dẫn website

| Đường dẫn | Đối tượng | Chức năng và điều kiện truy cập |
| --- | --- | --- |
| `/`, `/gioi-thieu`, `/huong-dan` | Khách | Trang chủ, giới thiệu chương trình và hướng dẫn tham gia. |
| `/ngay-hoi`, `/ngay-hoi/[id]` | Khách | Lịch ngày hội đã công bố, thông tin điểm, lịch hoạt động, phí và hướng dẫn tham gia. |
| `/ngay-hoi/[id]/dang-ky` | Người tham gia | Kiểm tra trạng thái chương trình và yêu cầu đăng nhập trước khi mở biểu mẫu đang nhận đăng ký. |
| `/cuoc-thi`, `/cuoc-thi/[slug]` | Khách | Danh sách hạng mục, thể lệ, các vòng thi, điều kiện đăng ký và mốc nộp bài. |
| `/dang-ky-du-thi`, `/dang-ky-du-thi?hang-muc=<id>` | Khách và người tham gia | Khách xem các hạng mục đang mở. Người đã đăng nhập mở biểu mẫu của hạng mục đã chọn. Hình thức theo đội hiển thị thông tin đội và thành viên. |
| `/cuoc-thi/ket-qua` | Khách | Kết quả đã công bố theo mã dự thi, hạng mục, thứ hạng, điểm và kết quả vào chung kết. |
| `/dang-nhap`, `/login` | Người tham gia | Đăng nhập với Google tại `/dang-nhap`. `/login` và các link đăng ký tài khoản cũ chuyển về đây. |
| `/tai-khoan` | Người tham gia | Xem hồ sơ, suất được cấp, QR check-in và tiến độ đánh giá. Người chưa đăng nhập được chuyển đến `/dang-nhap`. |
| `/danh-gia`, `/cong-truong` | Khách | Giới thiệu quy trình đánh giá năng lực và hướng dẫn cho đại diện trường. |
| `/tin-tuc`, `/quyen-rieng-tu` | Khách | Tin đã xuất bản, tài liệu và thông tin về xử lý dữ liệu cá nhân. |
| `/quyen-quan-tri-admin` | Nhân sự | Đăng nhập bằng tên tài khoản, mật khẩu và mã TOTP từ IP được cấp quyền. Địa chỉ đăng nhập cũ của đại diện trường chuyển về cổng này. |
| `/quyen-quan-tri-admin/bao-cao/csv?loai=…` | Nhân sự có quyền | Tải CSV riêng cho cấp suất, check-in, hai bài đánh giá, hồ sơ năng lực hoặc danh sách cần hỗ trợ. Danh sách hỗ trợ có kiểm tra quyền riêng. |
| `/quyen-quan-tri-admin/xem-truoc/[kind]/[id]` | Nhân sự có quyền | Xem nội dung chương trình trước khi công bố. API ảnh xem trước kiểm tra quyền với chương trình tương ứng. |
| `/quyen-quan-tri-admin/thu-thu` | Quản trị viên trên local | Hộp thư xác nhận khi bật `MAIL_MODE=preview` trên máy phát triển. |

### Tài khoản và biểu mẫu

| Thành phần | Dữ liệu và quy tắc | Nơi xử lý |
| --- | --- | --- |
| Đăng nhập lần đầu | Google xác minh địa chỉ Gmail. TechFest gắn hồ sơ với định danh Google. Hồ sơ đã liên kết với Microsoft cần được đối chiếu riêng trước khi chuyển sang tài khoản Google. | [`app/auth/google/callback/route.ts`](app/auth/google/callback/route.ts), [`lib/store.ts`](lib/store.ts) |
| Tài khoản được mời | Quản trị viên có thể nhập thông tin và gửi email mời. Người nhận mở trang đăng nhập rồi dùng địa chỉ Gmail nhận thư mời. | [`app/quyen-quan-tri-admin/operations-actions.ts`](app/quyen-quan-tri-admin/operations-actions.ts) |
| Biểu mẫu TechFest | Gắn phản hồi với email tài khoản đã đăng nhập. Có tối đa 15 câu, nhãn mỗi câu tối đa 160 ký tự. Văn bản ngắn tối đa 250 ký tự, đoạn văn tối đa 2.000 ký tự. Ô tích bắt buộc phải được chọn. | [`lib/program-editorial.ts`](lib/program-editorial.ts), [`app/program-registration-action.ts`](app/program-registration-action.ts) |
| Biểu mẫu ngoài | Quản trị cấu hình URL HTTPS. Khi chương trình đang mở, người tham gia đăng nhập để truy cập biểu mẫu do Ban tổ chức cung cấp. Phản hồi được xử lý tại dịch vụ biểu mẫu đó. | [`app/program-entry.tsx`](app/program-entry.tsx) |
| Hình thức dự thi | Có thể cấu hình cá nhân, theo đội hoặc cho chọn một trong hai. Số thành viên trong cấu hình bao gồm đội trưởng. | [`lib/program-editorial.ts`](lib/program-editorial.ts), [`lib/team-registration.ts`](lib/team-registration.ts) |
| Thông tin đội | Tên đội, email và điện thoại liên hệ là bắt buộc. Tên cố vấn là tùy chọn. | [`app/contest-team-fields.tsx`](app/contest-team-fields.tsx) |
| Thành viên | Họ tên, mã học sinh hoặc sinh viên, lớp hoặc ngành, trường hoặc khoa, điện thoại và email. Họ tên và email đội trưởng lấy từ tài khoản đăng nhập. Trong một đội, email phải khác nhau và mã học sinh hoặc sinh viên phải khác nhau giữa các thành viên khai cùng trường hoặc khoa. Số di động của đội và thành viên được lưu theo dạng `+84`. | [`lib/team-registration.ts`](lib/team-registration.ts) |
| Mở và đóng đăng ký | Kiểm tra đồng thời trạng thái đã công bố, đã kết thúc và mốc đăng ký. Nếu bỏ trống giờ đóng, ngày hội dùng 23:59 của ngày cuối và hạng mục dùng hạn nộp. Máy chủ đối chiếu phiên bản biểu mẫu trước khi lưu và giới hạn một phản hồi nội bộ cho mỗi email trên mỗi chương trình. | [`lib/program-editorial.ts`](lib/program-editorial.ts), [`lib/admin-operations.ts`](lib/admin-operations.ts) |

## Chạy local và thử xác nhận email

Ở bản clone mới, dùng PowerShell để cài các phiên bản phụ thuộc từ `package-lock.json` và tạo cấu hình local.

```powershell
npm ci
Copy-Item .env.example .env.local
```

Trong `.env.local`, đặt `APP_URL=http://127.0.0.1:3000` và `MAIL_MODE=preview`, rồi khởi động máy chủ phát triển.

```powershell
npm run dev
```

Để thử với nhà cung cấp thật, đặt `APP_URL=http://localhost:3000` và cấu hình các biến OAuth bên dưới. Mở [trang đăng nhập](http://localhost:3000/dang-nhap) từ cùng origin. `npm run test:e2e` dùng nhà cung cấp mô phỏng để kiểm tra luồng SSO cục bộ.

Chế độ `preview` hoạt động khi chạy `npm run dev` với `APP_URL` là loopback. `npm start` chạy bản đã build và lắng nghe trên `0.0.0.0` tại cổng `PORT` hoặc `3000` nếu chưa đặt biến này.

### Biến môi trường

| Biến | Mặc định hoặc ví dụ | Ý nghĩa và điều kiện |
| --- | --- | --- |
| `APP_URL` | Local dùng `http://127.0.0.1:3000` | Origin của website để tạo liên kết email, liên kết đăng nhập trường và quyết định thuộc tính `Secure` của cookie. Điền origin HTTPS công khai trên production. |
| `DATABASE_PATH` | `.data/techfest.sqlite` | Đường dẫn tệp SQLite. Railway dùng đường dẫn tuyệt đối trên volume có quyền ghi, ví dụ `/data/techfest.sqlite`. |
| `TECHFEST_DATABASE_URL` | Để trống | Địa chỉ kết nối PostgreSQL. Trên Railway, dùng biến tham chiếu `${{Postgres.DATABASE_URL}}` để ứng dụng kết nối qua mạng riêng. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Client ID và giá trị bí mật | Thông tin OAuth Client loại **Web application** cho luồng đăng nhập người tham gia. |
| `MAIL_MODE` | Mẫu `.env.example` dùng `smtp` | Chọn `preview`, `smtp`, `brevo`, `resend` hoặc `mailjet`. Xem bảng [Gửi email](#gửi-email) để biết biến đi kèm. |
| `SMTP_URL` | URL `smtp://` hoặc `smtps://` | Host, cổng và thông tin xác thực do nhà cung cấp SMTP cấp. Dùng cùng `MAIL_FROM`. |
| `MAIL_FROM` | Ví dụ `no-reply@example.org` | Địa chỉ gửi thư thật. Resend dùng giá trị này khi `RESEND_MAIL_FROM` để trống. |
| `CRON_SECRET` | Chuỗi bí mật tự đặt | Bearer token cho endpoint gửi nhắc lịch hằng ngày. Không đưa giá trị này vào mã nguồn hoặc URL cron. |
| `BREVO_API_KEY`, `RESEND_API_KEY` | Khóa API của nhà cung cấp | Chỉ đặt khóa dành cho dịch vụ đang dùng. Lưu trên máy chủ hoặc trong Railway Variables. |
| `MAILJET_API_KEY`, `MAILJET_SECRET_KEY` | API Key và Secret Key của Mailjet | Dùng khi `MAIL_MODE=mailjet`. Lưu trên máy chủ hoặc trong Railway Variables. |
| `RESEND_MAIL_FROM` | Tùy chọn | Địa chỉ gửi Resend, ưu tiên hơn `MAIL_FROM`, cần thuộc miền gửi đã được xác minh. |
| `PORT`, `RAILWAY_PUBLIC_DOMAIN`, `RAILWAY_DEPLOYMENT_ID` | Railway cung cấp | `PORT` dùng bởi Next.js. Khi có mã triển khai, ứng dụng dùng miền công khai của Railway làm origin HTTPS nếu chưa đặt `APP_URL`. Mã triển khai cũng được Next.js dùng làm `deploymentId`. |

Tên biến được theo dõi trong [`.env.example`](.env.example). Thông tin xác thực và khóa gửi email thuộc cấu hình riêng của từng môi trường.

### Cấu hình quản trị viên chính

Trước khi đăng nhập lần đầu, đặt `OWNER_USERNAME=ADMIN01`, `OWNER_PASSWORD_HASH` theo định dạng scrypt-v1 và `OWNER_TOTP_SECRET` dạng Base32 trên máy chủ. Thêm cùng khóa TOTP vào ứng dụng xác thực.

### Đăng ký OAuth trong Google Cloud

Trong **Google Auth Platform**, thiết lập **Audience → External** và tạo **Clients → Web application** với **Authorized redirect URI** là `<APP_URL>/auth/google/callback`. Lưu Client ID và Client Secret vào biến máy chủ. Ứng dụng ở chế độ thử nghiệm dùng danh sách test users. Công bố ứng dụng OAuth để mở đăng nhập cho người tham gia. TechFest yêu cầu `openid email` và liên kết địa chỉ Gmail đã xác minh với định danh Google ổn định. [Tạo OAuth Client](https://developers.google.com/workspace/guides/create-credentials)

## Tài khoản và quyền quản trị

| Vai trò | Phạm vi | Mục và quyền chính |
| --- | --- | --- |
| **Quản trị viên** (`administrator`) | Toàn hệ thống | Có quyền công bố trực tiếp ngày hội, hạng mục và tin tức khi đủ điều kiện. Có thể sửa thông tin, khóa/mở khóa và xóa tài khoản cấp dưới, cấp lại khóa TOTP, tạo và duyệt Super Admin, gỡ ngày hội đã công bố khỏi website và danh sách quản trị. |
| **Super Admin** (`super`) | Toàn hệ thống | Vận hành, duyệt và công bố theo quy trình. Xem danh sách nhân sự cấp dưới, có thể tạo và khóa tài khoản nhân sự thông thường. Quyền hiển thị tài khoản Quản trị viên và sửa, xóa nhân sự thuộc Quản trị viên. |
| **Ban điều hành** (`operations`) | Toàn hệ thống nghiệp vụ | Ngày hội, điểm, trường và đoàn, check-in, đánh giá, cuộc thi và nội dung cá nhân. Duyệt, công bố hoặc cấp suất theo điều kiện của từng nghiệp vụ. |
| **Điều phối điểm** (`coordinator`) | Một điểm | Quản lý ngày hội, đoàn, check-in, đánh giá tại điểm được giao. |
| **Nhân viên check-in** (`checkin`) | Một điểm | Ghi nhận có mặt bằng mã tham gia tại điểm được giao. |
| **Đại diện trường** (`school`) | Một trường | Đăng ký đoàn trên lịch đã công bố, cấp suất cho tài khoản đã đối chiếu đúng trường, xem check-in và tiến độ của trường. |
| **Mentor** (`mentor`) | Một điểm | Xem danh sách suất, ghi nhận đánh giá và soạn hồ sơ năng lực tại điểm được giao. |
| **Giám khảo** (`judge`) | Hồ sơ được phân công | Xem thể lệ, bài nộp được phân công và ghi điểm trong giai đoạn chấm. |
| **Biên tập viên** (`editor`) | Nội dung do mình soạn | Tạo bản nháp, sửa bản nháp của mình và gửi duyệt. |
| **Người duyệt nội dung** (`approver`) | Nội dung cá nhân | Soạn và gửi bài cho Quản trị viên hoặc Super Admin duyệt. |
| **Kiểm tra báo cáo** (`auditor`) | Báo cáo và nhật ký | Xem thống kê bài viết cá nhân và tra nhật ký theo phần dữ liệu được hiển thị cho vai trò. |

Mỗi nhân sự xem bài viết, thư viện media và thống kê bài viết của mình. Chỉ Quản trị viên và Super Admin quản lý danh mục, truy cập báo cáo vận hành và xử lý bài trong **Duyệt Tin**. Chọn **Duyệt và xuất bản** để đăng ngay hoặc trả bài về bản nháp cho tác giả chỉnh sửa.

Cả Quản trị viên và Super Admin có thể mời, sửa thông tin, khóa và mở khóa tài khoản người tham gia. Máy chủ kiểm tra quyền theo mục và tiếp tục kiểm tra phạm vi điểm, trường, người soạn hoặc hồ sơ được phân công trước khi thực hiện thao tác. [Quy tắc phân quyền](lib/admin-operations.ts)

Trong **Tài khoản và quyền**, Điều phối, check-in, mentor và đại diện trường có thể chọn điểm, trường hoặc vùng cùng loại. Khi sửa nhân sự, để trống ô khóa TOTP để giữ nguyên khóa. Cấp lại khóa sẽ kết thúc các phiên của tài khoản đó.

#### Gán vùng và phân công chương trình

1. Vào **Trường và đơn vị → Vùng quản lý → Tạo vùng quản lý**, đặt tên và chọn một hoặc nhiều đơn vị. Mỗi đơn vị thuộc tối đa một vùng trường. Mở tên vùng để sửa danh sách.
2. Chọn **Gán tài khoản vào vùng**. Quản trị viên gốc có thể gán Super Admin nhân sự đã duyệt, Ban điều hành và Đại diện trường. Super Admin toàn hệ thống có thể gán hai nhóm sau. Tài khoản cấu hình trên máy chủ không nằm trong danh sách này.
3. Gán vùng trước khi giao việc. Khi chuyển vùng, tài khoản phải đăng nhập lại, dùng quyền Đại diện trường trong vùng mới, mất quyền chương trình cũ và các việc đã nhận được lưu trữ. Quyền toàn hệ thống của tài khoản đó không còn hiệu lực trong vùng.
4. Quản trị viên gốc có thể giao việc từ **Công việc chương trình** hoặc cấp quyền giao, duyệt khi tạo ngày hội. Tài khoản khác chỉ thấy chương trình sau khi nhận việc hoặc được cấp quyền tương ứng. Người giao theo dõi việc mình giao. Người duyệt xem bài đã gửi trong phạm vi và không được tự duyệt.
5. Tài khoản vùng chỉ xem đoàn của đơn vị trong vùng tại ngày hội được phân công. Các đoàn do tài khoản đại diện khác tạo được ẩn cả trong báo cáo và tệp xuất.

### Kích hoạt TOTP

- Tại **Tài khoản Quản trị → ADMIN01 → Sửa**, chỉ chủ tài khoản được đổi tên hiển thị, mật khẩu hoặc khóa TOTP. Tên đăng nhập giữ nguyên. Khi đổi thông tin đăng nhập, xác nhận bằng mật khẩu và mã TOTP hiện tại chưa sử dụng. Nếu đổi khóa, hãy thêm khóa mới vào ứng dụng và xác nhận mã mới trước khi bỏ khóa cũ. Sau khi lưu, những phiên khác sẽ hết hiệu lực.
- Mật khẩu (dạng mã băm) và khóa mới lưu trong bảng `admin_owner_settings`, được ưu tiên hơn giá trị khởi tạo tương ứng trên Railway. Các bản sao bên ngoài không tự cập nhật.
- Khi chưa thay đổi thông tin trên website, Quản trị viên chính dùng `ADMIN01`, mật khẩu tương ứng với `OWNER_PASSWORD_HASH` và mã từ khóa `OWNER_TOTP_SECRET` của tài khoản này.
- Trong **Tài khoản Quản trị**, đặt mật khẩu khi tạo tài khoản. Với nhân sự có nhãn **Cần cấp mật khẩu**, chọn **Sửa** và đặt mật khẩu trước khi đăng nhập. Để trống ô mật khẩu mới nếu muốn giữ mật khẩu hiện tại. Chọn **Tạo khóa TOTP**, chuyển riêng khóa cho đúng người nhận và lưu. Super Admin mới cần được Quản trị viên chính duyệt. Super Admin cấu hình qua môi trường dùng `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` và `ADMIN_TOTP_SECRET`.
- Chỉ Quản trị viên và Super Admin có thể quản lý tài khoản người tham gia và xem lịch của tất cả Mentor.

### Quy trình vận hành

| Nghiệp vụ | Luồng xử lý | Dữ liệu hoặc kết quả |
| --- | --- | --- |
| Ngày hội | Lưu bản nháp → xem trước → gửi duyệt → người khác duyệt → công bố. Quản trị viên có thể công bố trực tiếp khi đủ nội dung. Kết thúc chương trình dừng nhận đăng ký. | Khi gỡ ngày hội, suất đã cấp xuất hiện trong hồ sơ dưới trạng thái Đã hủy và mã check-in mất hiệu lực. |
| Điểm, khung giờ và đoàn | Tạo điểm và sức chứa → chia khung giờ theo cụm → đăng ký đoàn → duyệt đoàn → cấp suất. Có thể đóng cấp suất cho đoàn. | Mỗi tài khoản đang hoạt động có tối đa một suất tại mỗi điểm. Hệ thống hiển thị số suất đã cấp và kiểm tra sức chứa của điểm khi cấp suất. |
| Check-in và đánh giá | Mở chi tiết ngày hội để thêm khung giờ, nhập mã hoặc quét QR. Mục Đánh giá dùng để ghi trạng thái bài số và bài nghề. Mã của tài khoản đang bị khóa không dùng được. | Phiếu giấy chờ nhập được theo dõi riêng. Đủ hai bài hợp lệ sau check-in mới đáp ứng điều kiện lập hồ sơ năng lực. |
| Hồ sơ năng lực | Soạn nhận xét sau khi người tham gia hoàn thành hai bài. Ban điều hành có thể chuyển giao bản nháp cho Mentor đang hoạt động đúng phạm vi. | Người phát hành phải khác người soạn và người phụ trách. Nhật ký ghi người chuyển giao và hai người phụ trách trước, sau. |
| Hạng mục và hồ sơ dự thi | Ban tổ chức phân công giám khảo và có thể hủy phân công chưa có điểm. Hạng mục đã gỡ dừng xử lý điểm. | Khi đủ phiếu chấm, Ban tổ chức duyệt và công bố theo mã. Xếp hạng còn tạm thời khi đang nhận bài hoặc còn hồ sơ chưa được công bố. Suất chung kết được chọn theo thể lệ trong giới hạn số suất. |
| Ảnh bìa | Ảnh JPG, PNG và WebP tối đa 750 KB được giải mã, giới hạn 20 triệu điểm ảnh đầu vào và lưu lại dưới dạng WebP. | Lần tải ảnh hoặc thay ảnh cuộc thi tiếp theo sẽ dọn ảnh không còn được tham chiếu. Ảnh trong các phiên bản ngày hội được giữ để tra cứu. |
| Bài viết | Soạn văn bản có định dạng, chèn ảnh, tải ảnh bìa và gắn nhiều chuyên mục trước khi xuất bản. Quản trị viên có thể xuất bản trực tiếp theo quyền. | Trang `/tin-tuc` nhóm các bài đã xuất bản theo chuyên mục. Mỗi bài có trang đọc riêng. |
| Báo cáo | Chọn loại báo cáo để xem bảng và tải tệp CSV tương ứng với phạm vi được cấp. | Tỷ lệ hoàn thành được tính trên số đã check-in. Báo cáo hỗ trợ dùng mã tham gia và trạng thái hai bài. |

### Các cột của báo cáo CSV

| Loại | Cột CSV | Cách đọc |
| --- | --- | --- |
| Tổng hợp | Điểm, Ngày, Trường | Mỗi dòng đại diện một đoàn trường tại một điểm ngày hội. |
| Tổng hợp | Đã cấp suất, Đã check-in | Số suất đã cấp và số suất đã ghi nhận có mặt. |
| Tổng hợp | Đủ hai bài, Còn thiếu bài | Đếm trong số đã check-in. Còn thiếu bài bằng số đã check-in trừ số đã hoàn tất cả hai bài. |
| Tổng hợp | Tỷ lệ (%) | Số đủ hai bài chia cho số đã check-in, nhân 100. CSV để trống ô tỷ lệ khi số đã check-in bằng 0. |
| Tổng hợp | Hồ sơ đã trả | Số hồ sơ năng lực đã được phát hành. |
| Tổng hợp | Bài giấy đã nhập | Số bài đã hoàn tất từ nguồn phiếu giấy, cộng riêng bài số và bài nghề. |
| Hỗ trợ | Mã tham gia, Điểm, Trường, Bài số, Bài nghề | Mỗi dòng là một suất đã check-in còn thiếu ít nhất một bài. Tệp dùng mã tham gia để đối chiếu người cần hỗ trợ. |

## Gửi email

Đặt `APP_URL` thành URL HTTPS công khai của website. Đây là địa chỉ được dùng trong liên kết xác nhận.

| `MAIL_MODE` | Phương thức | Biến cần cấu hình | Cách kiểm tra |
| --- | --- | --- | --- |
| `preview` | Nodemailer tạo tệp `.eml` tại máy local | `APP_URL` là loopback và chạy `npm run dev` | Mở `/quyen-quan-tri-admin/thu-thu` bằng tài khoản Quản trị viên và dùng liên kết trong thư thử. |
| `smtp` | Chuyển tiếp SMTP qua Nodemailer | `SMTP_URL` (`smtp://` hoặc `smtps://`) và `MAIL_FROM` | Dùng thông tin máy chủ và người gửi của nhà cung cấp, rồi theo dõi thư xác nhận trong hộp thư thử nghiệm. |
| `brevo` | Brevo HTTPS API | `BREVO_API_KEY` và `MAIL_FROM` đã được xác minh | Kiểm tra nhật ký gửi giao dịch của Brevo và thư đến. |
| `resend` | Resend HTTPS API | `RESEND_API_KEY` và `RESEND_MAIL_FROM` hoặc `MAIL_FROM` thuộc miền gửi đã xác minh | Xác minh DNS của miền gửi, rồi kiểm tra sự kiện gửi và thư đến. Nếu đặt cả hai địa chỉ, ứng dụng ưu tiên `RESEND_MAIL_FROM`. |
| `mailjet` | Mailjet Send API v3.1 qua HTTPS | `MAILJET_API_KEY`, `MAILJET_SECRET_KEY` và `MAIL_FROM` đã xác minh trong Mailjet | Lấy hai khóa trong **Account Settings → SMTP and SEND API settings**, rồi kiểm tra email xác nhận trong hộp thư và nhật ký Mailjet. [Hướng dẫn Mailjet](https://documentation.mailjet.com/hc/en-us/articles/37251169295003--Quick-Start-with-Mailjet) |

Với Resend, cấu hình DNS trên miền gửi bạn quản lý. `APP_URL` có thể tiếp tục dùng địa chỉ Railway trong khi email được gửi từ miền riêng đã xác minh. [Miền gửi của Resend](https://resend.com/docs/dashboard/domains/introduction) · [Địa chỉ gửi của Brevo](https://developers.brevo.com/docs/getting-started-with-senders-and-domains)

SMTP, Brevo, Resend và Mailjet dùng chung chế độ dữ liệu gửi thật. Bản ghi tạo qua hộp thư thử thuộc chế độ `preview`. Người dùng đã thử đăng ký ở chế độ đó có thể gửi lại form sau khi bật gửi thật.

## Bảo mật và dữ liệu cá nhân

| Kiểm soát | Hành vi hiện tại |
| --- | --- |
| Đăng nhập Google | OpenID Connect Authorization Code với PKCE. TechFest kiểm tra chữ ký và các claim của ID token trước khi tạo phiên. |
| Phiên | Cookie phiên là `HttpOnly`, `SameSite=Lax` và có `Secure` khi origin dùng HTTPS. Phiên đăng nhập có thời hạn 8 giờ. SQLite lưu bản băm token. |
| Bảo vệ trang riêng | Đường dẫn quản trị, tài khoản và xác nhận email dùng `Cache-Control: private, no-store`. Cấu hình HTTPS bật thêm HSTS. |
| Truy cập dữ liệu | Server Actions và đường dẫn xuất báo cáo kiểm tra phiên, vai trò và phạm vi. Cổng công khai đọc chương trình và kết quả đã công bố. Nhật ký ghi các thao tác vận hành. |
| Xử lý dữ liệu | Phiên bản chấp thuận và thời điểm xác nhận được ghi trong `registration_consents`. Dữ liệu người tham gia, phản hồi, hồ sơ và tệp thư thử nằm trong môi trường vận hành tương ứng. |

## Triển khai trên Railway

1. Kết nối repository GitHub với dịch vụ Railway và chọn nhánh `master`. Dùng Node.js 24 trở lên và chạy `npm run build` khi build. [Lệnh build và start trên Railway](https://docs.railway.com/builds/build-and-start-commands)
2. Mặc định Railway dùng `npm start`. Nếu dịch vụ có **Start Command** tùy chỉnh, đặt giá trị thành `npm start`. Next.js lắng nghe trên `0.0.0.0` và dùng `PORT` do Railway cấp. Bật public networking và đặt `APP_URL` theo URL bên ngoài, ví dụ `https://nextgen-techfest.up.railway.app`. [Start Command](https://docs.railway.com/deployments/start-command) · [Public Networking](https://docs.railway.com/networking/public-networking)
3. Gắn volume có quyền ghi tại `/data` và đặt `DATABASE_PATH=/data/techfest.sqlite`. Ứng dụng tự tạo cấu trúc SQLite khi chạy. Nếu đã có dữ liệu, sao lưu trước khi thay đổi đường dẫn hoặc chuyển volume. [Volume trên Railway](https://docs.railway.com/volumes)

Để xem dữ liệu trực tiếp trong tab **Data**, thêm dịch vụ **Postgres** vào cùng môi trường và đặt `TECHFEST_DATABASE_URL` trên dịch vụ website. Khi kết nối lần đầu, ứng dụng sao lưu SQLite trên volume, nhập toàn bộ các bảng và kiểm tra số lượng bản ghi trong một giao dịch PostgreSQL. Đích phải là database PostgreSQL trống cho lần nhập đầu. Những lần sau ứng dụng đọc và ghi trực tiếp trên PostgreSQL. [PostgreSQL trên Railway](https://docs.railway.com/databases/postgresql) · [Tab Data](https://docs.railway.com/databases/database-view)
4. Đặt các biến `GOOGLE_*`, `OWNER_*` và cấu hình gửi thư mời trong **Variables**. Đăng ký redirect URI với origin của website công khai. Sau khi triển khai, thử đăng nhập Gmail từ trang chủ và kiểm tra cổng quản trị với `ADMIN01`, mật khẩu và mã TOTP.

### Giới hạn cổng quản trị theo IP

Trong **Variables** của dịch vụ website trên Railway, đặt `ADMIN_ALLOWED_IPS` thành danh sách IP công cộng hoặc dải CIDR được phép, phân tách bằng dấu phẩy. Ví dụ `203.0.113.10,198.51.100.0/24,2001:db8:1234::/48`. Thay các địa chỉ ví dụ bằng IP Internet của văn phòng hoặc VPN. Cổng quản trị production từ chối truy cập khi thiếu danh sách này. Xác thực bắt đầu và kết thúc đều kiểm tra IP.

Giới hạn áp dụng cho toàn bộ `/quyen-quan-tri-admin`, gồm các trang con, tải báo cáo và thao tác quản trị. Máy chủ trả `403` cho yêu cầu vào cổng từ IP ngoài danh sách, kể cả khi đã có phiên đăng nhập. Khi mở trang bằng trình duyệt, người dùng thấy thông báo IP bị từ chối và được chuyển đến `/dang-nhap` sau 5 giây. Người dùng từ IP được phép vẫn phải đăng nhập và có quyền tương ứng.

Cấu hình này đọc `X-Real-IP` do public HTTP edge của Railway ghi đè. Khi bật giới hạn, đưa toàn bộ lưu lượng công khai đến ứng dụng qua HTTP edge và giới hạn kết nối nội bộ đến ứng dụng cho các dịch vụ tin cậy. Sau khi triển khai, mở cổng từ cả một mạng được phép và một mạng ngoài danh sách để kiểm tra. [Thông tin về IP tại Railway Edge](https://docs.railway.com/networking/public-networking/specs-and-limits) · [Cách Railway xử lý header IP](https://station.railway.com/questions/express-trust-proxy-1-can-railway-in-66578809)

### Lệnh và kiểm tra sau triển khai

| Mục | Lệnh hoặc thao tác | Kết quả cần thấy |
| --- | --- | --- |
| Kiểm tra TypeScript | `npm run typecheck` | Lệnh hoàn tất thành công. |
| Kiểm tra mã nguồn | `npm run lint` | ESLint kiểm tra mã Next.js và TypeScript. |
| Kiểm thử nghiệp vụ | `npm test` | Vitest kiểm tra tài khoản, đăng ký chương trình, phân quyền và SQLite. CI chạy thêm kiểm thử nhập dữ liệu và migration trên PostgreSQL 17. |
| Kiểm thử trên trình duyệt | `npx playwright install chromium` (một lần), sau đó `npm run test:e2e` | Playwright kiểm tra SSO với nhà cung cấp mô phỏng, các đường dẫn cũ và giới hạn đăng nhập quản trị trên Chromium. |
| Build production | `npm run build` | Next.js hoàn tất build và liệt kê các route. |
| Chạy production trên máy | `npm start` sau khi build | Website lắng nghe trên `0.0.0.0`, cổng mặc định `3000`. |
| Website trên Railway | Kiểm tra URL HTTPS và mục Deployments | Trang chủ trả về đúng nội dung ứng với bản triển khai. |
| Phiên quản trị | Đăng nhập `/quyen-quan-tri-admin` với `ADMIN01`, mật khẩu và mã TOTP | Sau đăng nhập, các mục quản trị hiển thị đúng quyền. |
| Gửi thư thật | Gửi email mời cho một tài khoản Gmail thử | Sau khi đăng nhập với Google, tài khoản xuất hiện trong mục người tham gia. |
| SQLite và sao lưu | Kiểm tra `DATABASE_PATH`, volume và cơ chế sao lưu | Tệp dữ liệu nằm trên volume bền vững. Khi chuyển dữ liệu, sử dụng bản sao SQLite nhất quán hoặc sao lưu volume. |

## Cây thư mục

Cây dưới đây liệt kê đầy đủ các tệp được Git theo dõi trong repository.

```text
.
├── app/                                  # Trang, giao diện và Server Actions
│   ├── admin/
│   │   ├── bao-cao/
│   │   │   └── csv/
│   │   │       └── route.ts
│   │   ├── thu-thu/
│   │   │   └── page.tsx
│   │   ├── truong/
│   │   │   └── [id]/
│   │   │       └── page.tsx
│   │   ├── xem-truoc/
│   │   │   ├── [kind]/
│   │   │   │   └── [id]/
│   │   │   │       └── page.tsx
│   │   │   └── anh/
│   │   │       └── [id]/
│   │   │           └── route.ts
│   │   ├── admin-navigation.ts
│   │   ├── admin-workspace.tsx
│   │   ├── admin.css
│   │   ├── contest-directory.tsx
│   │   ├── integer-input.tsx
│   │   ├── layout.tsx
│   │   ├── operation-field-error.tsx
│   │   ├── operation-form.tsx
│   │   ├── operations-actions.ts
│   │   ├── page.tsx                      # Tổng quan và các mục quản trị
│   │   ├── panels.tsx
│   │   ├── participant-directory.tsx
│   │   ├── program-cover-input.tsx
│   │   ├── program-editor.tsx
│   │   ├── program-picker.tsx
│   │   ├── program-registration-editor.tsx
│   │   ├── program-time-input.tsx
│   │   ├── sign-in.tsx
│   │   └── staff-directory.tsx
│   ├── cong-truong/
│   │   └── page.tsx
│   ├── cuoc-thi/
│   │   ├── [slug]/
│   │   │   └── page.tsx
│   │   ├── ket-qua/
│   │   │   └── page.tsx
│   │   └── page.tsx                      # Danh sách hạng mục
│   ├── dang-ky-du-thi/
│   │   └── page.tsx
│   ├── dang-ky-ngay-hoi/
│   │   └── page.tsx                      # Tạo tài khoản người tham gia
│   ├── danh-gia/
│   │   └── page.tsx
│   ├── gioi-thieu/
│   │   └── page.tsx
│   ├── huong-dan/
│   │   └── page.tsx
│   ├── media-chuong-trinh/
│   │   └── [id]/
│   │       └── route.ts
│   ├── ngay-hoi/
│   │   ├── [id]/
│   │   │   ├── dang-ky/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx                  # Chi tiết ngày hội
│   │   └── page.tsx                      # Lịch ngày hội
│   ├── quyen-rieng-tu/
│   │   └── page.tsx
│   ├── tai-khoan/
│   │   ├── page.tsx                      # Đăng nhập, hồ sơ và QR
│   │   ├── profile.css
│   │   └── sign-in.tsx
│   ├── tin-tuc/
│   │   └── page.tsx
│   ├── xac-nhan-email/
│   │   ├── confirm-form.tsx
│   │   └── page.tsx
│   ├── access-context-fields.tsx
│   ├── account-auth-layout.tsx
│   ├── account-auth.css
│   ├── actions.ts                        # Tài khoản, đăng nhập và xác nhận email
│   ├── birth-date-fields.tsx
│   ├── contest-team-fields.tsx
│   ├── favicon.ico
│   ├── festival-home.css
│   ├── festival-identity.css
│   ├── festival-pages.css
│   ├── festival-ui.tsx
│   ├── festival.css
│   ├── home-banner.tsx
│   ├── home-contest-showcase.tsx
│   ├── layout.tsx
│   ├── page-arrival.css
│   ├── page.tsx                          # Trang chủ
│   ├── password-field.tsx
│   ├── program-details.tsx
│   ├── program-entry.tsx
│   ├── program-public.css
│   ├── program-public.tsx
│   ├── program-registration-action.ts
│   ├── program-registration-form.tsx
│   ├── program-updates.tsx
│   ├── registration-access.tsx
│   ├── registration-form.tsx
│   ├── scroll-effects.tsx
│   ├── site-footer.tsx
│   ├── site-header.tsx
│   ├── site-logo.tsx
│   └── styles.css
├── assets/
│   └── images/                           # Tệp logo nguồn
│       ├── logo-nextgen-techfest-br-black.png
│       └── nextgen-techfest-logo.png
├── lib/
│   ├── access-context.ts
│   ├── admin-operations.ts               # Nghiệp vụ vận hành và phân quyền
│   ├── festival.ts
│   ├── mail-preview.ts
│   ├── mail.ts                           # SMTP, HTTPS API và thư thử
│   ├── participant-access.ts
│   ├── password.ts
│   ├── program-editorial.ts              # Cấu hình nội dung và câu hỏi
│   ├── registration.ts                   # Quy tắc nhập liệu và xác nhận
│   ├── store.ts                          # SQLite, tài khoản và phiên đăng nhập
│   ├── team-registration.ts              # Thông tin đội và thành viên
│   └── totp.ts
├── public/
│   └── techfest/                         # Ảnh phục vụ trực tiếp trên website
│       ├── prototype/
│       │   ├── ai.webp
│       │   ├── drone.webp
│       │   ├── event.webp
│       │   ├── maker.webp
│       │   ├── robot.webp
│       │   └── team.webp
│       ├── techfest-stage-showcase.webp
│       ├── techfest-stage-workshop.webp
│       └── techfest-stage.webp
├── .env.example
├── .gitignore
├── next.config.ts
├── package-lock.json
├── package.json
├── README.md
└── tsconfig.json
```

## ERD của cơ sở dữ liệu SQLite

Các sơ đồ dùng tên bảng thật và hiển thị các cột chính. Đường nối biểu diễn khóa ngoại khai báo trong SQLite. `PK` là khóa chính, `FK` là khóa ngoại và `UK` là ràng buộc duy nhất. Xem định nghĩa đầy đủ trong [`lib/store.ts`](lib/store.ts) và [`lib/admin-operations.ts`](lib/admin-operations.ts).

### Tài khoản, đồng ý xử lý dữ liệu và phân quyền

```mermaid
erDiagram
    direction TB
    registrations ||..o{ registration_consents : "ghi nhận đồng ý"
    ops_staff ||..o{ ops_staff_sessions : "mở phiên"
    ops_staff ||--o| ops_super_admins : "cấu hình Super Admin"
    ops_zones ||..o{ ops_zone_sites : "gom điểm"
    ops_zones ||..o{ ops_zone_schools : "gom trường"

    registrations {
        text email PK
        text student_id
        text delivery_mode
        integer verified_at
    }
    registration_consents {
        integer id PK
        text email FK
        text policy_version
        integer consented_at
    }
    ops_staff {
        text id PK
        text username UK
        text role
        text scope
    }
    ops_zones {
        text id PK
        text label
        text kind
    }
    ops_zone_sites {
        text zone_id PK, FK
        text site_id PK, FK
    }
    ops_zone_schools {
        text zone_id PK, FK
        text school_id PK, FK
    }
    ops_staff_sessions {
        text token_hash PK
        text staff_id FK
        integer expires
    }
    ops_super_admins {
        text staff_id PK, FK
        integer approved_at
        text approved_by
    }
```

Ứng dụng đối chiếu `participant_sessions` với `registrations` bằng `email` và `delivery_mode`. `admin_sessions` lưu phiên của tài khoản quản trị cấu hình qua biến môi trường. `email_send_limits` lưu các giới hạn gửi email, xác nhận email và đăng nhập. `ops_totp` và `ops_audit` phục vụ xác thực hai lớp và nhật ký. `ops_locked_bootstrap_admins` và `ops_bootstrap_admin_overrides` lưu trạng thái của Super Admin cấu hình sẵn.

### Ngày hội, hạng mục và phản hồi đăng ký

```mermaid
erDiagram
    direction TB
    ops_sites ||--o{ ops_site_versions : "có phiên bản"
    ops_site_versions ||--o| ops_site_editorial : "có nội dung"
    ops_site_versions ||--o| ops_site_reviews : "có lượt duyệt"
    ops_sites ||--o| ops_removed_sites : "được gỡ"
    ops_tracks ||--o| ops_track_editorial : "có nội dung"
    ops_tracks ||--o| ops_track_approvals : "có thông tin duyệt"
    ops_sites |o..o| ops_program_endings : "kết thúc ngày hội"
    ops_tracks |o..o| ops_program_endings : "kết thúc hạng mục"
    ops_sites |o..o{ ops_program_registrations : "nhận đăng ký ngày hội"
    ops_tracks |o..o{ ops_program_registrations : "nhận đăng ký hạng mục"
    registrations ||..o{ ops_program_registrations : "gửi phản hồi"

    ops_sites {
        text id PK
        text day
        text status
    }
    ops_site_versions {
        text site_id PK, FK
        integer version PK
        integer published_at
    }
    ops_site_editorial {
        text site_id PK, FK
        integer version PK, FK
        text details
    }
    ops_site_reviews {
        text site_id PK, FK
        integer version PK, FK
        integer approved_at
    }
    ops_removed_sites {
        text site_id PK, FK
    }
    ops_tracks {
        text id PK
        text title UK
        integer quota
    }
    ops_track_editorial {
        text track_id PK, FK
        text details
        integer published_at
    }
    ops_track_approvals {
        text track_id PK, FK
        integer deadline
        integer approved_at
    }
    ops_program_endings {
        text site_id FK, UK
        text track_id FK, UK
        integer ended_at
    }
    ops_program_registrations {
        text site_id FK
        text track_id FK
        text email FK
        text answers
        integer submitted_at
        text registration_code UK
        text form_version
    }
    registrations {
        text email PK
    }
```

Mỗi dòng trong `ops_program_registrations` hoặc `ops_program_endings` thuộc đúng một ngày hội hoặc một hạng mục. Một email có tối đa một phản hồi cho mỗi chương trình. `ops_program_registrations.answers` chứa JSON câu trả lời và thông tin đội khi đăng ký theo đội. `form_version` ghi dấu vân tay của cấu hình biểu mẫu đã xác thực khi gửi. Phản hồi từ trước khi ghi phiên bản có giá trị NULL. `ops_program_images` lưu ảnh trong database, còn nội dung chương trình lưu tham chiếu ảnh.

### Trường, cấp suất, check-in và đánh giá

```mermaid
erDiagram
    direction TB
    ops_sites ||..o{ ops_slots : "chia khung giờ"
    ops_sites ||..o{ ops_groups : "tiếp nhận đoàn"
    ops_schools ||..o{ ops_groups : "đăng ký đoàn"
    ops_schools ||..o{ ops_school_members : "đối chiếu học sinh"
    registrations ||--o| ops_school_members : "thuộc trường"
    ops_groups ||--o| ops_group_details : "có đại diện"
    ops_groups ||..o{ ops_roster : "cấp suất"
    ops_sites ||..o{ ops_roster : "tổ chức check-in"
    registrations ||..o{ ops_roster : "nhận suất"
    ops_roster ||--o{ ops_progress : "ghi nhận đánh giá"
    ops_roster ||..o{ ops_progress_history : "lưu lịch sử"
    ops_progress_history ||--o| ops_career_paper_answers : "có phiếu giấy"
    ops_roster ||--o| ops_profiles : "có hồ sơ năng lực"

    ops_sites {
        text id PK
    }
    ops_slots {
        text id PK
        text site_id FK
        text team
    }
    ops_schools {
        text id PK
        text label UK
    }
    ops_school_members {
        text email PK, FK
        text school_id FK
    }
    ops_groups {
        text id PK
        text school_id FK
        text site_id FK
        text status
    }
    ops_group_details {
        text group_id PK, FK
        text contact_email
    }
    registrations {
        text email PK
    }
    ops_roster {
        text id PK
        text group_id FK
        text site_id FK
        text email FK
        text code UK
        integer checked_at
    }
    ops_progress {
        text member_id PK, FK
        text track PK
        text status
    }
    ops_progress_history {
        integer id PK
        text member_id FK
        integer recorded
    }
    ops_career_paper_answers {
        integer history_id PK, FK
        text answers
    }
    ops_profiles {
        text member_id PK, FK
        integer released
    }
```

`ops_banks` lưu bộ đề theo loại bài đánh giá và phiên bản. `ops_progress` lưu trạng thái hiện tại theo suất và loại bài, còn `ops_progress_history` lưu các lần ghi nhận.

### Hồ sơ dự thi, chấm điểm và duyệt tin

```mermaid
erDiagram
    direction TB
    ops_tracks ||..o{ ops_entries : "có hồ sơ dự thi"
    ops_entries ||--o{ ops_contest_submissions : "lưu phiên bản bài nộp"
    ops_entries ||--o{ ops_assignments : "phân công chấm"
    ops_assignments ||--o| ops_marks : "có điểm"
    ops_content ||--o| ops_content_reviewers : "chỉ định người duyệt"

    ops_tracks {
        text id PK
    }
    ops_entries {
        text id PK
        text track_id FK
        text alias UK
        text status
    }
    ops_contest_submissions {
        text entry_id PK, FK
        integer version PK
        text content
    }
    ops_assignments {
        text entry_id PK, FK
        text judge_id PK
    }
    ops_marks {
        text entry_id PK, FK
        text judge_id PK, FK
        integer score
    }
    ops_content {
        text id PK
        text status
        integer published_at
    }
    ops_content_reviewers {
        text content_id PK, FK
        text reviewer_id
    }
```

Luồng chấm điểm sử dụng hồ sơ `ops_entries` và mã dự thi `alias`. Ứng dụng xác thực giám khảo khi phân công và người duyệt khi chỉ định người duyệt tin.

## Từ điển dữ liệu

Bảng dưới đây liệt kê toàn bộ bảng do mã hiện tại khởi tạo trên cơ sở dữ liệu mới. Các cột trong khóa đã được liệt kê tại cột **Khóa và ràng buộc**. Những cột khác đi kèm kiểu dữ liệu SQLite.

`UK` trong bảng có thể áp dụng cho một cột hoặc một tổ hợp cột. `UK có điều kiện` chỉ áp dụng cho các dòng thỏa biểu thức của chỉ mục. Các khóa ngoại ghép được trình bày theo đúng thứ tự cột.

Schema được khởi tạo từ ứng dụng. `db()` tạo bảng tài khoản, cập nhật các cột tương thích khi mở SQLite và bật chế độ ghi WAL. Các bảng vận hành được tạo khi chức năng quản trị hoặc chương trình truy cập dữ liệu.

### Tài khoản, phiên và kiểm soát truy cập

| Bảng | Khóa và ràng buộc | Cột còn lại | Mục đích |
| --- | --- | --- | --- |
| `registrations` | PK `email`<br>UK `verification_hash`<br>UK có điều kiện `student_id, delivery_mode` | TEXT `first_name, last_name, birth_date, phone, password_hash, pending_password_hash, consent_version`<br>INTEGER `verification_expires_at, requested_at, verified_at, consented_at, locked_at` | Hồ sơ người tham gia, dữ liệu chờ xác nhận, bản băm mật khẩu và trạng thái khóa. Chỉ mục có điều kiện kiểm tra mã học sinh khác rỗng trong các hồ sơ đã xác nhận theo chế độ gửi. |
| `admin_sessions` | PK `token_hash` | INTEGER `expires_at`<br>TEXT `credential_version` | Phiên Quản trị viên và Super Admin cấu hình qua môi trường. `credential_version` gắn phiên với cấu hình thông tin đăng nhập. |
| `participant_sessions` | PK `token_hash` | TEXT `email, delivery_mode`<br>INTEGER `expires_at` | Phiên người tham gia. Ứng dụng đối chiếu `email` và `delivery_mode` với `registrations` khi xác thực. |
| `registration_consents` | PK `id`<br>FK `email` → `registrations(email)` | TEXT `delivery_mode, policy_version`<br>INTEGER `consented_at, confirmed_at` | Biên nhận chấp thuận theo phiên bản chính sách, kèm thời điểm đồng ý và thời điểm xác nhận. Khóa ngoại email có `ON DELETE CASCADE`. |
| `email_send_limits` | PK `limit_key, window_end` | INTEGER `attempts` | Bộ đếm theo khóa phạm vi và thời điểm kết thúc cửa sổ. Dùng cho gửi thư, xác nhận email và đăng nhập. |
| `ops_staff` | PK `id`<br>UK `username` | TEXT `label, password_hash, role, scope`<br>INTEGER `active` | Tài khoản do quản trị tạo, gồm vai trò, phạm vi điểm hoặc trường và trạng thái hoạt động. |
| `ops_zones` | PK `id`<br>UK có điều kiện `label, kind` | TEXT `label, kind` | Phạm vi do Quản trị viên tạo, thuộc loại điểm hoặc trường. |
| `ops_zone_sites` | PK `zone_id, site_id`<br>FK `zone_id` → `ops_zones(id)`<br>FK `site_id` → `ops_sites(id)` | — | Các điểm thuộc Zone loại điểm. |
| `ops_zone_schools` | PK `zone_id, school_id`<br>FK `zone_id` → `ops_zones(id)`<br>FK `school_id` → `ops_schools(id)` | — | Các trường thuộc Zone loại trường. |
| `ops_staff_sessions` | PK `token_hash`<br>FK `staff_id` → `ops_staff(id)` | INTEGER `expires` | Phiên của nhân sự có tài khoản trong SQLite. Chứa bản băm token và thời điểm hết hạn. |
| `ops_super_admins` | PK `staff_id`<br>FK `staff_id` → `ops_staff(id)` | TEXT `totp_secret, approved_by`<br>INTEGER `approved_at` | Cấu hình TOTP và trạng thái phê duyệt của Super Admin tạo trong giao diện. |
| `ops_locked_bootstrap_admins` | PK `username` | — | Đánh dấu khóa Super Admin lấy tên đăng nhập từ biến môi trường. Tên được đối chiếu không phân biệt hoa thường. |
| `ops_bootstrap_admin_overrides` | PK `username` | TEXT `label`<br>INTEGER `deleted` | Lưu tên hiển thị tùy chỉnh hoặc dấu gỡ cho Super Admin cấu hình qua môi trường. |
| `ops_totp` | PK `account` | INTEGER `tick` | Lưu chu kỳ TOTP đã sử dụng gần nhất theo tài khoản để từ chối mã dùng lại. |
| `ops_audit` | PK `id` | INTEGER `recorded`<br>TEXT `actor, role, action, target` | Nhật ký hành động với thời điểm, tác nhân, vai trò và bản ghi đích. Mức hiển thị phụ thuộc quyền của người xem. |

### Chương trình và phản hồi

| Bảng | Khóa và ràng buộc | Cột còn lại | Mục đích |
| --- | --- | --- | --- |
| `ops_sites` | PK `id` | TEXT `label, venue, day, status`<br>INTEGER `capacity` | Bản ghi gốc của điểm ngày hội. Sức chứa phải lớn hơn 0, trạng thái gồm `draft` và `published`. |
| `ops_site_versions` | PK `site_id, version`<br>FK `site_id` → `ops_sites(id)` | TEXT `label, venue, day, author, published_by`<br>INTEGER `capacity, saved_at, published_at` | Các phiên bản ngày hội theo cặp điểm và số phiên bản. Lưu thông tin điểm tại lúc soạn và dấu thời gian xuất bản. |
| `ops_site_editorial` | PK `site_id, version`<br>FK `site_id, version` → `ops_site_versions(site_id, version)` | TEXT `details` | Nội dung, lịch, ảnh và cấu hình đăng ký của một phiên bản ngày hội trong cột JSON `details`. |
| `ops_site_reviews` | PK `site_id, version`<br>FK `site_id, version` → `ops_site_versions(site_id, version)` | TEXT `submitted_by, approved_by`<br>INTEGER `submitted_at, approved_at` | Thông tin gửi duyệt và duyệt theo phiên bản. SQLite kiểm tra người duyệt khác người gửi. |
| `ops_tracks` | PK `id`<br>UK `title` | TEXT `rules`<br>INTEGER `quota` | Thông tin gốc của hạng mục dự thi. Tên hạng mục duy nhất và số suất chung kết từ 0 trở lên. |
| `ops_track_approvals` | PK `track_id`<br>FK `track_id` → `ops_tracks(id)` | TEXT `author, approved_by`<br>INTEGER `deadline, approved_at` | Người soạn, hạn nộp và lần duyệt thể lệ của mỗi hạng mục. |
| `ops_track_editorial` | PK `track_id`<br>FK `track_id` → `ops_tracks(id)` | TEXT `details`<br>INTEGER `published_at` | JSON thể lệ chi tiết, hình thức dự thi, lịch và biểu mẫu. `published_at` đánh dấu lần công bố. |
| `ops_program_images` | PK `id` | TEXT `mime`<br>BLOB `content` | Tệp ảnh bìa lưu dưới dạng BLOB cùng MIME. Nội dung của chương trình lưu tham chiếu tới ảnh. |
| `ops_program_endings` | FK `track_id` → `ops_tracks(id)`<br>FK `site_id` → `ops_sites(id)`<br>UK `site_id`<br>UK `track_id` | INTEGER `ended_at` | Mỗi dòng đánh dấu ngày hội hoặc hạng mục đã kết thúc. Mỗi chương trình có tối đa một mốc kết thúc. |
| `ops_removed_sites` | PK `site_id`<br>FK `site_id` → `ops_sites(id)` | — | Đánh dấu ngày hội đã bị gỡ. Danh sách ngày hội đã công bố loại các bản ghi được đánh dấu. |
| `ops_program_registrations` | FK `email` → `registrations(email)`<br>FK `track_id` → `ops_tracks(id)`<br>FK `site_id` → `ops_sites(id)`<br>UK `site_id, email`<br>UK `track_id, email`<br>UK `registration_code` | TEXT `participant_name, answers, registration_code, form_version`<br>INTEGER `submitted_at` | Phản hồi biểu mẫu nội bộ, gắn với một ngày hội hoặc một hạng mục. JSON `answers` lưu cặp nhãn và giá trị, gồm thông tin đội nếu có. Khóa ngoại email có `ON DELETE CASCADE`. |

### Đoàn trường, check-in và đánh giá

| Bảng | Khóa và ràng buộc | Cột còn lại | Mục đích |
| --- | --- | --- | --- |
| `ops_slots` | PK `id`<br>FK `site_id` → `ops_sites(id)`<br>UK `site_id, team, starts` | TEXT `ends`<br>INTEGER `capacity` | Khung giờ, cụm và sức chứa ở một điểm. Ứng dụng kiểm tra thứ tự giờ và các khung trùng nhau trong cùng cụm. |
| `ops_schools` | PK `id`<br>UK `label` | — | Danh mục trường. Tên trường duy nhất không phân biệt hoa thường. |
| `ops_school_members` | PK `email`<br>FK `school_id` → `ops_schools(id)`<br>FK `email` → `registrations(email)` | — | Ánh xạ tài khoản người tham gia đã đối chiếu sang một trường. |
| `ops_groups` | PK `id`<br>FK `school_id` → `ops_schools(id)`<br>FK `site_id` → `ops_sites(id)`<br>UK `site_id, school_id` | INTEGER `expected`<br>TEXT `status` | Đoàn trường tại một điểm. Cột `expected` được giữ để tương thích với dữ liệu cũ. Trạng thái gồm `pending` và `approved`. Mỗi cặp điểm và trường chỉ có một đoàn. |
| `ops_group_details` | PK `group_id`<br>FK `group_id` → `ops_groups(id)` | TEXT `contact_name, contact_email, contact_phone`<br>INTEGER `closed_at` | Thông tin liên hệ đại diện và thời điểm đóng cấp suất của đoàn. |
| `ops_roster` | PK `id`<br>FK `email` → `registrations(email)`<br>FK `site_id` → `ops_sites(id)`<br>FK `group_id` → `ops_groups(id)`<br>UK `code`<br>UK `site_id, email` | INTEGER `checked_at` | Suất được cấp cho tài khoản, mã dùng cho QR và thời điểm check-in. Mỗi tài khoản có tối đa một suất tại mỗi điểm. |
| `ops_progress` | PK `member_id, track`<br>FK `member_id` → `ops_roster(id)` | TEXT `status, source`<br>INTEGER `score` | Trạng thái hiện tại của bài số hoặc bài nghề theo suất. Lưu trạng thái chờ phiếu giấy hoặc đã xong và điểm nếu có. |
| `ops_progress_history` | PK `id`<br>FK `member_id` → `ops_roster(id)` | TEXT `track, status, source, actor`<br>INTEGER `score, recorded` | Lịch sử từng lần ghi nhận đánh giá, kèm điểm, người ghi và thời điểm. |
| `ops_career_paper_answers` | PK `history_id`<br>FK `history_id` → `ops_progress_history(id)` | TEXT `answers` | Câu trả lời JSON của bài nghề nhập từ phiếu giấy, gắn với một lần ghi nhận. |
| `ops_banks` | PK `id`<br>UK `track, version` | TEXT `title, questions, author, status` | Bộ đề bài số hoặc bài nghề theo phiên bản và trạng thái duyệt. |
| `ops_profiles` | PK `member_id`<br>FK `member_id` → `ops_roster(id)` | TEXT `summary, author`<br>INTEGER `released` | Nhận xét hồ sơ năng lực theo suất. `released` là thời điểm phát hành cho người tham gia. |
| `ops_profile_editors` | PK `member_id`<br>FK `member_id` → `ops_profiles(member_id)` | TEXT `editor_id` | Người phụ trách hiện tại nếu bản nháp đã được chuyển giao. |

### Hồ sơ dự thi, điểm và nội dung

| Bảng | Khóa và ràng buộc | Cột còn lại | Mục đích |
| --- | --- | --- | --- |
| `ops_entries` | PK `id`<br>FK `track_id` → `ops_tracks(id)`<br>UK `alias` | TEXT `label, submission, status`<br>INTEGER `result, finalist` | Hồ sơ dự thi theo hạng mục, mã công khai, nội dung hiện tại, trạng thái xét duyệt, điểm tổng hợp và cờ vào chung kết. |
| `ops_contest_submissions` | PK `entry_id, version`<br>FK `entry_id` → `ops_entries(id)` | TEXT `content, author`<br>INTEGER `recorded` | Lịch sử các phiên bản bài nộp của một hồ sơ dự thi. |
| `ops_assignments` | PK `entry_id, judge_id`<br>FK `entry_id` → `ops_entries(id)` | — | Cặp hồ sơ và người chấm. Ứng dụng kiểm tra tài khoản giám khảo khi phân công. |
| `ops_marks` | PK `entry_id, judge_id`<br>FK `entry_id, judge_id` → `ops_assignments(entry_id, judge_id)` | INTEGER `score` | Điểm 0–100 của một phân công. Khóa ngoại kép buộc điểm gắn với đúng cặp hồ sơ và giám khảo. |
| `ops_content` | PK `id` | TEXT `title, body, author, status`<br>INTEGER `published_at` | Tin hoặc thông báo, gồm người soạn, nội dung, trạng thái và thời điểm xuất bản. |
| `ops_content_reviewers` | PK `content_id`<br>FK `content_id` → `ops_content(id)` | TEXT `reviewer_id` | Người được chỉ định duyệt tin. Có tối đa một người duyệt được chỉ định cho mỗi tin. |

### Lưu trữ

SQLite mặc định lưu tại `.data/techfest.sqlite`. `.gitignore` loại trừ cơ sở dữ liệu, thư thử và `.env.local`. Dùng `.env.example` làm mẫu cho tên biến và lưu mọi khóa, mật khẩu cùng bí mật TOTP ở cấu hình riêng của từng môi trường.

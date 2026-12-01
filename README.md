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

    ## Cây thư mục

    Cây dưới đây liệt kê các đường dẫn chính trong repository.

    ```text
    .
    ├── app/                                # Trang, giao diện và Server Actions
    │   ├── layout.tsx
    │   ├── page.tsx                        # Trang chủ
    │   ├── actions.ts                      # Tài khoản, đăng nhập và xác nhận email
    │   ├── admin/
    │   │   ├── page.tsx                    # Tổng quan và các mục quản trị
    │   │   ├── panels.tsx
    │   │   ├── operations-actions.ts
    │   │   ├── program-registration-editor.tsx
    │   │   ├── bao-cao/csv/route.ts
    │   │   ├── thu-thu/page.tsx
    │   │   ├── truong/[id]/page.tsx
    │   │   └── xem-truoc/
    │   │       ├── [kind]/[id]/page.tsx
    │   │       └── anh/[id]/route.ts
    │   ├── ngay-hoi/
    │   │   ├── page.tsx                    # Lịch ngày hội
    │   │   └── [id]/
    │   │       ├── page.tsx                # Chi tiết ngày hội
    │   │       └── dang-ky/page.tsx
    │   ├── cuoc-thi/
    │   │   ├── page.tsx                    # Danh sách hạng mục
    │   │   ├── [slug]/page.tsx
    │   │   └── ket-qua/page.tsx
    │   ├── dang-ky-du-thi/page.tsx
    │   ├── dang-ky-ngay-hoi/page.tsx        # Tạo tài khoản người tham gia
    │   ├── tai-khoan/page.tsx              # Đăng nhập, hồ sơ và QR
    │   ├── xac-nhan-email/page.tsx
    │   ├── cong-truong/page.tsx
    │   ├── danh-gia/page.tsx
    │   ├── gioi-thieu/page.tsx
    │   ├── huong-dan/page.tsx
    │   ├── media-chuong-trinh/[id]/route.ts
    │   ├── quyen-rieng-tu/page.tsx
    │   ├── tin-tuc/page.tsx
    │   ├── program-details.tsx
    │   ├── program-registration-action.ts
    │   ├── program-registration-form.tsx
    │   └── contest-team-fields.tsx
    ├── lib/
    │   ├── store.ts                        # SQLite, tài khoản và phiên đăng nhập
    │   ├── admin-operations.ts             # Nghiệp vụ vận hành và phân quyền
    │   ├── registration.ts                 # Quy tắc nhập liệu và xác nhận
    │   ├── program-editorial.ts            # Cấu hình nội dung và câu hỏi
    │   ├── team-registration.ts            # Thông tin đội và thành viên
    │   ├── mail.ts                         # SMTP, HTTPS API và thư thử
    │   ├── mail-preview.ts
    │   ├── access-context.ts
    │   ├── participant-access.ts
    │   ├── festival.ts
    │   ├── password.ts
    │   └── totp.ts
    ├── assets/images/                      # Tệp logo nguồn
    ├── public/techfest/                    # Ảnh phục vụ trực tiếp trên website
    ├── .env.example
    ├── .gitignore
    ├── next.config.ts
    ├── package-lock.json
    ├── package.json
    ├── tsconfig.json
    └── README.md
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

    Ứng dụng đối chiếu `participant_sessions` với `registrations` bằng `email` và `delivery_mode`. `admin_sessions` lưu phiên của tài khoản quản trị cấu hình qua biến môi trường. Các bảng `admin_login_limits`, `email_send_limits`, `ops_totp` và `ops_audit` phục vụ giới hạn thao tác, xác thực hai lớp và nhật ký. `ops_locked_bootstrap_admins` và `ops_bootstrap_admin_overrides` lưu trạng thái của Super Admin cấu hình sẵn.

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
        }
        registrations {
            text email PK
        }
    ```

    Mỗi dòng trong `ops_program_registrations` hoặc `ops_program_endings` thuộc đúng một ngày hội hoặc một hạng mục. Một email có tối đa một phản hồi cho mỗi chương trình. `ops_program_registrations.answers` chứa JSON câu trả lời và thông tin đội khi đăng ký theo đội. `ops_program_images` lưu ảnh trong SQLite, còn nội dung chương trình lưu tham chiếu ảnh.

    ### Trường, cấp suất, check-in và đánh giá

    ```mermaid
    erDiagram
        direction TB
        ops_sites ||..o{ ops_slots : "chia khung giờ"
        ops_sites ||..o{ ops_groups : "tiếp nhận đoàn"
        ops_schools ||..o{ ops_groups : "đăng ký đoàn"
        ops_schools ||..o{ ops_school_members : "đối chiếu học sinh"
        registrations ||--o| ops_school_members : "thuộc trường"
        ops_groups ||--o| ops_group_details : "có đầu mối"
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

    ### Lưu trữ

    SQLite mặc định lưu tại `.data/techfest.sqlite`. `.gitignore` loại trừ cơ sở dữ liệu, thư thử và `.env.local`. Dùng `.env.example` làm mẫu cho tên biến và lưu mọi khóa, mật khẩu cùng bí mật TOTP ở cấu hình riêng của từng môi trường.

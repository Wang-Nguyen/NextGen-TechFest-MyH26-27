# Rà soát phân quyền NextGen TechFest 2027

## Phát hiện và xử lý

- Menu, đường dẫn trực tiếp và quyền xuất dữ liệu chưa nhất quán. Đã bổ sung kiểm tra tại trang, thao tác máy chủ và báo cáo, giới hạn dữ liệu theo phạm vi. Trang quản trị bị cấm trả 403. Một số tuyến tệp có thể trả 404 hoặc chuyển hướng đăng nhập.
- Quyền cũ có thể còn hiệu lực khi đổi nhiệm vụ. Đã thu hồi phiên khi đổi quyền, gỡ phân công quản lý cũ khi đổi vai trò hoặc phạm vi và ghi nhận thay đổi. Bảo vệ tài khoản cấp cao và Super Admin cuối cùng.
- Đã tách quyền soạn và duyệt bài, khóa điểm đã nộp, giới hạn giám khảo theo bài được giao và giới hạn kết quả của trường trước khi công bố.
- Đã giới hạn danh sách người nhận việc ở nhân sự hoạt động. Người tham gia chỉ trình QR cá nhân cho ban tổ chức.

## Ma trận mặc định và kết quả Chrome

Quản trị viên đứng đầu theo xác nhận của chủ dự án. Cột kiểm thử ghi kết quả kiểm tra đăng nhập, điều hướng và quyền tải CSV tổng hợp. Quyền có trong ma trận còn phụ thuộc phạm vi và phân công thực tế.

| Vai trò | Phạm vi chính | CSV tổng hợp | Chrome |
|---|---|---|---|
| Quản trị viên | Toàn hệ thống, sửa ma trận và quản lý Super Admin | Có | Đạt |
| Super Admin | Toàn hệ thống, chỉ đọc ma trận, không quản lý cấp trên | Có | Đạt |
| Điều hành | Chương trình, trường, đánh giá, điểm danh, soạn bài | Có | Đạt |
| Điều phối | Chương trình và đoàn trong phạm vi, điểm danh | Có | Đạt |
| Check-in | Điểm danh tại điểm phụ trách | Không | Đạt |
| Đại diện trường | Đoàn và kết quả đã công bố của trường | Có | Đạt |
| Mentor | Hoạt động, tiến độ và lịch tư vấn được giao | Không | Đạt |
| Giám khảo | Bài được giao, lưu nháp và nộp điểm | Không | Đạt |
| Biên tập viên | Bài, tệp và báo cáo cá nhân | Không | Đạt |
| Người duyệt | Duyệt, trả và xuất bản bài của người khác | Không | Đạt |
| Kiểm toán | Đọc báo cáo tổng hợp | Có | Đạt |

Ma trận chi tiết dưới đây phản ánh quyền mặc định trong lib/access-policy.ts. Dấu ✓ thể hiện đủ điều kiện trước khi xét giới hạn cụ thể của thao tác và dữ liệu.

| Quyền | administrator | super | operations | coordinator | checkin | school | mentor | judge | editor | approver | auditor |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Báo cáo tổng hợp và xuất CSV | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – | ✓ |
| Soạn bài, gửi duyệt và quản lý tệp riêng | ✓ | ✓ | ✓ | – | – | – | – | – | ✓ | – | – |
| Duyệt, trả và xuất bản tin | ✓ | ✓ | – | – | – | – | – | – | – | ✓ | – |
| Điểm danh tại điểm phụ trách | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – |
| Ghi nhận bài đánh giá | ✓ | ✓ | ✓ | – | – | – | ✓ | – | – | – | – |
| Chấm bài dự thi được giao | ✓ | ✓ | – | – | – | – | – | ✓ | – | – | – |
| Quản lý lịch Mentor cá nhân | ✓ | ✓ | – | – | – | – | ✓ | – | – | – | – |
| Nhận và xử lý công việc được giao | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| Giao và duyệt việc theo chương trình | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| Quản lý chương trình | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – |
| Quản lý đoàn trường | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – | – |
| Xem đánh giá theo phạm vi | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | – | – |
| Quản lý hoặc xem bài thi được giao | ✓ | ✓ | ✓ | – | – | – | – | ✓ | – | – | – |
| Nhật ký hệ thống | ✓ | ✓ | – | – | – | – | – | – | – | – | – |
| Tài khoản và phân quyền | ✓ | ✓ | – | – | – | – | – | – | – | – | – |

## Tuyến có kiểm tra quyền

Các tuyến quản trị dưới đây sử dụng kiểm tra phiên và quyền theo nghiệp vụ. Kiểm tra thao tác ghi nằm cả trong Server Actions, gồm operations-actions.ts. Hai tuyến cron dùng mã bí mật riêng. Danh sách này là phạm vi rà soát mã, chưa kiểm thử độc lập mọi tổ hợp vai trò và tuyến.

- `/api/cron/operations`
- `/api/cron/program-reminders`
- `/quyen-quan-tri-admin/bai-danh-gia/[id]/tai-ve`
- `/quyen-quan-tri-admin/bao-cao/csv`
- `/quyen-quan-tri-admin/chuong-trinh/[kind]/[id]/phan-hoi/xlsx`
- `/quyen-quan-tri-admin/danh-gia-truc-tuyen/excel`
- `/quyen-quan-tri-admin/doan-qr`
- `/quyen-quan-tri-admin/mau-excel/[kind]`
- `/quyen-quan-tri-admin/media-bai-viet/[id]`
- `/quyen-quan-tri-admin/media-bai-viet/noi-dung/[id]`
- `/quyen-quan-tri-admin/media-bai-viet/tep/[id]`
- `/quyen-quan-tri-admin/mentor/[id]/anh`
- `/quyen-quan-tri-admin/mentor/xlsx`
- `/quyen-quan-tri-admin/trai-nghiem/anh/[id]`
- `/quyen-quan-tri-admin/trai-nghiem/xlsx`
- `/quyen-quan-tri-admin/xem-truoc/anh/[id]`

## Dữ liệu và vận hành

Schema SQLite và migration PostgreSQL bổ sung ops_role_restrictions, ops_staff_changes, ops_judge_reviews cùng dữ liệu phân công, xác minh điện thoại và lịch hẹn. Sao lưu trước khi thay đổi dữ liệu. Kiểm tra nhật ký page.denied, permission.denied và operation.rejected.

## Kết quả và giới hạn

- Build production, TypeScript và lint đạt. Còn hai cảnh báo ảnh ở festival-ui.tsx và program-public.tsx. Bộ kiểm thử tự động với PostgreSQL đạt 148/148. Bốn ca Chrome chọn lọc đạt, gồm kiểm tra truy cập trực tiếp trang nhân sự, tải CSV và giao diện 390, 768, 1366 px.
- Mỗi tài khoản có một vai trò. Chín nhóm quyền có thể thu hồi và cấp lại trong giới hạn vai trò. Chưa có cấu hình riêng cho từng thao tác tạo, đọc, sửa, xóa hoặc mọi vòng thi. Chấm điểm dùng thang 100 và nhận xét.
- Chưa nghiệm thu toàn bộ trên production, chưa thử SMS thật. Cần kiểm tra ba biến TWILIO trong .env.example trên Railway và hai secret TECHFEST_APP_URL, CRON_SECRET cho lịch chạy GitHub. CRON_SECRET phải khớp với máy chủ.

## Kiểm tra thủ công và khôi phục

1. Trên môi trường thử, đăng nhập từng vai trò. Mở /quyen-quan-tri-admin?m=staff và thử tải báo cáo theo bảng. Kiểm tra cả URL trực tiếp.
2. Tạo hai trường và hai chương trình. Giao việc riêng, kiểm tra chéo danh sách, tải tệp và thao tác duyệt. Thử tự duyệt bài và sửa điểm đã nộp. Các thao tác vượt quyền phải bị từ chối.
3. Thu hồi một quyền, kiểm tra phiên cũ, đăng nhập lại và đối chiếu nhật ký. Khôi phục quyền và kiểm tra lại.
4. Khi cần rollback, tạm dừng ghi và lịch chạy, sao lưu dữ liệu hiện tại, chọn bản Railway thành công trước thay đổi trên cả hai dịch vụ. Dùng git revert cho commit triển khai và đẩy lên master. Giữ bảng bổ sung. Chỉ phục hồi bản sao dữ liệu sau khi đối chiếu các phát sinh mới. Kiểm tra quyền, phiên và đăng nhập trước khi mở lại.

## Tệp thay đổi

- .env.example
- .github/workflows/ci.yml
- .github/workflows/operations.yml
- app/actions.ts
- app/api/cron/operations/route.ts
- app/auth/google/callback/route.ts
- app/cong-truong/page.tsx
- app/cuoc-thi/[slug]/page.tsx
- app/cuoc-thi/page.tsx
- app/dang-nhap/page.tsx
- app/danh-gia/page.tsx
- app/dat-lich/booking.css
- app/dat-lich/page.tsx
- app/festival-home.css
- app/festival.css
- app/forbidden.tsx
- app/gioi-thieu/page.tsx
- app/home-banner.tsx
- app/huong-dan/page.tsx
- app/layout.tsx
- app/ngay-hoi/[id]/page.tsx
- app/ngay-hoi/page.tsx
- app/page.tsx
- app/public-analytics.tsx
- app/quyen-quan-tri-admin/admin.css
- app/quyen-quan-tri-admin/bao-cao/csv/route.ts
- app/quyen-quan-tri-admin/danh-gia-truc-tuyen/[id]/page.tsx
- app/quyen-quan-tri-admin/doan-qr/route.ts
- app/quyen-quan-tri-admin/enrolment-import-form.tsx
- app/quyen-quan-tri-admin/mentor/access.ts
- app/quyen-quan-tri-admin/mentor/lich-hen/page.tsx
- app/quyen-quan-tri-admin/mentor/management.tsx
- app/quyen-quan-tri-admin/mentor/slot-fields.tsx
- app/quyen-quan-tri-admin/operations-actions.ts
- app/quyen-quan-tri-admin/page.tsx
- app/quyen-quan-tri-admin/panels.tsx
- app/quyen-quan-tri-admin/permission-matrix.tsx
- app/quyen-quan-tri-admin/program-work.tsx
- app/quyen-quan-tri-admin/site-settings.tsx
- app/quyen-quan-tri-admin/staff-directory.tsx
- app/robots.ts
- app/site-footer.tsx
- app/site-header.tsx
- app/sitemap.ts
- app/tai-khoan/chinh-sua/page.tsx
- app/tai-khoan/image-permission.tsx
- app/tai-khoan/page.tsx
- app/tai-khoan/profile-actions.ts
- app/tai-khoan/profile-forms.tsx
- app/tai-khoan/profile.css
- app/tin-tuc/[id]/page.tsx
- app/tin-tuc/page.tsx
- app/trung-tam-tai-nguyen/page.tsx
- docs/nghiem-thu-techfest.md
- docs/phan-quyen-2027.md
- lib/access-policy.ts
- lib/account-schema.cjs
- lib/admin-operations.ts
- lib/admin-reports.ts
- lib/assessment-store.ts
- lib/booking-mail.ts
- lib/booking-schema.cjs
- lib/booking.ts
- lib/event-reports.ts
- lib/mentor-workbook.ts
- lib/participant-access.ts
- lib/participant-profile.ts
- lib/phone-verification.ts
- lib/postgres-migration.cjs
- lib/public-seo.ts
- lib/site-options.ts
- next.config.ts
- playwright.config.ts
- tests/e2e/microsoft-provider.mjs
- tests/e2e/public-smoke.spec.ts
- tests/e2e/registration.spec.ts
- tests/fixtures/blue.webm
- tests/unit/access-policy.test.ts
- tests/unit/admin-operations.test.ts
- tests/unit/booking.test.ts
- tests/unit/database-migrations.test.ts
- tests/unit/operations-cron.test.ts
- tests/unit/phone-verification.test.ts

# Tiến độ kiểm định

## Baseline

- Git `master` tại `19315f4`; working tree sạch khi tiếp nhận.
- Node.js `24.16.0`, npm `11.13.0`. Đã đối chiếu bản cài và lockfile cho Next `16.4.6`, React `19.3.1`, pg `8.23.1`, Vitest `5.1.2`, Playwright `1.65.2`, ESLint `10.16.0`, Tiptap `3.35.2`, Sharp `0.35.5`, Nodemailer `10.6.1`, JOSE `6.3.1`, qrcode `1.5.4`, jsQR `1.4.0`, TypeScript `5.9.3`.
- Typecheck PASS. ESLint PASS, có hai cảnh báo ảnh HTML sẵn có tại `festival-ui.tsx` và `program-public.tsx`. Vitest PASS, 50/50.
- Baseline E2E báo cả 8 ca đạt. Production build thành công.

## Đã thực hiện

- Đối chiếu 44 route và 12 chuyển hướng. Kiểm tra 14 trang công khai, 4 chuyển hướng và hai màn hình ở độ rộng 360 đến 1920 px.
- Sửa migration SQLite và PostgreSQL, ghi phiên bản biểu mẫu nội bộ cùng phản hồi mới. Đã nhập 59 bảng SQLite tổng hợp sang PostgreSQL 17.12, kiểm tra rollback khi migration bị ngắt, hai lần khởi tạo đồng thời, sửa schema v14, sắp xếp và truy vấn hồ sơ.
- Chạy lại typecheck, lint, production build và 73 bài Vitest với PostgreSQL thử nghiệm. Cài sạch từ lockfile trong thư mục cô lập. CI được bổ sung PostgreSQL 17.
- Playwright chạy lại đủ 10 ca và thoát thành công. Bộ cuối chạy với Chromium, SQLite và OIDC mô phỏng, dùng tiến trình Next dev được mở riêng để quản lý thời gian đóng trên Windows.
- Production build local trả 200 cho sáu trang trong Chromium và 1.540 request ở năm mức tải đọc. Rà soát file thay đổi giữ nguyên `app/`, `public/` và `assets/`.

## Còn mở

- Luồng hiện tại dùng Google OIDC cho người tham gia và Microsoft 365 OIDC cho quản trị. Chưa có bước nhập TOTP trong các luồng hoạt động. Việc thêm bước này cần quyết định về luồng và cấp khóa tương thích với yêu cầu giữ nguyên UI/UX.
- Kiểm thử staging cho nhà cung cấp thật và Railway Edge, quyền ghi theo từng vai trò, các chuỗi B–F đầy đủ và tải ghi vẫn cần hoàn tất.

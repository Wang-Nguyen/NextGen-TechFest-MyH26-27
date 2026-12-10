# Kiểm tra và kết quả

| Hạng mục | Môi trường | Kết quả |
| --- | --- | --- |
| Cài dependencies từ lockfile | Thư mục cô lập dùng cache npm | PASS, 344 packages |
| TypeScript | Node 24.16.0 | PASS |
| ESLint | Node 24.16.0 | 0 errors, 2 warnings |
| Vitest | Windows, SQLite tạm và PostgreSQL 17.12 loopback | 73 PASS, 0 FAIL, 0 SKIP |
| Build | Next.js, cấu hình DB SQLite cô lập | PASS |
| Playwright baseline | Chromium, SQLite tạm, OIDC mô phỏng | 8 ca báo PASS trong luồng output |
| Playwright cuối | Chromium, SQLite tạm, OIDC mô phỏng | 10 PASS, 0 FAIL, 0 SKIP |
| SQLite legacy | Khởi động lại sau fixture có schema cũ | PASS |
| PostgreSQL | DB trống, SQLite tổng hợp, gián đoạn và hai migration đồng thời, schema v14 | PASS |
| Quyền vào module | 11 vai trò, kiểm tra trực tiếp policy | 11 PASS |
| IP quản trị | IPv4, IPv6, CIDR, cấu hình trống và IP thiếu | 9 PASS |
| Dependencies production | npm audit registry | 0 cảnh báo |
| Browser và tải đọc production build | Chromium và HTTP loopback | 6 trang HTTP 200, 1.540/1.540 request HTTP 200 |

Khi chạy lại, `npm test` dùng SQLite riêng. Test PostgreSQL chỉ chạy khi `TECHFEST_TEST_POSTGRES_URL` trỏ tới một PostgreSQL thử nghiệm trên loopback và có quyền tạo database thử. Test tự tạo tên DB ngẫu nhiên. CI cấp sẵn môi trường này.

Lượt Playwright cuối chạy cùng spec và fixture bằng Next dev được mở riêng. Tiến trình `webServer` tự động của Playwright trên Windows chậm thoát ở lượt baseline. CI vẫn dùng đường chạy chuẩn `npm run test:e2e` trên Ubuntu.

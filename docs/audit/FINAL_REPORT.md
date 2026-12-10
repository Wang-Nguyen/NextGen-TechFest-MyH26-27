# Báo cáo nghiệm thu NEXTGEN TECHFEST 2027

**NOT READY FOR PRODUCTION** theo bộ tiêu chí nghiệm thu đầy đủ. Các kết quả ở đây áp dụng cho mã và môi trường local đã kiểm tra.

- Lập danh mục 44 route và 12 chuyển hướng từ source và build. Smoke test đi qua 14 trang công khai và 4 chuyển hướng. [ROUTE_INVENTORY.md](ROUTE_INVENTORY.md)
- Ma trận bao phủ 10 nhóm chức năng với mức kiểm tra và điểm còn thiếu cho từng nhóm. [FEATURE_MATRIX.md](FEATURE_MATRIX.md)
- Ghi nhận 6 vấn đề hoặc yêu cầu P1. Bốn mục được sửa trong đợt này, một mục đã sửa ở baseline và được kiểm tra hồi quy, một mục về TOTP còn mở. [BUG_TRACKER.md](BUG_TRACKER.md)
- Lượt cuối đạt 83/83 kiểm thử, gồm 73 Vitest và 10 Playwright. Typecheck và build thành công. ESLint còn hai cảnh báo ảnh có sẵn.
- SQLite schema cũ, PostgreSQL nhập mới, khôi phục cột khi nâng cấp từ v14, khởi tạo đồng thời và rollback migration đã được kiểm thử. PostgreSQL CI đã được cấu hình và chạy tương đương trên PostgreSQL 17.12 local.
- 1.540 request đọc trên bản build local trả 200. Tại 200 tác nhân đồng thời, P95 là 2.887 ms. Mức này mô tả máy và dữ liệu thử, còn thiếu số đo tải ghi, dữ liệu thực và Lighthouse. [PERFORMANCE_AUDIT.md](PERFORMANCE_AUDIT.md)
- Xem kết quả test trong [TEST_MATRIX.md](TEST_MATRIX.md), database trong [DATABASE_AUDIT.md](DATABASE_AUDIT.md), quyền trong [ROLE_PERMISSION_MATRIX.md](ROLE_PERMISSION_MATRIX.md), bảo mật trong [SECURITY_AUDIT.md](SECURITY_AUDIT.md) và số liệu hiệu năng trong [PERFORMANCE_AUDIT.md](PERFORMANCE_AUDIT.md).
- Thay đổi nằm trong `lib/admin-operations.ts`, `lib/postgres-migration.cjs`, `lib/store.ts`, `.github/workflows/ci.yml`, `playwright.config.ts`, `tests/unit/admin-operations.test.ts`, `tests/unit/access-policy.test.ts`, `tests/unit/database-migrations.test.ts`, `tests/e2e/public-smoke.spec.ts`, `README.md` và 12 tài liệu trong `docs/audit/`. Các file giao diện được giữ nguyên. [CHANGELOG.md](CHANGELOG.md)
- Cần chốt chính sách TOTP cho người tham gia và quản trị, gồm cách cấp lại khóa và tác động lên luồng đăng nhập hiện tại.

## Kiểm tra lại và phát hành

1. Chạy `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npx playwright install chromium`, `npm run test:e2e` và `npm run build`. Bật test PostgreSQL với cấu hình cô lập theo ma trận test.
2. Trên staging được cấp quyền, dùng bản sao dữ liệu tổng hợp để kiểm thử khởi động, schema cũ, migration lặp lại và các luồng còn mở. Kiểm tra backup bằng lần phục hồi thử.
3. Sau phê duyệt phát hành, giữ bản build và snapshot DB trước khi nâng cấp. Baseline chỉ chấp nhận PostgreSQL tối đa v14. Khi cần quay lại mã cũ, kế hoạch rollback phải tính đến tính tương thích marker v15 và phục hồi nhất quán giữa build và DB. Với dữ liệu ghi sau phát hành, đối chiếu và bảo toàn các thay đổi trước khi phục hồi snapshot.

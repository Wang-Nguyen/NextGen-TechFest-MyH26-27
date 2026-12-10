# Kiểm định chức năng

| Nhóm | Bằng chứng hiện có | Phạm vi cần xác minh thêm |
| --- | --- | --- |
| Công khai và nội dung | Trình duyệt kiểm tra tin đã công bố, ảnh và điều hướng đăng nhập | Mỗi biến thể route động, khả năng tiếp cận |
| Google OIDC và hồ sơ | E2E với Google mô phỏng, giữ dữ liệu hồ sơ | Google thật và quyết định TOTP |
| Microsoft 365 và cổng Admin | E2E xác minh định danh cấu hình và chính sách IP trong môi trường mô phỏng | Microsoft thật, chính sách MFA tenant và Railway Edge |
| Đăng ký chương trình | Vitest kiểm tra phiên bản biểu mẫu, đăng ký lặp và QR. Test PostgreSQL ghi đăng ký thật và đọc lại phiên bản | Thử tải ghi đồng thời theo tài khoản và chương trình trên cả hai DB |
| Trường, đoàn, cấp suất | E2E thao tác trường và đoàn, Vitest cấp suất và huỷ ngày hội | Chuỗi B đầy đủ trên trình duyệt |
| QR check-in/out | Vitest kiểm tra idempotency, scope, lịch sử, E2E nhập mã QR | Camera thiết bị thật và nhiều nhân sự đồng thời |
| Đánh giá và hồ sơ năng lực | Vitest nghiệp vụ và báo cáo trên SQLite | Chuỗi D đầy đủ qua trình duyệt và PostgreSQL |
| Bài dự thi và kết quả | Vitest nghiệp vụ cuộc thi và kết quả | Chuỗi E đầy đủ, nhiều giám khảo đồng thời |
| Báo cáo và export | Vitest đối chiếu một số chỉ số | Đọc lại file CSV/XLSX tải về cho từng vai trò |
| Quản lý nhân sự và Zone | Đã xác định module và chính sách phạm vi trong source | CRUD và phân quyền 11 vai trò, gồm cả tính năng đang ẩn khỏi menu |

E2E dùng OIDC mô phỏng bằng fixture riêng. Chi tiết các quyền ở [ROLE_PERMISSION_MATRIX.md](ROLE_PERMISSION_MATRIX.md).

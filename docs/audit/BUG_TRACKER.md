# Lỗi và yêu cầu còn mở

| ID | Mức | Hiện tượng | Thay đổi hoặc trạng thái |
| --- | --- | --- | --- |
| DB-01 | P1 | SQLite cũ có `consent_version` nhưng thiếu `consented_at` không được bổ sung cột | Tách kiểm tra từng cột. Regression tạo fixture schema cũ và khởi động lại |
| DB-02 | P1 | SQLite có cột mã đăng ký nhưng thiếu index hoặc còn mã NULL khiến dữ liệu QR cũ thiếu mã | Sửa index và điền mã NULL trong giao dịch, giữ nguyên mã đã cấp |
| DB-03 | P1 | PostgreSQL legacy thiếu cột `rowid` có thể làm truy vấn Admin thất bại | Migration v15 đảm bảo cột dùng để sắp xếp; regression dùng PostgreSQL thật |
| DB-04 | P1 | Truy vấn hồ sơ từng dùng trùng alias trong nhánh UNION cuộc thi | Baseline `19315f4` đã sửa; bộ integration gọi lại truy vấn có bản ghi ngày hội và cuộc thi |
| REG-01 | P1 | Phản hồi đăng ký chưa lưu phiên bản biểu mẫu đã dùng | Ghi phiên bản của bộ câu hỏi và cấu hình đội cùng giao dịch lưu phản hồi. Hồi quy kiểm tra biểu mẫu đổi giữa lúc điền và lúc gửi |
| AUTH-01 | P1 | Hai luồng OIDC đang hoạt động chưa có bước TOTP sáu số | Cần chốt luồng xác thực và quy trình cấp, thu hồi, khôi phục khóa tương thích với giữ nguyên UI/UX |

Xem trạng thái chạy thực tế ở [TEST_MATRIX.md](TEST_MATRIX.md).

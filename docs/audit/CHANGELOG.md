# Thay đổi trong đợt kiểm định

- SQLite kiểm tra từng cột đồng ý chính sách và tự hoàn tất mã QR cũ còn thiếu.
- PostgreSQL schema v15 bổ sung cột dùng sắp xếp nếu schema cũ thiếu.
- Đăng ký nội bộ mới lưu phiên bản biểu mẫu đã xác thực trong cùng giao dịch. Biểu mẫu cũ được phát hiện từ cấu hình đang công bố. Bản ghi cũ giữ giá trị NULL cho phiên bản chưa từng được ghi.
- CI dùng PostgreSQL 17 cô lập để xác minh migration thật và hồi quy truy vấn hồ sơ.
- Playwright bổ sung kiểm tra route công khai, chuyển hướng cũ, lỗi trang và ảnh chụp hai giao diện ở sáu độ rộng.

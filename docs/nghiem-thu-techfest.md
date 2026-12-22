# Kiểm tra trước khi vận hành NextGen TechFest

Dùng cơ sở dữ liệu thử nghiệm và địa chỉ email do nhóm kiểm thử kiểm soát. Sao lưu dữ liệu trước khi nâng cấp và thử phục hồi vào cơ sở dữ liệu riêng.

## Cấu hình

- Đặt TECHFEST_APP_URL trong GitHub Actions thành địa chỉ HTTPS của ứng dụng. Đặt CRON_SECRET giống nhau trong GitHub Actions và Railway. Không ghi giá trị bí mật vào kho mã.
- Cấu hình dịch vụ thư trên máy chủ. Chạy thủ công workflow TechFest scheduled operations, kiểm tra mã HTTP và đối chiếu thư thực nhận. Lịch chạy mỗi 5 phút có thể bị trễ. Khi dịch vụ thư chưa cấu hình hoặc gửi lỗi, API trả về 503 dù các bước trước đã có thể hoàn tất.
- Nếu dùng Google Analytics, đặt NEXT_PUBLIC_GA4_ID trước khi build. Kiểm tra cài đặt đo lường nâng cao để tránh tự thu thập URL riêng tư hoặc ghi trùng lượt xem.

## Trình tự nghiệm thu

1. Thử nâng cấp PostgreSQL trên bản sao có dữ liệu cũ. So khớp số học sinh, quyền theo trường và lịch sử gửi thư. Kiểm tra từng vai trò bằng cả giao diện và đường dẫn trực tiếp, kể cả tải CSV và Excel.
2. Đăng ký và duyệt đoàn. Nhập tệp XLSX tối đa 1 MB với 1.500 dòng, kiểm tra số dòng lỗi và mã trùng. Giải nén gói QR, quét cùng mã trên nhiều thiết bị và đối chiếu nhật ký.
3. Dùng người khác để duyệt đề. Gắn đúng hai phiên bản với ngày hội. Ngắt mạng sau khi lưu câu trả lời, đợi hết giờ và chạy tác vụ định kỳ. Kiểm tra kết quả đã lưu, bài giấy và quyền xem hồ sơ trước và sau khi duyệt.
4. Kiểm tra lịch toàn thời gian khi thêm ngày hội. Đặt cùng một ca từ nhiều tài khoản. Thử đổi, hủy và nhắc lịch trước 24 giờ. Đối chiếu thời gian Việt Nam trong thư.
5. Ghi nhận và xử lý sự cố. Sau giờ kết thúc, chạy tác vụ hai lần và kiểm tra chỉ có một báo cáo. Đối chiếu với danh sách đoàn, tách khách ngoài đoàn.
6. Kiểm tra quyền sử dụng hình ảnh trước khi xuất bản. Xác nhận thủ công từng trường hợp vì hệ thống chưa tự đối chiếu người trong ảnh. Kiểm tra khôi phục phiên bản, lịch hiển thị banner, livestream, sitemap và lưu lượng Analytics khi từ chối hoặc đồng ý.
7. Kiểm tra giao diện trên điện thoại thật và máy tính. Tạo tải đồng thời trên môi trường thử nghiệm tương đương Railway, đo độ trễ, lỗi và số giao dịch trùng. Thống nhất ngưỡng đạt với ban tổ chức trước khi ký nghiệm thu.

## Chạy lại kiểm thử

- Đặt TECHFEST_TEST_POSTGRES_URL trỏ đến PostgreSQL thử nghiệm có quyền tạo cơ sở dữ liệu. Đặt TECHFEST_LOAD_TEST=1 rồi chạy npx vitest run.
- Bài mô phỏng 1.500 học sinh thực hiện tuần tự trên SQLite. Cần đo tải đồng thời riêng trên PostgreSQL trước ngày hội.

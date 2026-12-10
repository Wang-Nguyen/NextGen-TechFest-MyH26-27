# Kiểm định hiệu năng

- Production build hoàn tất. Baseline xác định hai cảnh báo dùng HTML `img` trong ESLint.
- Các file lớn nhất trong `public/techfest` là WebP. File lớn nhất đã kiểm tra là `event.webp`, 264.526 byte.
- Việc giảm dung lượng ảnh hay thay cách tải cần so sánh với giao diện hiện tại. Giữ nguyên các file ảnh và CSS trong đợt sửa database.

## Production build trên local

Next.js chạy loopback, SQLite tổng hợp mới, bốn route đọc `/`, `/ngay-hoi`, `/cuoc-thi`, `/dang-nhap`. Mỗi tác nhân gửi bốn request nối tiếp. Độ trễ đo đến khi đọc hết response. Thời gian từ lúc tạo tiến trình đến lần đầu đầu dò đọc trang đăng nhập thành công là 5.277 ms.

| Đồng thời | Requests | Requests/giây | TB ms | P50 ms | P95 ms | P99 ms | Lỗi |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 40 | 57 | 173 | 123 | 240 | 241 | 0 |
| 25 | 100 | 78 | 318 | 310 | 387 | 455 | 0 |
| 50 | 200 | 63 | 791 | 754 | 989 | 1.005 | 0 |
| 100 | 400 | 72 | 1.387 | 1.406 | 1.537 | 2.380 | 0 |
| 200 | 800 | 99 | 2.009 | 2.059 | 2.887 | 3.659 | 0 |

Chromium mở sáu trang công khai và đăng nhập Admin. Cả sáu trả 200, không ghi nhận lỗi JavaScript hoặc response 4xx/5xx. Đợt này chưa có chuỗi đo trước/sau theo cùng phương pháp, tải ghi, Lighthouse, LCP, INP, CLS, profile CPU, bộ nhớ và slow queries.

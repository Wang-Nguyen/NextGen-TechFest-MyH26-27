# Danh mục route

44 route trong `app/`. Next.js build liệt kê thêm `/_not-found` và Proxy.

| Route | Loại | Truy cập |
| --- | --- | --- |
| `/` | Trang | Công khai theo trạng thái nội dung |
| `/auth/google` | Handler | OIDC |
| `/auth/google/callback` | Handler | OIDC |
| `/auth/microsoft` | Handler | OIDC |
| `/auth/microsoft/callback` | Handler | OIDC |
| `/chinh-sach-bao-mat` | Trang | Công khai theo trạng thái nội dung |
| `/cong-truong` | Trang | Công khai theo trạng thái nội dung |
| `/cuoc-thi` | Trang | Công khai theo trạng thái nội dung |
| `/cuoc-thi/[slug]` | Trang | Công khai theo trạng thái nội dung |
| `/cuoc-thi/ket-qua` | Trang | Công khai theo trạng thái nội dung |
| `/dang-ky-du-thi` | Trang | Công khai theo trạng thái nội dung |
| `/dang-ky-ngay-hoi` | Trang | Công khai theo trạng thái nội dung |
| `/dang-nhap` | Trang | Công khai theo trạng thái nội dung |
| `/danh-gia` | Trang | Công khai theo trạng thái nội dung |
| `/dat-lai-mat-khau` | Trang | Xác nhận hoặc khôi phục tài khoản |
| `/dieu-khoan-va-dieu-kien` | Trang | Công khai theo trạng thái nội dung |
| `/gioi-thieu` | Trang | Công khai theo trạng thái nội dung |
| `/huong-dan` | Trang | Công khai theo trạng thái nội dung |
| `/media-bai-viet/[id]` | Handler | Công khai theo trạng thái nội dung |
| `/media-bai-viet/noi-dung/[id]` | Handler | Công khai theo trạng thái nội dung |
| `/media-chuong-trinh/[id]` | Handler | Công khai theo trạng thái nội dung |
| `/ngay-hoi` | Trang | Công khai theo trạng thái nội dung |
| `/ngay-hoi/[id]` | Trang | Công khai theo trạng thái nội dung |
| `/ngay-hoi/[id]/dang-ky` | Trang | Phiên người tham gia khi gửi đăng ký |
| `/quen-mat-khau` | Trang | Xác nhận hoặc khôi phục tài khoản |
| `/quyen-quan-tri-admin` | Trang | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/bao-cao/csv` | Handler | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/chuong-trinh/[kind]/[id]` | Trang | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/chuong-trinh/[kind]/[id]/phan-hoi/xlsx` | Handler | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/chuong-trinh/tao/[kind]` | Trang | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/media-bai-viet/[id]` | Handler | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/media-bai-viet/noi-dung/[id]` | Handler | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/thu-thu` | Trang | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/truong/[id]` | Trang | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/xem-truoc/[kind]/[id]` | Trang | IP quản trị và phiên theo thao tác |
| `/quyen-quan-tri-admin/xem-truoc/anh/[id]` | Handler | IP quản trị và phiên theo thao tác |
| `/tai-khoan` | Trang | Tài khoản người tham gia |
| `/tai-khoan/anh-dai-dien` | Handler | Tài khoản người tham gia |
| `/tai-khoan/chinh-sua` | Trang | Tài khoản người tham gia |
| `/tai-khoan/xac-nhan-email-moi` | Trang | Tài khoản người tham gia |
| `/tin-tuc` | Trang | Công khai theo trạng thái nội dung |
| `/tin-tuc/[id]` | Trang | Công khai theo trạng thái nội dung |
| `/tin-tuc/chuyen-muc/[id]` | Trang | Công khai theo trạng thái nội dung |
| `/xac-nhan-email` | Trang | Xác nhận hoặc khôi phục tài khoản |

## Chuyển hướng trong cấu hình Next.js

- `/admin/:path*`
- `/quan-tri/:path*`
- `/login`
- `/danh-gia-nang-luc`
- `/test-so`
- `/test-nghe`
- `/danh-gia/:type(so|nghe)`
- `/dang-ky-ngay-hoi/minh-hoa`
- `/tai-khoan/minh-hoa`
- `/faq`
- `/tai-lieu`
- `/quyen-rieng-tu`

Phạm vi đã chạy được ghi trong [TEST_MATRIX.md](TEST_MATRIX.md).

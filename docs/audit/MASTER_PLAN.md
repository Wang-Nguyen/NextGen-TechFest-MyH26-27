# Kế hoạch kiểm định NEXTGEN TECHFEST 2027

- Chốt baseline Git và phiên bản từ lockfile, sau đó chạy kiểm tra trên môi trường cô lập.
- Ưu tiên database SQLite/PostgreSQL, xác thực, phạm vi IP, phân quyền và tính nhất quán khi xử lý đồng thời.
- Đối chiếu route và các luồng công khai, đăng ký, quản trị, điểm danh, đánh giá, cuộc thi, báo cáo với yêu cầu nghiệp vụ.
- Giữ UI/UX hiện tại, bao gồm bố cục, nội dung, menu, form và các thao tác đang có. Kiểm tra responsive và khả năng tiếp cận bằng giao diện hiện tại.
- Chạy lại kiểm tra tự động và production build sau mỗi nhóm sửa có ảnh hưởng. Ghi kết quả theo môi trường và theo từng tiêu chí nghiệm thu.
- Dùng dữ liệu tổng hợp và dịch vụ thử nghiệm cho E2E, kiểm thử tải, migration và tích hợp. Railway Production và thông tin xác thực thật cần phê duyệt riêng.

Trạng thái hiện tại nằm trong [PROGRESS.md](PROGRESS.md).

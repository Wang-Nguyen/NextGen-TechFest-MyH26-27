# Kiểm định bảo mật

- Luồng OAuth trong `app/auth` dùng Authorization Code, PKCE, state và nonce. Callback đọc cookie HttpOnly và gọi hàm xác minh ID token của JOSE. E2E dùng provider mô phỏng.
- Admin áp dụng allowlist tại `proxy.ts`, điểm bắt đầu và callback Microsoft, cùng các điểm xử lý nhạy cảm đã kiểm tra. `lib/admin-network.ts` có kiểm tra họ IP, CIDR và từ chối Production khi danh sách rỗng. Railway ghi nhận `X-Real-IP` là địa chỉ client ở public edge. Còn cần xác minh mạng nội bộ và truy cập trực tiếp trên staging. [Railway Specs & Limits](https://docs.railway.com/networking/public-networking/specs-and-limits)
- Microsoft Entra có thể áp dụng tổ hợp `password,softwareOath` bằng Conditional Access cho tài nguyên quản trị. Thiết lập tenant cần quyền riêng và chính sách này chỉ xử lý luồng Microsoft. [Microsoft Entra authentication strengths](https://learn.microsoft.com/en-us/graph/api/resources/authenticationstrengths-overview)
- Phiên người tham gia và phiên quản trị có tên cookie và truy vấn truy xuất riêng. Session tokens được lưu dưới dạng băm. Cần mở rộng bao phủ phiên bị thu hồi giữa hai bước của một thao tác.
- Tiptap lưu tài liệu có cấu trúc. E2E đã kiểm tra ảnh chèn trong bài chưa công bố. Kiểm tra đầu vào và output theo từng điểm upload, nội dung và export vẫn đang mở.
- `npm audit --omit=dev` báo 0 cảnh báo từ registry với cây phụ thuộc production tại thời điểm chạy.

Phạm vi security audit là đọc source, kiểm tra kiểm soát và regression cho hành vi nghiệp vụ hợp lệ. Tình trạng của các chức năng còn mở nằm trong [FEATURE_MATRIX.md](FEATURE_MATRIX.md).

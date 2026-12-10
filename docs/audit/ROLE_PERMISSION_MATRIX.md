# Quyền theo module

Ma trận dựa trên `roles`, `permissions`, `can` và các kiểm tra từng thao tác trong `lib/admin-operations.ts`. Quyền vào module còn chịu điều kiện theo hành động và phạm vi bản ghi.

| Vai trò | Module theo backend | Phạm vi hoặc điều kiện theo source |
| --- | --- | --- |
| administrator | Tất cả | Toàn hệ thống. Luồng OIDC hoạt động khóa ở định danh Microsoft đã cấu hình |
| super | Tất cả theo `can` | Kiểm tra thao tác dành riêng cho administrator vẫn áp dụng |
| operations | Ngày hội, điểm, trường, điểm danh, đánh giá, cuộc thi, nội dung, báo cáo | Nghiệp vụ vận hành toàn hệ thống |
| coordinator | Ngày hội, điểm, trường, điểm danh, đánh giá, báo cáo | Điểm hoặc Zone điểm được phân công |
| checkin | Điểm danh | Điểm hoặc Zone điểm được phân công |
| school | Trường, điểm danh, đánh giá, báo cáo | Trường hoặc Zone trường được phân công |
| mentor | Điểm danh, đánh giá | Điểm hoặc Zone điểm được phân công |
| judge | Cuộc thi | Hồ sơ được phân công |
| editor | Nội dung | Nội dung do mình soạn, kiểm tra theo thao tác |
| approver | Nội dung | Nội dung được giao duyệt, kiểm tra theo thao tác |
| auditor | Báo cáo, nhật ký | Kiểm tra riêng quyền xuất danh sách hỗ trợ |

Vitest kiểm tra quyền vào module cho đủ 11 vai trò, và kiểm tra một số hành vi trực tiếp cho judge, checkin và các vai trò theo phạm vi. E2E hiện dùng administrator mô phỏng. Bao phủ từng hành động và từng loại bản ghi cho đủ 11 vai trò còn thiếu kiểm thử.

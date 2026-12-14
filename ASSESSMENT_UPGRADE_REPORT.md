# Nâng cấp Đánh giá năng lực · NextGen TechFest 2027

## Hiện trạng và vấn đề

- Website đã có danh mục đánh giá, luồng thẩm định và công bố tài liệu, ghi nhận kết quả từ giấy hoặc điểm tổ chức, và hồ sơ cá nhân. Quản trị lưu đề vào `ops_banks`, tiến độ vào `ops_progress` và hồ sơ vào `ops_profiles`.
- Bản trước thiếu luồng làm bài trực tuyến, ngân hàng câu hỏi có cấu trúc, điểm theo nhóm, lịch sử lượt làm, lưu tiến độ và phát hành riêng tư theo lượt. Công bố tài liệu và ghi nhận điểm tại sự kiện tiếp tục dùng luồng hiện có.
- Kiểm thử phát hiện lời dẫn lựa chọn hoạt động bị lặp trong đề mẫu và thứ tự nội bộ của lựa chọn có thể gợi ý đáp án. Lời dẫn đã được chỉnh và mỗi lượt làm sử dụng mã lựa chọn riêng. Kịch bản Playwright phát hiện lỗi lưu Likert do thang đo cố định đi qua bước ánh xạ đáp án. Đã sửa và bổ sung ca hồi quy.

## Chức năng đã triển khai

| Khu vực | Thay đổi |
| --- | --- |
| Năng lực số | 30 câu mẫu, 25 phút, sáu nhóm. Có chọn một, chọn nhiều, tình huống, sắp xếp và câu hình ảnh. Trọng số câu và nhóm, chấm toàn phần hoặc từng phần có trừ lựa chọn sai. |
| Nghề nghiệp nền tảng | 45 câu mẫu, 18 phút dự kiến, gồm 30 Likert, 6 lựa chọn hoạt động và 9 tình huống. Tách RIASEC khỏi điểm làm việc nhóm, giải quyết vấn đề và thích nghi. |
| Làm bài | Trang giới thiệu và màn hình từng câu. Có đánh dấu, điều hướng, phóng to ảnh, sắp xếp bằng kéo hoặc nút, tiến độ, bộ đếm, xác nhận nộp thiếu câu, skeleton và màn hình thử tải lại. |
| Kết quả | Chấm ở máy chủ. Trang kết quả và hồ sơ hiển thị radar năng lực số, thanh điểm nghề nghiệp, kỹ năng nền tảng, gợi ý phát triển và các hoạt động đã liên kết còn công khai. Hồ sơ hiển thị kết quả mới phát hành nhất theo loại và 30 lượt gần nhất. |
| Quản trị | Soạn, xem, sửa, lưu trữ và xóa câu đủ điều kiện. Lọc theo loại bài, nhóm và độ khó. Tải ảnh, xem trước bộ đề, nhập và xuất Excel, cấu hình lịch, giới hạn lượt, chọn và trộn câu, quản lý phiên bản, phát hành kết quả và cấp thêm lượt. |
| Số liệu | Tách số tài khoản đủ điều kiện, người đã bắt đầu, người hoàn thành và số lượt phát hành. Mẫu số của tỷ lệ hoàn thành là tài khoản đã xác minh, hiện khả dụng trong chế độ đăng ký đang dùng. Phân bố điểm sử dụng kết quả đã phát hành. Có nhóm theo trường khi tài khoản đã được liên kết với trường. |

Hai bộ đề mẫu chỉ được tạo qua nút quản trị và bắt đầu ở trạng thái nháp. Bấm lại nút dùng lại hai bản đã tạo. Cấu trúc đánh giá số tham khảo DigComp 2.2 và dùng thang TechFest. Mô hình sở thích tham khảo Holland RIASEC. [DigComp của JRC](https://joint-research-centre.ec.europa.eu/scientific-activities/key-competences-lifelong-learning/digital-competence-framework-digcomp/all-editions-digcomp-and-related-jrc-publications_en) · [O*NET Interest Profiler](https://www.onetcenter.org/IP.html)

## Dữ liệu và điểm tích hợp

- Migration PostgreSQL v19 bổ sung `ops_assessment_versions`, `ops_assessment_attempts`, `ops_assessment_grants`, `ops_assessment_questions`, `ops_assessment_question_use` và `ops_assessment_media`. SQLite khởi tạo cùng schema. Các bảng có khóa ngoại, chỉ mục và ràng buộc một lượt đang làm cho mỗi tài khoản trên mỗi phiên bản.
- Phiên bản công bố lưu toàn bộ nội dung và cấu hình chấm. Mỗi lượt giữ thứ tự và mã lựa chọn đã cấp, tiến độ, hạn nộp, số hiệu bản lưu, thời điểm nộp và phát hành. Kết quả được truy vấn thẳng vào hồ sơ sau khi phát hành. Nhật ký dùng `ops_audit` hiện có.
- `/danh-gia/truc-tuyen/[id]` giới thiệu đề. `/danh-gia/lam-bai/[id]` hiển thị bài làm hoặc kết quả. Server Actions `startAssessment` và `saveAssessmentProgress` xác thực qua phiên người tham gia hiện tại.
- `/quyen-quan-tri-admin/danh-gia-truc-tuyen` mở từ module Đánh giá năng lực. Có trang tạo/sửa, ngân hàng và trang chi tiết phiên bản. Server Actions quản lý đề, tìm câu hỏi và cập nhật lượt. GET `/quyen-quan-tri-admin/danh-gia-truc-tuyen/excel` tải mẫu, ngân hàng hoặc báo cáo theo bộ lọc. GET `/media-danh-gia/[id]` trả WebP.
- Đề công bố được tìm thấy trong danh mục `/danh-gia`. Hồ sơ ở `/tai-khoan#hanh-trinh-danh-gia`.

## Kiểm tra bảo mật và hiệu năng

- Mọi thao tác học viên kiểm tra phiên và chủ sở hữu ở máy chủ. Kết quả chỉ đi ra ngoài lớp lưu trữ sau khi được phát hành. Trang riêng tư và tải Excel dùng `private, no-store`.
- Thao tác quản trị kiểm tra quyền toàn hệ thống và mạng được phép theo quy định hiện có. Nhập, chỉnh, công bố, cấp lượt, phát hành và xuất báo cáo ghi nhật ký. Server Actions dùng kiểm tra nguồn yêu cầu của Next.js và cơ chế cookie sẵn có.
- Truy vấn sử dụng tham số. Nội dung câu hỏi được React hiển thị dưới dạng văn bản. Dữ liệu trình duyệt gửi lên gồm lựa chọn, đánh dấu, vị trí và số hiệu bản lưu. Điểm và hạn nộp được tính từ bản chụp của máy chủ.
- Cập nhật có giao dịch, giới hạn lượt, kiểm tra phiên bản và bảo vệ việc nhấn nộp lặp. Nội dung làm bài bỏ đáp án, rubric và trọng số. Mã lựa chọn phía học viên độc lập với mã trong ngân hàng.
- Excel giới hạn 1 MB tệp nén, 150 dòng nhập và 5.000 dòng xuất cho một bộ lọc. Ảnh được giới hạn theo dung lượng và pixel, chuyển sang WebP, và ảnh nháp yêu cầu quyền quản trị. Danh sách người làm và ngân hàng có phân trang, thống kê tổng hợp bằng truy vấn SQL.

## Kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Vitest | PASS · 83/83 ca khi chạy cùng PostgreSQL cục bộ. |
| Migration và vòng đời lượt làm trên PostgreSQL | PASS · 3 ca. Bao gồm khởi tạo, migration lặp lại, khôi phục sau lỗi, dữ liệu các module hiện có và vòng đời bài trực tuyến. |
| TypeScript và ESLint | PASS. ESLint có hai cảnh báo thẻ ảnh ở mã trang công khai hiện hữu. |
| Production build | PASS với SQLite riêng. |
| Playwright Chromium · tính năng mới trên production build cục bộ | PASS · Tạo đề từ ngân hàng, nhập và xuất Excel, thao tác tám loại câu, đánh dấu, chuyển câu, lưu sau refresh, xử lý hai tab và mất kết nối, phát hành, biểu đồ và hồ sơ. Kịch bản kiểm tra chiều rộng 390, 768 và 1.440 px. |
| Playwright Chromium · bộ kiểm thử chuẩn | 14/17 PASS ở lượt đầy đủ. Ba ca đăng ký sau Google SSO, mở đề PDF và làm mới bảng điểm danh chạm ngưỡng chờ 5 giây. Chạy lại đúng ba ca với ngưỡng 15 giây tại bước tương ứng, 3/3 PASS. |
| Playwright Chromium · xác minh bổ sung | 2/2 PASS trên bản production mới nhất cho luồng đánh giá trực tuyến và Google SSO. Hai fixture tìm tài khoản và điểm danh dùng chế độ email preview khi chạy theo cấu hình phát triển. |

## Phạm vi còn cần xác nhận

- Đồng hồ phía trình duyệt cố gắng nộp khi hết thời gian. Máy chủ chốt bằng bản cuối đã lưu khi có yêu cầu tiếp theo, hoặc khi Admin chốt những lượt đã hết hạn. Hiện chưa có lịch nền để chốt ngay những lượt đã mất kết nối và đóng trình duyệt.
- Cấu hình mức điểm, trọng số nhóm và gợi ý hỗ trợ qua JSON có kiểm tra. Tỷ lệ từng loại và từng nhóm được xác định từ các câu được chọn. Chưa có trình phân bổ tự động theo tỷ lệ.
- Gợi ý chương trình cần Admin khai báo liên kết đến ngày hội hoặc cuộc thi đã có trong hệ thống. Chưa có dữ liệu workshop hoặc phân loại đối tượng đầy đủ để thống kê riêng.
- Cần chuyên gia giáo dục duyệt nội dung câu hỏi, đáp án, rubric, trọng số, các mức điểm và cách diễn giải RIASEC trước khi công bố. Dự án chưa thực hiện chuẩn hóa thang điểm trên mẫu học sinh hoặc sinh viên.
- Cần đo tải đồng thời bằng dữ liệu staging và kiểm tra thực tế thao tác kéo trên thiết bị cảm ứng trước khi dùng diện rộng.

## Các bước triển khai Railway khi được yêu cầu

1. Sao lưu PostgreSQL và chạy migration v19 trên staging, kiểm tra dữ liệu tài liệu, hồ sơ và chương trình hiện có.
2. Build staging theo pipeline hiện hành rồi xác minh đăng nhập Google và Microsoft, mở đề, nộp bài, phát hành và tải Excel.
3. Sau duyệt, triển khai bản build lên Railway bằng pipeline hiện có. Xác minh migration và các tuyến vừa bổ sung trước khi Admin công bố bộ đề đã thẩm định.

## Tệp thay đổi

- Logic và dữ liệu · `lib/assessment-demo.ts`, `lib/assessment-model.ts`, `lib/assessment-schema.cjs`, `lib/assessment-schema.d.cts`, `lib/assessment-score.ts`, `lib/assessment-store.ts`, `lib/assessment-validation.ts`, `lib/assessment-workbook.ts`, `lib/postgres-migration.cjs`.
- Thư mục `app/danh-gia/` · `page.tsx`, `assessment-actions.ts`, `assessment-start.tsx`, `assessment-runner.tsx`, `assessment-result.tsx`, `online-assessment.css`, `truc-tuyen/[id]/page.tsx`, `lam-bai/[id]/page.tsx`, `lam-bai/[id]/loading.tsx` và `lam-bai/[id]/error.tsx`.
- Tích hợp website · `app/festival-ui.tsx`, `app/tai-khoan/page.tsx`, `app/tai-khoan/profile.css` và `app/media-danh-gia/[id]/route.ts`.
- Thư mục `app/quyen-quan-tri-admin/danh-gia-truc-tuyen/` · `access.ts`, `actions.ts`, `admin-form.tsx`, `layout.tsx`, `page.tsx`, `online-admin.css`, `[id]/page.tsx`, `tao/page.tsx`, `tao/question-picker.tsx`, `ngan-hang/page.tsx`, `ngan-hang/question-fields.tsx` và `excel/route.ts`.
- Tích hợp Admin · `app/quyen-quan-tri-admin/panels.tsx`, `app/quyen-quan-tri-admin/admin-navigation.ts` và `app/quyen-quan-tri-admin/bai-danh-gia/tao/page.tsx`.
- Cấu hình và công cụ kiểm thử · `next.config.ts`, `package.json`, `package-lock.json`, `tests/unit/assessment.test.ts`, `tests/unit/database-migrations.test.ts`, `tests/e2e/registration.spec.ts`.

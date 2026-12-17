# NextGen TechFest 2027 — Đối chiếu chức năng với đặc tả v1.1

Ngày kiểm tra 17/12/2026 · Nhánh master · [Bản mã eb5aec7](https://github.com/Wang-Nguyen/NextGen-TechFest-MyH26-27/tree/eb5aec7c2edc4b30275f188a48e87414b27a23b7)

Nguồn yêu cầu là bản dự thảo BRD + FRD ngày 17/11/2026, tệp “TECHFEST_Dac_ta_chuc_nang_Website_2027_v1_1 2.docx”. Đối chiếu 35 FR ở mục 6 với các màn hình, dữ liệu, vai trò, NFR, UAT và câu hỏi còn mở trong tài liệu. Các đường dẫn API ở mục 9.2 chỉ là đề xuất, vì vậy các thao tác tương đương trên máy chủ cũng được tính.

**8 luồng chính chưa thấy triển khai, 26 yêu cầu đã có một phần và 1 yêu cầu cần kiểm chứng bằng bộ đề chính thức.** Đây là phân loại khoảng cách theo từng FR, không phải tỷ lệ hoàn thành sản phẩm. Một FR có thể có nhiều tính năng đã chạy nhưng vẫn thiếu một điều kiện nghiệm thu. P0, P1, P2 giữ theo tài liệu. Một số phần vẫn chờ Ban tổ chức (BTC) quyết định.

## Năm việc nên xác minh hoặc hoàn thiện trước

1. **Đăng nhập theo vai trò.** Giao diện quản trị có chức năng theo quyền, nhưng [store.ts dòng 425](../../lib/store.ts#L425) chỉ trả phiên administrator. [admin-operations.ts dòng 394](../../lib/admin-operations.ts#L394) chưa đọc phiên nhân sự. [route.ts dòng 46](../../app/auth/microsoft/callback/route.ts#L46) phát phiên quản trị viên. Cần thử tài khoản trường A/B, điều phối, mentor, giám khảo và người duyệt từ bước đăng nhập thực tế, thay vì chỉ truyền vai trò vào hàm kiểm thử.
2. **Đối soát người thật và hai bài.** Bài trực tuyến lưu theo email và phiên bản tại [assessment-store.ts dòng 137](../../lib/assessment-store.ts#L137). Báo cáo lấy suất đoàn và tiến độ nhập tại điểm tại [admin-operations.ts dòng 2013](../../lib/admin-operations.ts#L2013). Chưa tìm thấy thao tác đồng bộ hai nguồn. Điểm danh khách và người đăng ký tự do được lưu riêng tại [admin-operations.ts dòng 2111](../../lib/admin-operations.ts#L2111). Cần kiểm tra một học sinh dự hai ngày hội để tránh tính nhầm bài giữa hai điểm. Chốt cả mẫu số và quy tắc làm bài trước check-in theo Q-07, Q-20.
3. **Nhập cấp suất quy mô lớn.** Thử tệp 1.500 người có 5 dòng lỗi. Mong đợi 1.495 suất và 5 dòng được chỉ rõ nguyên nhân. Hiện ngưỡng đọc tệp và ngưỡng cấp suất đều là 100. Việc nhập lại danh sách không được cấp trùng.
4. **Quyền hình ảnh.** Chính sách đã nêu cần đồng ý riêng ở [page.tsx dòng 20](../../app/chinh-sach-bao-mat/page.tsx#L20). Thử từ chối quyền ảnh mà vẫn đăng ký được, sau đó kiểm tra bước chặn đăng ảnh và xử lý thu hồi. Thời hạn lưu và đầu mối tiếp nhận còn chờ duyệt theo chính sách hiện tại.
5. **Duyệt độc lập.** Đề tài liệu có nhánh tự duyệt và đề trực tuyến cho chuyển thẳng từ nháp sang công bố tại [assessment-store.ts dòng 301](../../lib/assessment-store.ts#L301). [admin-operations.test.ts dòng 92](../../tests/unit/admin-operations.test.ts#L92) kiểm thử ngoại lệ này. Cần thống nhất với BTC trước khi thay đổi vì UAT-23 yêu cầu chặn chính hành vi đó.

## Đối chiếu 35 chức năng

“Chưa thấy” nghĩa là chưa tìm thấy luồng nghiệp vụ chính trong bản mã đã kiểm tra. “Một phần” bao gồm cả cách làm thay thế hoặc thiếu tiêu chí. “Cần kiểm chứng” dùng khi khả năng cấu hình đã có nhưng chưa có dữ liệu chính thức để kết luận.

| Mã | Ưu tiên | Chức năng | Mức đáp ứng | Hiện trạng và phần còn thiếu | Điểm đối chiếu |
|---|---|---|---|---|---|
| FR-001 | P0 | Menu và chân trang | Một phần | Có điều hướng và menu di động. Menu chính và chân trang viết trong mã, thiếu trình cấu hình, bản đồ và nút gọi trực tiếp ở chân trang. | [site-footer.tsx dòng 5](../../app/site-footer.tsx#L5) |
| FR-002 | P0 | Banner chiến dịch | Một phần | Có ảnh luân phiên. Chưa có trình quản trị ảnh theo thiết bị, nút hành động, lịch đăng/gỡ và ưu tiên chiến dịch. | [home-banner.tsx dòng 6](../../app/home-banner.tsx#L6) |
| FR-003 | P0 | Lịch 10 điểm | Một phần | Có lịch, ngày, địa điểm, sức chứa, phiên bản, duyệt và làm mới trang. Truy vấn công khai chỉ lấy điểm đã xuất bản, chưa hiện từng điểm chờ duyệt với nhãn “Sẽ công bố”. Chưa có bảng lịch chính thức để đối chiếu đủ 10 điểm. | [admin-operations.ts dòng 2035](../../lib/admin-operations.ts#L2035) |
| FR-004 | P0 | Cụm trải nghiệm | Một phần | Có thẻ giới thiệu A/B/C và cấu hình khung giờ. Thiếu trang từng cụm có danh sách gian, nhiệm vụ, lịch và đăng ký cụm yêu thích. | [page.tsx dòng 10](../../app/gioi-thieu/page.tsx#L10) |
| FR-005 | P0 | Đăng ký đoàn | Một phần | Có đầu mối, trường, điểm, chống trùng, duyệt và đóng đoàn. Số dự kiến đã bị bỏ khỏi biểu mẫu và lưu cố định là 1. Chưa có chọn cụm cho đoàn và thông báo xác nhận riêng. Cổng trường còn vướng đăng nhập. | [admin-operations.ts dòng 1061](../../lib/admin-operations.ts#L1061) |
| FR-006 | P0 | Nhập danh sách, cấp QR | Một phần | Có XLSX, xem trước và cấp mã theo email. Giới hạn 100 dòng mỗi lần thay vì 1.500. Chưa có kết quả từng dòng cho lô hỗn hợp, kiểm tra họ tên + lớp + trường và gói xuất mã/QR cho cả đoàn. CSV hỗ trợ chỉ liệt kê người cần hỗ trợ. | [admin-operations.ts dòng 1872](../../lib/admin-operations.ts#L1872) |
| FR-007 | P0 | Đăng nhập học sinh | Một phần | Có đăng nhập Google, QR điểm danh và QR suất. Chưa có bước xác thực bằng mã suất/QR kèm giới hạn thử riêng. QR điểm danh có thể chuyển sang Google. Chờ quyết định Q-03. | [page.tsx dòng 14](../../app/dang-nhap/page.tsx#L14) |
| FR-008 | P0 | Check-in | Một phần | Có quét QR, nhập mã, kiểm tra điểm, chống trùng và check-out. Chưa thấy hàng đợi check-in khi mất mạng và đồng bộ theo lô. Phạm vi offline cần chốt. Chưa đo tải 1.500 người trong 45 phút. | [admin-operations.ts dòng 1153](../../lib/admin-operations.ts#L1153) |
| FR-009 | P0 | AI Quest | Một phần | Có tự lưu, khôi phục trong phiên, nộp và chấm phía máy chủ. Hỗ trợ soạn 20 câu và chỉnh thời gian. Chưa thấy trải nghiệm trò chơi riêng theo đặc tả. Mẫu trực tuyến là 30 câu, 25 phút. Cần đối chiếu bộ chính thức 20 câu, khoảng 12 phút. | [assessment-runner.tsx dòng 105](../../app/danh-gia/assessment-runner.tsx#L105) |
| FR-010 | P0 | Đánh giá nghề nghiệp | Cần kiểm chứng | Có đánh giá sở thích, lưu bài, khóa sau nộp và trả kết quả. Mẫu 45 câu, cấu hình 18 phút nhưng không bật giới hạn. Có thể soạn 12 câu. Cần xác minh bộ chính thức khoảng 8 phút và không báo đúng/sai, nhất là khi dùng đề tài liệu chấm theo đáp án. | [assessment-demo.ts dòng 149](../../lib/assessment-demo.ts#L149) |
| FR-011 | P0 | Tiến độ hai bài | Một phần | Có trạng thái từng bài, danh sách thiếu và tỷ lệ theo check-in của đoàn. Chưa thấy tự liên kết bài trực tuyến với suất tại điểm, bộ đếm X/2 thống nhất hoặc lọc theo cụm trải nghiệm. | [admin-operations.ts dòng 2013](../../lib/admin-operations.ts#L2013) |
| FR-012 | P0 | Bài giấy, thiết bị dự phòng | Một phần | Có nguồn, điểm số, 12 câu trả lời nghề nghiệp trên giấy, người nhập và thời gian. Bài hoàn tất bị khóa, chưa thấy quy trình yêu cầu đính chính và người thứ hai duyệt sửa. Cần xác nhận quy tắc quy đổi nhóm tiêu chí. | [admin-operations.ts dòng 1195](../../lib/admin-operations.ts#L1195) |
| FR-013 | P0 | Hồ sơ năng lực | Một phần | Có gợi ý theo từng bài, ghi chú, chuyển giao mentor và phát hành hồ sơ. Thiếu tổng hợp tự động hai bài với sở thích, nhiệm vụ và điểm gian để giải thích gợi ý chung. | [admin-operations.ts dòng 1296](../../lib/admin-operations.ts#L1296) |
| FR-014 | P0 | Nhiệm vụ và điểm gian | Chưa thấy | Chưa thấy danh mục gian gắn nhiệm vụ, giao quyền cho nhân viên từng gian, nhập điểm cá nhân/đội, nhận xét và đưa kết quả vào hồ sơ, báo cáo. | [admin-operations.ts dòng 113](../../lib/admin-operations.ts#L113) |
| FR-015 | P1 | Luân chuyển ba cụm | Chưa thấy | Có khung giờ A/B/C và giới hạn sức chứa. Chưa có xếp nhóm, lượt tiếp theo, kiểm tra đủ ba cụm và đối chiếu quá tải. Q-17 cho phép cân nhắc vận hành thủ công. | [admin-operations.ts dòng 1021](../../lib/admin-operations.ts#L1021) |
| FR-016 | P1 | Lượt Robotics và Drone ảo | Chưa thấy | Chưa có sổ lượt thi theo thời gian, độ chính xác, lịch sử điểm và bảng điểm theo lượt. Bảng kết quả cuộc thi hiện có dùng điểm giám khảo. Chờ Q-17. | [admin-operations.ts dòng 1491](../../lib/admin-operations.ts#L1491) |
| FR-017 | P0 | Đội thi và nộp bài | Một phần | Có đăng ký cá nhân/đội, kiểm tra số thành viên, trùng email trong đội và BTC nhập, sửa bài dạng văn bản theo phiên bản có hạn. Thiếu không gian đội tự quản lý thành viên, tự nộp, bổ sung tệp nguồn, kiểm tra tệp và cam kết tác quyền theo phiên bản. | [admin-operations.ts dòng 1439](../../lib/admin-operations.ts#L1439) |
| FR-018 | P1 | Mentor góp ý bài thi | Chưa thấy | Có lịch sử phiên bản bài do BTC nhập. Chưa có luồng mentor gửi góp ý gắn phiên bản để đội xem và nộp lại. Chờ Q-17. | [admin-operations.ts dòng 1451](../../lib/admin-operations.ts#L1451) |
| FR-019 | P0 | Chấm và phúc khảo | Một phần | Có phân công, phiếu điểm riêng, duyệt khi đủ phiếu và công bố. Mỗi giám khảo nhập một điểm 0–100. Thiếu điểm từng tiêu chí, biên bản và lịch sử phúc khảo. Vai trò giám khảo còn vướng đăng nhập. | [admin-operations.ts dòng 1491](../../lib/admin-operations.ts#L1491) |
| FR-020 | P0 | Xếp hạng và chung kết | Một phần | Có xếp hạng theo hạng mục, dùng mã công khai và chặn vượt chỉ tiêu chung kết. Chưa thấy bảng riêng theo từng ngày hội và cơ chế xử lý đồng điểm cấu hình theo thể lệ. | [admin-operations.ts dòng 2565](../../lib/admin-operations.ts#L2565) |
| FR-021 | P0 | Cổng trường | Một phần | Có mã phân quyền, giới hạn theo trường và xuất danh sách hỗ trợ. Trang /cong-truong là trang thông tin. Chưa thấy phiên nhân sự trường được chấp nhận trong cổng nghiệp vụ. | [admin-operations.ts dòng 394](../../lib/admin-operations.ts#L394) |
| FR-022 | P0 | Điểm, cụm, gian và sức chứa | Một phần | Có điểm, khung giờ, kiểm tra trùng giờ và sức chứa. Chưa thấy quản lý gian, phân nhân sự theo gian và giới hạn số người thực tế theo ca. Zone phân quyền chưa tương đương gian trải nghiệm. Chưa thấy kiểm tra sức chứa chung giữa đăng ký tự do và suất đoàn khi lưu đăng ký. | [admin-operations.ts dòng 1021](../../lib/admin-operations.ts#L1021) |
| FR-023 | P0 | CMS và duyệt nội dung | Một phần | Có tin, phân loại, ảnh, tài liệu, xem trước, duyệt và lưu trữ. Chưa có bộ quản trị đầy đủ cho trang tĩnh, đối tác, FAQ, văn bản chính sách, cài đặt chung và khôi phục phiên bản bài viết. | [admin-operations.ts dòng 1578](../../lib/admin-operations.ts#L1578) |
| FR-024 | P0 | Đối soát vận hành | Một phần | Có số liệu theo điểm, trường, ngày và tỷ lệ đủ bài tính trên suất đã check-in. Chưa bao quát người check-in không có suất đoàn, bài trực tuyến, cụm, sự cố và cảnh báo chủ động. | [admin-operations.ts dòng 2013](../../lib/admin-operations.ts#L2013) |
| FR-025 | P0 | Báo cáo và xuất dữ liệu | Một phần | Có CSV, ZIP, phân quyền và nhật ký xuất. Có XLSX riêng cho phản hồi. Chưa thấy XLSX tương đương bộ báo cáo tổng hợp, đủ chiều cụm và cuộc thi hoặc tài khoản chỉ xem dành riêng cho Sở. | [admin-reports.ts dòng 42](../../lib/admin-reports.ts#L42) |
| FR-026 | P0 | Đồng ý và quyền hình ảnh | Một phần | Có đồng ý điều khoản theo phiên bản, thời gian, sửa hồ sơ và quản trị xóa tài khoản. Chưa có lựa chọn hình ảnh độc lập, lưu/rút quyền gắn người trong ảnh, chặn đăng khi thiếu quyền và quy trình theo dõi yêu cầu xóa. | [account-consent.tsx dòng 5](../../app/account-consent.tsx#L5) |
| FR-027 | P1 | Hỗ trợ, khiếu nại, phúc khảo | Chưa thấy | Chưa thấy biểu mẫu tiếp nhận kèm mã suất/đội, minh chứng, mã tra cứu, chuyển người xử lý và hạn phản hồi. Danh sách học sinh thiếu bài là chức năng khác. | [site-footer.tsx dòng 5](../../app/site-footer.tsx#L5) |
| FR-028 | P0 | SEO và đo lường | Một phần | Có tiêu đề, mô tả và canonical cho bài viết. Sáu trang công khai đã kiểm tra đều trả noindex, nofollow. Chưa thấy sitemap, robots.txt, Open Graph toàn site, GA4, dataLayer, UTM và chống đếm trùng. Đo lường cần BTC duyệt. | [layout.tsx dòng 24](../../app/layout.tsx#L24) |
| FR-029 | P1 | Nhắc lịch, báo kết quả | Chưa thấy | Có email tài khoản. Chưa thấy luồng nhắc lịch và thông báo cho học sinh, phụ huynh theo đồng ý nhận tin, nhật ký gửi và tỷ lệ lỗi. Chờ Q-10. | [mail.ts dòng 78](../../lib/mail.ts#L78) |
| FR-030 | P1 | Livestream và truyền thông | Một phần | Có bài video và thư viện media. Chưa thấy chức năng riêng nhúng luồng phát trực tiếp đã duyệt theo ngày hội, quản lý clip nổi bật và kiểm tra quyền hình ảnh. Chờ Q-13. | [article-editor.tsx dòng 106](../../app/quyen-quan-tri-admin/article-editor.tsx#L106) |
| FR-031 | P2 | Chatbot tư vấn | Chưa thấy | Có gợi ý theo kết quả bài đánh giá. Chưa thấy chatbot trả lời từ kho nội dung đã duyệt. Cần phê duyệt riêng. | [assessment-validation.ts dòng 86](../../lib/assessment-validation.ts#L86) |
| FR-032 | P0 | Quản trị bộ đề | Một phần | Có phiên bản, câu hỏi, chấm điểm và khóa đề đã dùng. Quản trị viên có thể tạo đề tài liệu ở trạng thái đã duyệt, đề trực tuyến chuyển thẳng từ nháp sang công bố. Chưa bắt buộc hai người ở mọi luồng. | [admin-operations.ts dòng 1263](../../lib/admin-operations.ts#L1263) |
| FR-033 | P1 | Lịch mentor | Chưa thấy | Đã có vai trò và giao hồ sơ. Chưa có lịch ca, chống trùng, giới hạn sức chứa, gán học sinh/đội, xác nhận tư vấn hoặc danh sách chưa tư vấn. | [admin-operations.ts dòng 1312](../../lib/admin-operations.ts#L1312) |
| FR-034 | P0 | Báo cáo sau ngày hội | Một phần | Có số check-in, đủ bài, phiếu giấy, hồ sơ, danh sách hỗ trợ. Thiếu phần sự cố, báo cáo riêng cho từng điểm, người nhận, hạn hai ngày và nhật ký nộp/gửi. | [route.ts dòng 45](../../app/quyen-quan-tri-admin/bao-cao/csv/route.ts#L45) |
| FR-035 | P0 | Quy tắc cuộc thi | Một phần | Có hình thức, giới hạn thành viên, hạn nộp, suất, văn bản tiêu chí và phúc khảo. Chưa thấy thực thi giới hạn số đội mỗi học sinh, cấu hình tổng hợp điểm, xử lý đồng điểm và phúc khảo theo phiên bản. Điểm duyệt hiện là trung bình làm tròn. | [program-editorial.ts dòng 12](../../lib/program-editorial.ts#L12) |

## Những điểm dễ nhầm khi nghiệm thu

- [Trường học](https://nextgen-techfest.up.railway.app/cong-truong) hiện là trang giới thiệu và tin tức. Việc thêm danh mục Trường học chưa cung cấp cổng nghiệp vụ đăng nhập riêng.
- [Đăng ký đội](../../lib/team-registration.ts#L33) đã có thông tin đội trưởng, thành viên và kiểm tra trùng trong đội. Việc nộp sản phẩm theo phiên bản của chính đội là bước khác. Phần nhập bài hiện yêu cầu quyền BTC.
- Cấu hình khung giờ A/B/C chưa tạo lịch luân chuyển cho từng nhóm. Tương tự, có nơi nhập mô tả phúc khảo chưa tạo quy trình tiếp nhận và xử lý yêu cầu.
- [Lưu nháp trong phiên trình duyệt](../../app/danh-gia/assessment-runner.tsx#L105) và thử lại khi có mạng là cơ chế phục hồi bài làm. Cần kiểm tra riêng đồng bộ check-in, tệp đính kèm và thông báo lỗi.
- [Bộ đề mẫu](../../lib/assessment-demo.ts#L142) chỉ là dữ liệu mẫu. Không suy ra số câu hoặc thời gian của đề chính thức từ cấu hình mặc định.
- Các màn hình TF-08, TF-09 và TF-11 còn cần đối chiếu lịch sử trải nghiệm theo cụm, bài thi của đội, kho thể lệ có phiên bản/ngày hiệu lực và biểu mẫu liên hệ theo điểm.

## Kế hoạch kiểm tra theo 27 UAT

Bảng này gợi ý cách kiểm tra tiếp. Chưa chạy trọn 27 kịch bản trên môi trường nghiệm thu.

| Mã UAT | Việc cần kiểm tra |
|---|---|
| 01, 14, 15, 20 | Duyệt liên kết, điều hướng bàn phím, zoom 200%, kích thước màn hình, quyền duyệt và thông báo khi đổi lịch. |
| 02, 03, 04 | Đoàn 60 học sinh, nhập 1.500 dòng, đăng nhập bằng mã nếu được duyệt. Có chênh lệch cụ thể ở FR-005 đến 007. |
| 05, 06, 07, 08 | Quét lại không tính trùng, mất mạng ở câu 12, khóa sau nộp, lưu đúng nguồn phiếu giấy. Có cơ chế hỗ trợ, cần chạy trên thiết bị thực. |
| 09, 10, 22 | Dựng 300 lượt check-in, 280 người đủ bài, xuất đúng 20 người thiếu. Thử dữ liệu chéo trường và báo cáo không có thông tin cá nhân cho Sở. |
| 11, 12, 13, 21 | Kiểm tra nộp muộn, lịch sử phiên bản, điểm ẩn giữa giám khảo, phúc khảo và công bố xếp hạng theo mã. |
| 16, 23, 24 | Kiểm tra không lộ hồ sơ chưa phát hành, chặn tự duyệt đề, lưu 12 câu giấy hoặc nhóm tiêu chí đã phê duyệt. |
| 17 | Tách kiểm thử tải check-in, làm bài, tự lưu/nộp. Chốt mức đồng thời, độ trễ và tỷ lệ lỗi trước khi chạy ở môi trường thử. |
| 18, 25 | Đăng ký khi từ chối quyền hình ảnh, chặn đăng ảnh, gỡ khi thu hồi. |
| 19 | Nếu duyệt GA4, đo đăng ký, check-in, nộp bài, kiểm tra không đếm trùng và không gửi dữ liệu định danh. |
| 26, 27 | Lịch mentor, xác nhận tư vấn, tổng hợp sự cố và gửi báo cáo từng điểm trong hai ngày. |

## Phạm vi xác minh

- Đã đọc mã, luồng truy cập, bảng dữ liệu, báo cáo và kiểm thử. Chạy npm test tại máy phát triển, 103 kiểm thử đạt và 1 kiểm thử chuyển đổi PostgreSQL bị bỏ qua do thiếu cấu hình cơ sở dữ liệu thử nghiệm.
- Đã đọc phản hồi công khai ở trang chủ, Ngày hội, Trường học, Đánh giá, Cuộc thi và Tin tức. Cả sáu trả HTTP 200, đúng mã triển khai hiện hành và có thẻ noindex, nofollow. Trang Ngày hội trả về một liên kết chi tiết ngày hội duy nhất trong HTML tại thời điểm kiểm tra. Chưa có danh sách 10 điểm được phê duyệt để kết luận về dữ liệu.
- Chưa kiểm thử bằng tài khoản thật của từng vai trò, chưa chạy tải, diễn tập mất mạng, kiểm tra khôi phục sao lưu, đo tốc độ trên thiết bị thực hoặc đánh giá đầy đủ WCAG, MFA, cảnh báo và cấu hình hạ tầng. Các mục này cần bằng chứng riêng theo NFR-01 đến NFR-12.
- Chưa tính thanh toán, chứng chỉ, CRM mặc định và chỉ tiêu sản xuất nội dung truyền thông là chức năng thiếu. Cần chốt Q-03, Q-07, Q-08, Q-15 đến Q-20 trước khi quyết định thay đổi luồng đang vận hành. GA4, gửi tin, livestream và chatbot cần duyệt phạm vi riêng.

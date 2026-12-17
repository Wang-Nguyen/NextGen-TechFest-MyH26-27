# Hoạt động trải nghiệm và đánh giá năng lực

Ngày kiểm tra 17/12/2026 · Nền mã nguồn `4d6efe3` · Bản làm việc cục bộ

## Phạm vi và quyết định

Ba cụm có 16 hoạt động. Danh mục và hướng dẫn mặc định nằm trong `lib/experience-model.ts`. Cấu hình tùy chỉnh được lưu theo từng hoạt động. Các nhiệm vụ thực hành mặc định mở đăng ký cá nhân, chưa giới hạn suất hoặc thời hạn. Cụm C mặc định nhận thêm liên kết HTTPS. Mỗi hoạt động dùng ảnh minh họa của cụm tương ứng. Cần rà cấu hình trước khi đưa vào sử dụng.

Theo quyết định của chủ dự án, giữ nguyên đăng nhập Microsoft 365, giới hạn IP và quyền hiện có. Cổng hiện chỉ cấp phiên quản trị Microsoft cho QuangND. Có thể thử phân công và kiểm tra quyền Mentor bằng kiểm thử nghiệp vụ. Chưa thể đăng nhập trình duyệt bằng danh tính Mentor hay giáo viên riêng. **Để trống phân công khi Admin trực tiếp chấm**. Nếu đã phân công thì cần tất cả Mentor hoàn tất trước khi công bố. Có thể gỡ phân công trước khi bắt đầu chấm. Khi đã có bài đang chấm hoặc đã chấm chưa công bố, hệ thống khóa thay đổi Mentor, tiêu chí và cách tổng hợp cho hoạt động đó.

## Luồng sử dụng

1. Tại **Đánh giá năng lực → Hoạt động trải nghiệm**, mở Cấu hình từ bảng. Đặt hướng dẫn, hình thức, địa điểm, điều kiện có suất, số suất, thời hạn và giới hạn minh chứng. Giờ nhập tính theo giờ Việt Nam. Tùy chọn mở đăng ký chỉ kiểm soát đăng ký mới. Giờ mở nhiệm vụ và hạn nộp điều khiển việc gửi bài.
2. Với AI Quest, tạo bản nháp từ 20 câu đầu của bộ năng lực số sẵn có, thời gian 12 phút. Rà soát câu hỏi và mở đề trong Ngân hàng bộ đề. Chọn đề đó ở cấu hình Bài test năng lực số. Có thể thay bằng đề số khác đang công bố, có hẹn giờ đúng 12 phút và 20 câu. Thời gian làm bài, giới hạn lượt, chấm tự động và công bố do module trực tuyến hiện có quản lý. Không tự công bố mẫu. Sau khi có đăng ký, không đổi đề, điều kiện điểm tổ chức hay hình thức.
3. Người tham gia mở **Chương trình nổi bật** tại Trang chủ hoặc Ngày hội, mở cụm và xác nhận đăng ký. Khi cần đăng nhập, đích quay về là hoạt động trên trang Ngày hội. Hệ thống dùng tên tài khoản, mã suất hiện có hoặc mã học sinh, sau đó mới dùng mã dự phòng. Tài khoản chưa có tên được nhận diện qua email trong bảng quản trị.
4. Với đội thi, đội trưởng chọn đội đã khai ở đăng ký Cuộc thi. Hệ thống đọc tên, email, trường và lớp từ câu trả lời đội, liên kết thành viên bằng tài khoản đã xác thực, kiểm tra điều kiện và tính suất từng người trong một giao dịch. Đội trưởng nộp một bài. Điểm đội không ghi thành điểm cá nhân. Trường/lớp không có trong nguồn sẽ để trống. Với cá nhân, trường được lấy từ suất tại điểm hoặc liên kết trường của tài khoản.
5. Tại **Hồ sơ cá nhân → Chương trình đã đăng ký**, mở nhiệm vụ. Chụp ảnh bằng camera sau nếu trình duyệt hỗ trợ hoặc chọn nhiều ảnh. Xem trước, xóa, thay, đưa ảnh lên trước, thêm ghi chú, lưu nháp hoặc xác nhận nộp. Bài thực hành cần ít nhất một ảnh hoặc một liên kết HTTPS khi được phép. Nháp đã lưu có thể mở sau khi tải lại. Cần bấm Lưu bản nháp để giữ nội dung khi đóng trang. Khi mất mạng, các ảnh trong phiên và nội dung nhập vẫn còn để thử lại.
6. Vào bảng hoạt động, nhấn tên để xem người tham gia, tìm theo mã, tên, trường, lớp hoặc đội, lọc theo Mentor, trạng thái, công bố và ngày đăng ký. Xuất Excel sử dụng cùng truy vấn và quyền, gồm tất cả trang phù hợp. Bảng phân trang 10 dòng. Số người đăng ký và đã nộp tính theo thành viên, số bài chờ và đã chấm tính theo bài. Tỷ lệ hoàn thành thực hành dựa trên số thành viên đã có kết quả công bố, bài số dựa trên lượt đã nộp.
7. Chọn Xem bài để xem các lần nộp, phóng to, xoay, chuyển ảnh và chấm. Dùng tiêu chí dạng mỗi dòng một tên, dấu hai chấm và số điểm tối đa. Nhập điểm nguyên trong phạm vi từng tiêu chí. Cụm B cần thêm số giây, độ chính xác phần trăm và số lượt. Lưu điểm giữ trạng thái đang chấm. Yêu cầu bổ sung cần nhận xét, mở lại quyền nộp và giữ bản đã gửi. Hoàn tất chấm điểm chốt đánh giá từng người. Khi công bố, máy chủ dùng điểm hoàn tất mới nhất của mỗi Mentor theo cách tổng hợp đã chọn, hoặc điểm hoàn tất của quản trị viên khi không phân công. Sau khi công bố, điểm bị khóa. Chỉ điểm, kết quả thực hiện và nhận xét công khai được đưa vào hồ sơ năng lực.
8. Danh sách thiếu bài dùng các suất trong `ops_roster` thuộc phạm vi truy cập, loại điểm đã xóa. Một học sinh được cấp suất ở hai ngày hội có thể tính hai lần. Nếu cấu hình AI Quest có điểm cụ thể, chỉ xét suất ở điểm đó. Bản ghi hoàn tất trong `ops_progress` hoặc lượt trực tuyến đã nộp được tính hoàn thành. Với AI Quest đã liên kết đề, lượt trực tuyến phải thuộc đúng đề đó. Nếu chưa liên kết, tính theo loại bài. Không dùng số người tự đăng ký để thay thế danh sách được yêu cầu.

## Kiến trúc, dữ liệu và quyền

Tái sử dụng Next.js App Router, Server Actions, hồ sơ Google, cookie quản trị giới hạn đường dẫn, kiểm tra mạng quản trị, RBAC, phân vùng điểm/trường, dữ liệu suất và đội thi, kho trắc nghiệm, `ops_audit`, giới hạn tần suất, Sharp, bảng quản trị, RowDetailsDialog và thư viện xuất Excel. Không tạo hệ thống thi hay mô phỏng drone mới.

| Bảng mới | Mục đích |
|---|---|
| ops_experiences | Cấu hình, tiêu chí, điểm tổ chức, liên kết phiên bản đề và số lần sửa |
| ops_experience_mentors | Phân công theo hoạt động |
| ops_experience_work | Chủ bài, đội, thời gian đăng ký, trạng thái bài, phiên bản, thời điểm và kết quả công bố |
| ops_experience_members | Đăng ký duy nhất theo hoạt động và email, liên kết từng thành viên |
| ops_experience_versions | Ghi chú, liên kết và mốc nộp theo phiên bản |
| ops_experience_images | WebP và thumbnail dạng BLOB hoặc BYTEA có khóa ngoại tới bài |
| ops_experience_photos | Liên kết ảnh theo phiên bản và thứ tự |
| ops_experience_marks | Lịch sử điểm, tiêu chí, nhận xét, người chấm và yêu cầu bổ sung |

Đăng ký được xác định bởi bản ghi thành viên, trạng thái làm bài nằm ở bài chung, kết quả chính thức có cột công bố riêng. Dùng giao dịch ghi hiện có, khóa duy nhất và phiên bản để tránh đăng ký trùng, ghi đè bài hay điểm cũ. Gửi lại cùng yêu cầu đăng ký trả về bài đã có, gửi lặp bài chính thức bị chặn. Tải lại khi nhận thông báo bản ghi đã thay đổi. Các thao tác cấu hình, phân công, lưu điểm, yêu cầu bổ sung, hoàn tất, công bố và xuất Excel ghi nhật ký.

| Điểm vào | Kiểm soát |
|---|---|
| Server Actions `enroll`, `sendPhoto`, `saveWork` | Phiên người tham gia, tần suất, điều kiện, quyền chủ bài, trạng thái, thời hạn và kiểm tra dữ liệu |
| Server Actions `manage`, `openWork` | Phiên quản trị, phạm vi IP và quyền module, phân công, phiên bản và thang điểm phía máy chủ |
| GET `/trai-nghiem/anh/[id]` | Chủ bài hoặc thành viên đội với ảnh đã nộp |
| GET `/quyen-quan-tri-admin/trai-nghiem/anh/[id]?staff=1` | Đúng phạm vi cookie quản trị, kiểm tra quyền trên bài đã nộp. Thêm `thumb=1` cho ảnh nhỏ. Chỉ quản lý có tùy chọn tải file |
| GET `/quyen-quan-tri-admin/trai-nghiem/xlsx` | Cùng kiểm tra quyền hoạt động và bộ lọc với bảng người tham gia |

Không dùng tên tệp gốc làm đường dẫn. Ảnh giới hạn mặc định 10 ảnh, 10 MB mỗi ảnh, cho phép cấu hình 1–20 ảnh và 1–10 MB. Hỗ trợ JPEG, PNG và WebP. Trình duyệt xử lý lần lượt, nén ảnh lớn nếu được hỗ trợ, cho phép thử lại từng ảnh. Máy chủ đối chiếu MIME với định dạng giải mã, giới hạn 50 triệu pixel, từ chối ảnh động nhiều khung, xoay theo EXIF, mã hóa lại WebP tối đa 2200 px và tạo thumbnail tối đa 300 px. Không giữ metadata GPS. Ảnh chưa gắn vào phiên bản được dọn theo lô khi có lượt tải mới sau 24 giờ. Ảnh thừa của bài được dọn khi nộp chính thức. Không lưu Base64 hay tệp lâu dài trên ổ tạm. API ảnh trả về private, no-store. Người được xem ảnh vẫn có thể chụp màn hình. Giới hạn tải file không phải cơ chế chống sao chép.

## Kiểm thử

- `npm.cmd run typecheck` và `npm.cmd run build` thành công. Build dùng đường dẫn SQLite tạm và không kết nối production.
- `npm.cmd run lint -- --ignore-pattern "public/tinymce/**"` không có lỗi, còn hai cảnh báo có sẵn về img trong `app/festival-ui.tsx` và `app/program-public.tsx`. Thư mục bị loại chứa thư viện TinyMCE sinh tự động.
- `npm.cmd test` với `TECHFEST_TEST_POSTGRES_URL` tới PostgreSQL 17 cục bộ đạt 111/111. Có kiểm tra nhập SQLite, nâng cấp lại, giữ dữ liệu cũ, ghi ảnh và đọc ảnh qua kết nối PostgreSQL mới, đăng ký trùng, điều kiện, quyền đội trưởng, liên kết đội, ảnh giả, ảnh riêng tư, hai lần chấm cùng phiên bản, lịch sử bổ sung, khóa điểm, điểm đội, mẫu số suất và AI Quest trên bộ máy thi hiện tại.
- Playwright đạt 10/10 kiểm thử được chọn trong 3,1 phút ở lượt cuối. Chưa chạy toàn bộ bộ kiểm thử trình duyệt. Playwright dùng Chromium với SSO mô phỏng của dự án. Luồng mới thực hiện đăng ký, mất mạng khi tải ảnh và thử lại, kết hợp input camera và thư viện, xóa/thay ảnh, nháp và tải lại, chặn ảnh với phiên ngoài, nộp, mở cấu hình và Excel, giải mã ảnh trong cửa sổ chấm, xoay/phóng to, bổ sung, nộp lại và công bố điểm 81/100 về hồ sơ. Kiểm tra ở 375, 820 và 1366 px. Có kiểm thử hồi quy tin tức, giao diện công khai, đăng nhập quản trị, trắc nghiệm, ghi nhận bài tại điểm, xuất bản tài liệu, phản hồi đăng ký và QR.
- Đã sửa lỗi ảnh Mentor do cookie giới hạn đường dẫn và lỗi đối tượng SQLite không truyền được qua Server Action. Sửa nút QR bị co trong bảng đánh giá, kiểm tra 6 nút hiển thị thay vì đếm cả nút ẩn trong dialog.
- Chưa thử camera vật lý, quyền camera trên iOS/Android, HEIC/HEIF, tài khoản Mentor thật, kiểm thử tải đông người, khởi động lại toàn dịch vụ Railway hay tính bền vững qua redeploy thật. Xung đột điểm được kiểm tra bằng hai yêu cầu dùng cùng số phiên bản. Chưa đo hiệu năng khi tải nhiều đồng thời. Không có game mô phỏng, camera riêng hoặc tự động chấm ảnh.

## Migration và triển khai khi được phép

1. Không yêu cầu secret hay biến môi trường mới. Giữ `TECHFEST_DATABASE_URL` hoặc `DATABASE_PATH` hiện có. Biến `TECHFEST_TEST_POSTGRES_URL` chỉ dành cho PostgreSQL thử nghiệm localhost được phép tạo database riêng. Không trỏ kiểm thử vào production.
2. Sao lưu PostgreSQL hoặc SQLite bằng cơ chế snapshot nhất quán. Kiểm tra bản sao lưu phục hồi được. Xác nhận kho ảnh có đủ dung lượng và chính sách lưu giữ dữ liệu học sinh. Thử trước trên bản sao staging.
3. Dùng Node theo package.json, chạy `npm ci`, lint, typecheck, kiểm thử và build. Khi khởi động `npm start`, luồng kết nối PostgreSQL hiện có tự áp dụng migration 20 → 21 trong giao dịch. SQLite tạo bảng nếu chưa tồn tại khi khởi tạo module. Không có lệnh SQL thủ công bắt buộc. Xác minh đủ tám bảng, phiên bản PostgreSQL 21, số lượng tài khoản, suất và lượt thi cũ.
4. Trước khi cho đăng ký thật, xác nhận thời gian, đối tượng, hạn mức và người chấm. Kiểm tra tài khoản thử nghiệm A và B, chặn B xem ảnh riêng của A, đảo thứ tự ảnh, lưu và mở lại sau khi khởi động lại staging. Thử cấp suất đúng/sai điểm, chọn đội, hai lượt lưu cùng bản, yêu cầu bổ sung và kiểm tra chỉ điểm đã công bố xuất hiện. Thử cả hai hệ điều hành di động và kiểm tra từ chối quyền camera vẫn chọn được ảnh thư viện.
5. Rollback an toàn bằng cách dừng ghi, giữ bản sao trạng thái 21 và phục hồi snapshot trước nâng cấp sang database tách biệt để chạy bản cũ. Bản mã 20 từ chối schema 21. Không hạ số phiên bản thủ công hay xóa bảng chứa bài làm. Nếu đã có dữ liệu mới, giữ nguyên bản 21 để đối soát trước khi chuyển lưu lượng.

Không push GitHub, không deploy Railway và không chạy migration production trong đợt này.

## Tệp tạo mới

- `app/quyen-quan-tri-admin/trai-nghiem/access.ts`
- `app/quyen-quan-tri-admin/trai-nghiem/actions.ts`
- `app/quyen-quan-tri-admin/trai-nghiem/anh/[id]/route.ts`
- `app/quyen-quan-tri-admin/trai-nghiem/editor.tsx`
- `app/quyen-quan-tri-admin/trai-nghiem/panel.tsx`
- `app/quyen-quan-tri-admin/trai-nghiem/xlsx/route.ts`
- `app/trai-nghiem/actions.ts`
- `app/trai-nghiem/anh/[id]/route.ts`
- `app/trai-nghiem/catalog.tsx`
- `app/trai-nghiem/experience.css`
- `app/trai-nghiem/forms.tsx`
- `app/trai-nghiem/gallery.tsx`
- `app/trai-nghiem/profile.tsx`
- `lib/experience-list.ts`
- `lib/experience-model.ts`
- `lib/experience-schema.cjs`
- `lib/experience-schema.d.cts`
- `lib/experience.ts`
- `docs/audit/HOAT-DONG-TRAI-NGHIEM-2027.md`

## Tệp chỉnh sửa

- `app/ngay-hoi/page.tsx`
- `app/page.tsx`
- `app/quyen-quan-tri-admin/admin.css`
- `app/quyen-quan-tri-admin/page.tsx`
- `app/quyen-quan-tri-admin/panels.tsx`
- `app/registration-qr-dialog.tsx`
- `app/tai-khoan/page.tsx`
- `lib/access-context.ts`
- `lib/admin-operations.ts`
- `lib/postgres-migration.cjs`
- `lib/store.ts`
- `tests/e2e/registration.spec.ts`
- `tests/unit/admin-operations.test.ts`
- `tests/unit/database-migrations.test.ts`

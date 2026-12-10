# Kiểm định SQLite và PostgreSQL

- 13 bảng tài khoản và phiên từ `lib/store.ts` gồm `admin_authenticators`, `admin_sessions`, `authenticator_challenges`, `email_send_limits`, `google_participants`, `microsoft_participants`, `participant_authenticators`, `participant_email_changes`, `participant_password_resets`, `participant_profiles`, `participant_sessions`, `registration_consents`, `registrations`.
- 46 bảng vận hành từ `lib/admin-operations.ts` gồm `ops_article_categories`, `ops_article_category_links`, `ops_article_covers`, `ops_article_images`, `ops_assignments`, `ops_audit`, `ops_banks`, `ops_bootstrap_admin_overrides`, `ops_career_paper_answers`, `ops_content`, `ops_content_reviewers`, `ops_contest_submissions`, `ops_entries`, `ops_group_details`, `ops_groups`, `ops_locked_bootstrap_admins`, `ops_marks`, `ops_profile_editors`, `ops_profiles`, `ops_program_attendance`, `ops_program_endings`, `ops_program_images`, `ops_program_registrations`, `ops_progress`, `ops_progress_history`, `ops_removed_sites`, `ops_removed_tracks`, `ops_roster`, `ops_school_members`, `ops_schools`, `ops_site_editorial`, `ops_site_reviews`, `ops_site_versions`, `ops_sites`, `ops_slots`, `ops_staff`, `ops_staff_sessions`, `ops_super_admins`, `ops_totp`, `ops_track_approvals`, `ops_track_editorial`, `ops_tracks`, `ops_zone_schools`, `ops_zone_sites`, `ops_zones`, `staff_authenticators`.
- PostgreSQL dùng thêm marker `techfest_schema`. Các cột, khóa ngoại và chỉ mục nằm trong DDL của hai module. Xem [README](../../README.md) cho sơ đồ và từ điển hiện có.

## Khởi tạo và nâng cấp

- SQLite kiểm tra riêng từng cột đồng ý chính sách. Mã QR đã cấp được giữ nguyên. Các hàng còn mã NULL được bổ sung dưới giao dịch ghi sau khi bảo đảm index duy nhất.
- PostgreSQL nhập lần đầu từ SQLite đã khởi tạo vào DB trống. Ứng dụng kiểm tra integrity và khóa ngoại, sao lưu SQLite, đối chiếu số dòng, đồng bộ identity và chạy migration trong một giao dịch.
- Schema v15 đảm bảo các cột dùng để sắp xếp và trường phiên bản biểu mẫu. Phiên bản cũ chưa từng được ghi giữ NULL để bảo toàn ý nghĩa dữ liệu.
- Adapter PostgreSQL dùng advisory lock cho migration và giao dịch ghi. Khi URL PostgreSQL được cấu hình, lỗi kết nối được truyền từ adapter.

## Luồng dữ liệu

```mermaid
flowchart LR
  Browser --> Next[Next App Router]
  Next --> OAuth[Google và Microsoft OIDC]
  Next --> Store[store và admin-operations]
  Store --> SQLite[(SQLite)]
  Store --> Worker[PostgreSQL worker]
  Worker --> PostgreSQL[(PostgreSQL)]
  SQLite -->|Nhập lần đầu| PostgreSQL
  Next --> Mail[Email]
```

Kết quả runtime nằm trong [TEST_MATRIX.md](TEST_MATRIX.md).

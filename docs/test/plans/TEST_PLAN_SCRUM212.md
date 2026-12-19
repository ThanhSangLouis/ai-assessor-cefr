# Kế hoạch kiểm thử SCRUM-212: phân trang và lọc theo thời gian ở danh sách học viên

Tính năng: ba danh sách của học viên lật trang 10 dòng một trang và lọc theo Tất cả, Hôm nay, Tuần này (từ thứ Hai), Tháng này (từ ngày 1), Tuỳ chọn (từ ngày – đến ngày):

- `/credits`: tab "Lượt đã dùng" và "Đơn mua lượt" (máy chủ: `/api/v1/me/credits/history`, `/api/v1/me/credit-orders`).
- `/my-responses`: lịch sử nộp bài (máy chủ: `/api/v1/me/responses/page`).
- `/my-progress`: mục "Từng bài" (lọc và lật trang trên dữ liệu đã tải của `/api/v1/me/progress`).

Trang giảng viên (đã có lọc ngày/tuần/tháng/tuỳ chọn ở Hàng chờ chấm và Thống kê): thêm lật trang 25 dòng cho danh sách lớp, sinh viên trong lớp và ngân hàng đề. Lật trang ở cả hai vai trò gọn lại thành `1–10 trong 13 ‹ ›`.

Mã nguồn: `src/aicefr/api/period.py`, `storage/activity.py` (`day_window`), ba hàm `*_page` ở kho dữ liệu, `static/list_filter.js`, `static/list_filter.css`, `frontend/src/ui/period.ts`, `frontend/src/ui/PeriodFilter.tsx`.

## Rủi ro

| Rủi ro | Cách giảm |
| --- | --- |
| Lệch ngày vì giờ lưu là UTC, người học đọc giờ Việt Nam | Ngày bắt đầu lúc 00:00 +07 (17:00 UTC hôm trước); test biên ở cả máy chủ và giao diện |
| Khoảng tuỳ chọn sai làm máy chủ lỗi hoặc trả rỗng khó hiểu | Giao diện báo bằng lời và giữ khoảng tốt gần nhất; máy chủ trả 422 kèm câu tiếng Việt |
| Lộ dữ liệu người khác | Truy vấn luôn lọc theo tài khoản đang đăng nhập; test tài khoản thứ hai thấy rỗng; chưa đăng nhập trả 401 |
| Truy vấn chậm khi danh sách dài | Dùng chỉ mục `(account_id, created_at)` sẵn có của `response` và `run_ledger`; `limit` tối đa 50 |
| Thanh lọc tràn ngang trên điện thoại | E2E đo trang không cuộn ngang ở 375 px; năm nút xuống hai dòng trên màn hẹp |

## Test case

| Mã | Tầng | Nội dung | Hàm test |
| --- | --- | --- | --- |
| TC-LS-U01 | unit | Ngày Việt Nam bắt đầu 17:00 UTC hôm trước | `tests/test_scrum212_student_lists.py::test_a_vietnamese_day_starts_at_five_in_the_afternoon_utc_the_day_before` |
| TC-LS-U02 | unit | Đầu mở bị bỏ khỏi truy vấn | `test_an_open_end_leaves_that_side_out` |
| TC-LS-U03 | unit (vitest) | Hôm nay, tuần từ thứ Hai, tháng từ ngày 1, biên nửa đêm, khoảng sai | `frontend/src/ui/period.test.ts` |
| TC-LS-I01 | API, MongoDB thật | Lượt đã dùng lọc theo ngày, tính cả hai đầu (biên 16:59:59Z / 17:00:00Z) | `test_runs_spent_are_filtered_by_vietnamese_day_both_ends_counted` |
| TC-LS-I02 | API | Lật trang mới nhất trước, `total` không đổi giữa các trang | `test_runs_spent_come_a_page_at_a_time_newest_first` |
| TC-LS-I03 | API, âm | Người khác không thấy | `test_another_learners_runs_are_never_listed` |
| TC-LS-I04 | API, âm | Ngày đầu sau ngày cuối, quá 366 ngày: 422 có lời | `test_a_range_that_cannot_be_read_is_refused_in_words` |
| TC-LS-I05 | API, biên | `limit` 0 và 51, `offset` âm, ngày sai định dạng: 422 | `test_paging_out_of_bounds_is_refused` |
| TC-LS-I06 | API, âm | Chưa đăng nhập: 401 | `test_lists_need_a_login` |
| TC-LS-I07 | API | Đơn mua lượt lọc và lật trang | `test_paid_orders_are_filtered_by_day_and_paged` |
| TC-LS-I08 | API | Bài đã nộp lọc, đầu mở, lật trang | `test_responses_are_filtered_by_day_and_paged` |
| TC-LS-E01 | E2E | `/credits`: 10 dòng, Trang sau, Hôm nay, Tuỳ chọn, khoảng sai báo lỗi, khoảng rỗng | `tests/e2e/test_scrum212_lists_e2e.py::test_runs_spent_come_ten_a_page_and_filter_by_day` |
| TC-LS-E02 | E2E | `/my-responses`: đếm, lật trang, Hôm nay, Tuỳ chọn, khoảng rỗng | `test_responses_come_ten_a_page_and_filter_by_day` |
| TC-LS-E03 | E2E | Điện thoại 375 px không cuộn ngang | `test_the_filter_fits_a_phone` |
| TC-LS-E04 | E2E | Lớp 30 sinh viên: trang 25 và trang 5, mũi tên tắt ở hai đầu | `tests/e2e/test_teacher_e2e.py::test_a_large_class_lists_its_students_25_a_page` |

## Không làm

- `/my-classes`, `/practice`, `/account`: vài thẻ lớp, bài học theo thứ tự lộ trình, vài phiên đăng nhập; không có trục thời gian cần lọc.
- Giảng viên: lớp, sinh viên, đề, lộ trình không có trục thời gian; lộ trình là cây bài học, không lật trang.

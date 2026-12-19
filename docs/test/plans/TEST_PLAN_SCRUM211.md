# Kế hoạch kiểm thử SCRUM-211: hướng dẫn lần đầu cho học viên

Tính năng: lần đầu một tài khoản học viên mở ứng dụng trên trình duyệt, một hộp hướng dẫn đi qua các mục chính (Lộ trình học, Nộp bài, Kết quả, Lớp của tôi, Lượt của tôi nếu có tính lượt, Tài khoản) với nút Tiếp, Quay lại, Bỏ qua. Mã nguồn: `src/aicefr/api/static/tour.js`, `tour.css`, `templates/base.html`.

## Rủi ro

| Rủi ro | Cách giảm |
| --- | --- |
| Hộp che ứng dụng, người học không thoát được | Bỏ qua, Esc, nút cuối đều đóng và ghi nhớ (TC-TR-E02, E03) |
| Hiện lại mỗi lần mở trang | Ghi `su-tour-v1:<mã tài khoản>` vào localStorage; không có localStorage thì không hiện (TC-TR-E01) |
| Chỉ vào mục không có trên màn hình | Màn hẹp chỉ vào thanh tab dưới; mục chỉ có trong menu ẩn thì hộp nằm giữa; mục không tồn tại thì bỏ bước (TC-TR-E04) |
| Giảng viên, quản trị cũng thấy | Máy chủ chỉ bật `tour` trong dữ liệu khung (`shell-boot`, D136) cho học viên không dùng mật khẩu tạm (TC-TR-E05) |
| E2E cũ bấm nhầm vào lớp phủ | `quiet_tour` trong `tests/e2e/test_practice_e2e.py` đánh dấu đã xem cho mọi context dùng chung |

## Test case

Tầng E2E, `tests/e2e/test_tour_e2e.py`. Tiêu chí lấy từ SCRUM-211.

| Mã | Hàm test | Tiêu chí | Loại | Kiểm tra |
| --- | --- | --- | --- | --- |
| TC-TR-E01 | `test_a_new_student_walks_the_tour_once_and_opens_it_again_from_the_menu` | Hiện một lần; xem lại từ menu | Thuận | Bước 1 hiện khi vào lần đầu, Tiếp tới cuối, vùng sáng trùng mục ở thanh bên, tải lại không hiện, "Xem hướng dẫn" mở lại |
| TC-TR-E02 | `test_the_keyboard_moves_the_tour_and_escape_skips_it_for_good` | Bàn phím | Biên | Mũi tên chuyển bước, Tab không ra khỏi hộp, Esc đóng và không hiện ở trang sau |
| TC-TR-E03 | `test_skip_closes_the_tour_and_a_clicked_page_behind_it_does_not_react` | Bỏ qua | Âm | Bấm ra ngoài hộp không đóng và không bấm trúng trang; Bỏ qua đóng hẳn |
| TC-TR-E04 | `test_on_a_phone_the_tour_points_at_the_tab_bar` | Màn hẹp | Biên | 390 × 844: vùng sáng ở thanh tab, hộp nằm trên thanh tab; "Lớp của tôi" không có trên thanh tab nên hộp nằm giữa |
| TC-TR-E05 | `test_staff_see_no_tour` | Chỉ học viên | Âm | Giảng viên không có `data-tour`, không có hộp, không có mục "Xem hướng dẫn" |

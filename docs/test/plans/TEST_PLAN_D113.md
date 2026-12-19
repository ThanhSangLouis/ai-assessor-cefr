# Kế hoạch và kết quả kiểm thử D113 — Bài học dễ theo bậc: mô tả tranh và khung câu

| Thuộc tính | Giá trị |
| --- | --- |
| Thay đổi | D113: thang bài A1–B1 có bước mô tả tranh và khung câu; A1–A2 bắt đầu từ đoạn mẫu, nói tự do hai lượt, chấm mức Dễ, cần 60 % số bước; 9 tranh tự vẽ; nâng cấp bài mẫu tại chỗ (FR-105) |
| Phiên bản mã | nhánh `feat/sang/lesson-ladder` |
| Người lập | Võ Thanh Sang |
| Ngày | 28/11/2026 |

## 1. Mục tiêu

1. **Không còn bước nhảy** từ một hai câu lên bài nói dài ở A1–B1.
2. **Người mới bắt đầu từ mẫu**: mọi bài A1–A2 mở đầu bằng đọc to.
3. **Các bài khác nhau**: bài liền nhau không cùng một thang.
4. **Ảnh an toàn**: chỉ tệp tĩnh có trong repo, không đường dẫn lạ.
5. **Không mất công giáo viên**: nâng cấp chỉ thay bài mẫu chưa ai sửa.

## 2. Các tầng

| Tầng | Kiểm cái gì | Môi trường | Lệnh |
| --- | --- | --- | --- |
| Unit + repository | Thang bài theo bậc, bài mẫu, ảnh tĩnh, nâng cấp bố cục | Python, MongoDB của bộ test | `pytest tests/test_d113_lesson_ladder.py` |

## 3. Truy vết tiêu chí chấp nhận

| Tiêu chí chấp nhận | Test case |
| --- | --- |
| AC-105.1 | TC-LD-U01, TC-LD-U02, TC-LD-U03 |
| AC-105.2 | TC-LD-U04 |
| AC-105.3 | TC-LD-U05 |
| AC-105.4 | TC-LD-U06 |
| AC-105.5 | TC-LD-U07 |
| AC-105.6 | TC-LD-U08 |
| AC-105.7 | TC-LD-U09 |
| AC-105.8 | TC-LD-U10 |

## 4. Test case

| Mã | Test | Truy vết | Kết quả mong đợi |
| --- | --- | --- | --- |
| TC-LD-U01 | `test_picture_and_frame_sit_between_the_short_steps_and_the_long_talk` | AC-105.1 | A1, A2, B1: tranh sau từ khoá, khung câu sau tranh, trước dàn ý; bậc có hướng dẫn; mức Dễ ở A1–A2 (chạy với ba bậc) |
| TC-LD-U04 | `test_above_b1_the_picture_and_frame_are_left_out` | AC-105.2 | B2 không có bước tranh, khung câu |
| TC-LD-U05 | `test_a2_outline_keeps_the_lesson_words_at_hand` | AC-105.3 | Dàn ý A2 có đủ từ của bài |
| TC-LD-U06 | `test_every_sample_lesson_up_to_a2_climbs_from_a_model` | AC-105.4 | Mọi bài mẫu A1–A2: bước đầu đọc to, `pass_ratio` 0,6, nói tự do hai lượt |
| TC-LD-U07 | `test_consecutive_a1_a2_lessons_do_not_all_climb_the_same_ladder` | AC-105.5 | Ít nhất 6 thang khác nhau, 8 bài có tranh, 6 bài có khung câu |
| TC-LD-U08 | `test_every_sample_picture_is_shipped_art_with_a_description` | AC-105.6 | Mỗi ảnh là tệp SVG có trong repo, có mô tả, ngân hàng ít nhất 5 từ |
| TC-LD-U09 | `test_only_plain_art_names_become_static_urls` | AC-105.7 | `art:../secret`, `art:Street`, `art:`, `m-123`, `art:a/b` không ra đường dẫn |
| TC-LD-U10 | `test_upgrade_replaces_untouched_sample_lessons_and_keeps_edited_ones` | AC-105.8 | Bài chưa sửa lên phiên bản 2 đúng thang mới; bài giáo viên sửa giữ tên của giáo viên; chạy lại không đổi gì |

TC-LD-U02 và TC-LD-U03 là hai lần chạy còn lại của TC-LD-U01 (B1 và A2), không có hàm riêng.

## 5. Kết quả

| Lệnh | Kết quả |
| --- | --- |
| `pytest tests/test_d113_lesson_ladder.py` | 14 passed (28/11/2026) |
| `pytest -k "lesson or seed or path or step or practice or teach"` | Không còn test lỗi sau khi cập nhật id bước của bài A2 mẫu |

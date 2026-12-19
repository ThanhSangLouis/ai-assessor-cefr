# Kế hoạch và kết quả kiểm thử D119 — Trình độ hiện tại từ các bài gần nhất

| Thuộc tính | Giá trị |
| --- | --- |
| Thay đổi | D119: trình độ hiện tại tính từ 3 đến 4 bài có điểm gần nhất; khoảng tin cậy của một bài không còn tự chuyển bài sang giảng viên; người học thấy một band (FR-106) |
| Phiên bản mã | nhánh `feat/sang/SCRUM-185` |
| Người lập | Võ Thanh Sang |
| Ngày | 07/12/2026 |

## 1. Mục tiêu

1. **Một band cho người học**: báo cáo một bài không hiện khoảng tin cậy, không tô band thứ hai.
2. **Bài sạch không vào hàng đợi**: bài chỉ có khoảng tin cậy chạm hai band ra `COMPLETED`.
3. **Cờ kỹ thuật vẫn chuyển giảng viên**: các mã còn lại của tập kích hoạt giữ nguyên tác dụng.
4. **Trình độ chỉ nêu khi đủ căn cứ**: ít nhất 3 bài, trong 30 ngày, mỗi đề một lần, không tính bài đang chờ giảng viên.
5. **Giảng viên thấy đúng người cần xem**: trình độ cách ngưỡng band không quá 0,25 điểm có nhãn "Sát ngưỡng".
6. **Không lộ dữ liệu**: trình độ chỉ tính từ bài của chính học viên; lớp đã lưu trữ không trả trình độ.

## 2. Các tầng

| Tầng | Kiểm cái gì | Môi trường | Lệnh |
| --- | --- | --- | --- |
| Unit | Hàm `current_level`, tập `REVIEW_TRIGGERS`, hai bộ chấm không gắn `SCORE_NEAR_BOUNDARY` | Python, không cần cơ sở dữ liệu | `pytest tests/test_d119_level.py tests/test_evidence_router.py tests/test_conformal.py tests/test_deberta_scorer.py tests/test_reliability.py` |
| Integration | API Tiến độ, API lớp, truy vấn `level_rows` qua `TestClient` | MongoDB trong bộ nhớ, và MongoDB 7 thật qua `AICEFR_TEST_MONGO` | `AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest tests/test_d119_level.py -m integration` |
| Giao diện (unit) | Câu chữ của dòng "Trình độ hiện tại" | Vitest | `cd frontend && npm run test` |
| E2E | Báo cáo của người học: một band, không có dòng khoảng tin cậy | Playwright, máy chủ uvicorn cục bộ | `pytest tests/e2e/test_ui_depth_e2e.py -k estimated_band` |
| Chạy thật ở localhost | Bản ghi tiếng Anh qua Whisper thật và mô hình thật, rồi xem ba màn hình trên trình duyệt | uvicorn + MongoDB 7 + `../aicefr-models` | Xem mục 6 |

## 3. Truy vết tiêu chí chấp nhận

| Tiêu chí chấp nhận | Test case |
| --- | --- |
| AC-106.1 | TC-LV-U01, TC-LV-I01 |
| AC-106.2 | TC-LV-U02 |
| AC-106.3 | TC-LV-U04, TC-LV-U05, TC-LV-U06 |
| AC-106.4 | TC-LV-U07, TC-LV-U08, TC-LV-U09, TC-LV-U10, TC-LV-I02 |
| AC-106.5 | TC-LV-U03, TC-LV-I04 |
| AC-106.6 | TC-LV-I03, TC-LV-I05 |
| AC-106.7 | TC-LV-R01, TC-LV-R02, TC-LV-R03 |
| AC-106.8 | TC-LV-S01, TC-LV-S02, TC-LV-S03, TC-LV-S04 |
| AC-106.9 | TC-LV-E01 |
| AC-106.10 | TC-LV-F01 |
| AC-106.11 (D120) | TC-LV-U13, TC-LV-I07, TC-LV-E02 |
| AC-106.12 (D120) | TC-LV-I08, TC-LV-R04, TC-LV-E02 |
| AC-106.13 (D120) | TC-LV-I09, TC-LV-I10 |
| AC-106.14 (D120) | TC-LV-U11, TC-LV-I11, TC-LV-E02 |
| AC-106.15 (D120) | TC-LV-U12, TC-LV-I12, TC-LV-F01 |

## 4. Test case

| Mã | Test | Truy vết | Kết quả mong đợi |
| --- | --- | --- | --- |
| TC-LV-U01 | `test_fewer_than_three_responses_state_no_level` | AC-106.1 | 2 bài: trạng thái chưa đủ, không band, không điểm, ghi cần 3 bài |
| TC-LV-U02 | `test_the_level_is_the_mean_of_the_recent_responses_as_one_band` | AC-106.2 | Trung bình làm tròn 2 chữ số, đúng một band |
| TC-LV-U03 | `test_a_level_close_to_a_boundary_is_marked_for_a_teacher` | AC-106.5 | Cách ngưỡng không quá 0,25 thì `near_boundary` đúng; xa hơn thì sai |
| TC-LV-U04 | `test_only_the_newest_four_count` | AC-106.3 | Chỉ 4 bài mới nhất vào trung bình |
| TC-LV-U05 | `test_the_same_task_answered_again_is_one_measurement` | AC-106.3 | Một đề làm lại chỉ tính bài mới nhất |
| TC-LV-U06 | `test_a_response_older_than_the_window_is_who_the_learner_was` | AC-106.3 | Bài cũ hơn 30 ngày bị bỏ |
| TC-LV-U07 | `test_a_score_the_machine_flagged_stays_out_until_a_teacher_settles_it` | AC-106.4 | Chạy với từng mã của `REVIEW_TRIGGERS`: không tính; giảng viên xác nhận thì tính |
| TC-LV-U08 | `test_a_quality_check_that_asked_for_a_human_stays_out` | AC-106.4 | Kiểm chất lượng ở mức cần người nghe lại: không tính |
| TC-LV-U09 | `test_the_old_per_response_boundary_flag_does_not_keep_a_score_out` | AC-106.4 | Bài cũ chỉ mang `SCORE_NEAR_BOUNDARY` vẫn được tính |
| TC-LV-U10 | `test_a_response_without_a_score_is_not_a_measurement` | AC-106.4 | Bài không có điểm không được tính |
| TC-LV-I01 | `test_the_progress_page_states_a_level_only_from_three_responses` | AC-106.1 | `GET /api/v1/me/progress`: 0 và 2 bài chưa đủ; 3 bài có band B1 và điểm trung bình |
| TC-LV-I02 | `test_the_level_reads_what_is_stored_flags_age_and_all` | AC-106.4 | Bài có cờ, bài cũ, bài bị kiểm chất lượng giữ lại không tính; giảng viên xác nhận bài có cờ thì tính với điểm mới |
| TC-LV-I03 | `test_a_level_is_built_only_from_the_learners_own_responses` | AC-106.6 | Bài của người khác không vào trình độ của mình |
| TC-LV-I04 | `test_the_class_roster_shows_each_level_and_marks_the_ones_near_a_boundary` | AC-106.5 | `GET /api/v1/classes/{id}`: mỗi thành viên có `level`; người sát ngưỡng có `near_boundary`; người chưa đủ bài là `null` |
| TC-LV-I05 | `test_an_archived_class_shows_no_level` | AC-106.6 | Lớp đã lưu trữ: `level` là `null` |
| TC-LV-I06 | `test_level_rows_ask_once_for_a_whole_class` | AC-106.5 | `level_rows`: theo tài khoản, mới nhất trước, chỉ bài có điểm, danh sách rỗng trả rỗng |
| TC-LV-R01 | `test_score_near_boundary_alone_no_longer_goes_to_teacher` | AC-106.7 | Chỉ có `SCORE_NEAR_BOUNDARY`: `COMPLETED`, mã vẫn nằm trong danh sách lý do |
| TC-LV-R02 | `test_a_flag_about_the_whole_assessment_still_goes_to_teacher` | AC-106.7 | `SCORE_AGGREGATED`: `REVIEW_REQUIRED` |
| TC-LV-R03 | `test_what_the_scorer_says_about_a_score_reaches_the_router` | AC-106.7 | Điểm đúng ngưỡng qua bộ chấm và router thật: `COMPLETED`; thêm cờ của cả bài thì `REVIEW_REQUIRED` |
| TC-LV-S01 | `test_an_interval_touching_two_bands_no_longer_flags_the_response` | AC-106.8 | Có khoảng tin cậy chạm hai band, không có `SCORE_NEAR_BOUNDARY` |
| TC-LV-S02 | `test_the_same_response_at_a_looser_alpha_touches_fewer_bands` | AC-106.8 | Alpha lỏng hơn cho khoảng hẹp hơn; cả hai không gắn mã |
| TC-LV-S03 | `test_without_a_calibration_there_is_no_interval_and_no_boundary_flag` | AC-106.8 | Không hiệu chuẩn: không có khoảng, không có mã |
| TC-LV-S04 | `test_wide_interval_is_reported_but_does_not_flag_the_response` | AC-106.8 | Fusion: khoảng rộng vẫn đi kèm kết quả, không gắn mã |
| TC-LV-E01 | `test_the_report_marks_the_estimated_band_among_the_six` | AC-106.9 | Bục band: một khối tô đậm, năm khối mờ; không có `.interval-line` |
| TC-LV-F01 | `frontend/src/student/results/level.test.ts` (5 trường hợp) | AC-106.10, AC-106.15 | Đủ bài: band và "Trung bình N bài gần nhất"; chưa đủ: "—" và số **đề** còn thiếu, ít nhất 1; nối thêm lý do khi có đề làm lại hoặc bài chờ giảng viên |
| TC-LV-U11 | `test_a_band_a_teacher_moved_without_a_score_is_no_measurement` | AC-106.14 | Bài đã xác nhận có band khác band của điểm: không tính; band khớp hoặc không lưu band: tính |
| TC-LV-U12 | `test_the_level_says_what_waits_for_a_teacher_and_what_was_answered_again` | AC-106.15 | `waiting` chỉ đếm bài có điểm, trong cửa sổ, chưa xác nhận; `repeats` đếm bài cùng đề cũ hơn |
| TC-LV-U13 | `test_the_level_names_the_responses_it_was_read_from_newest_first` | AC-106.11 | `responses` mới nhất trước, đủ sáu trường, band lấy theo điểm khi bài không lưu band |
| TC-LV-I07 | `test_the_roster_names_the_responses_a_level_was_read_from` | AC-106.11 | `GET /api/v1/classes/{id}`: `level.responses` có `task_title` của đề còn trong ngân hàng, `null` với đề không còn |
| TC-LV-I08 | `test_a_teacher_confirms_or_corrects_a_completed_response` | AC-106.12 | Đồng ý: giữ điểm, bật `teacher_verified`, giữ chủ bài. Sửa điểm: band theo điểm, trình độ đọc điểm mới, một dòng lịch sử. Lần hai: 409, không đổi gì |
| TC-LV-I09 | `test_only_a_waiting_or_a_machine_only_result_takes_a_decision` | AC-106.13 | `REJECTED`, `FAILED`, `QUEUED`, `RUNNING`: 409, bài không đổi |
| TC-LV-I10 | `test_a_completed_response_outside_the_teachers_classes_is_not_theirs_to_decide` | AC-106.13 | Bài của học viên ngoài lớp: 404, bài không đổi |
| TC-LV-I11 | `test_a_band_moved_without_a_score_takes_the_response_out_of_the_level` | AC-106.14 | Giảng viên gửi chỉ band B2 cho bài 3,0: lưu điểm 3,0 và band B2; trình độ còn 2 bài nên không nêu |
| TC-LV-I12 | `test_the_progress_page_says_what_waits_and_what_was_answered_again` | AC-106.15 | `GET /api/v1/me/progress`: một đề làm 3 lần và một bài chờ duyệt cho `count = 1`, `repeats = 2`, `waiting = 1` |
| TC-LV-R04 | `tests/test_review_medium.py::test_two_concurrent_decisions_on_a_completed_result_cannot_both_win` | AC-106.12 | 30 bài `COMPLETED`, hai giảng viên cùng quyết định: đúng 30 quyết định được ghi, mỗi bài một dòng lịch sử |
| TC-LV-E02 | `tests/e2e/test_ui_depth_e2e.py::test_a_teacher_opens_the_responses_behind_a_level_and_confirms_one` | AC-106.11, AC-106.12, AC-106.14 | Danh sách lớp: nhãn band, "Sát ngưỡng", nút "Xem 3 bài" mở 3 bài "Máy chấm"; bài mở ở trang duyệt có đường về lớp; chọn band khác thì hiện dòng nhắc, nhập điểm thì ẩn; lưu xong về lớp, trình độ thành B2, một bài "Đã xác nhận"; mở lại bài đó chỉ đọc |

## 5. Kết quả

| Lệnh | Kết quả |
| --- | --- |
| `pytest tests/test_d119_level.py` | 26 passed (07/12/2026) |
| `pytest --ignore=tests/e2e` (MongoDB trong bộ nhớ) | 1874 passed, 30 skipped, 0 failed (07/12/2026) |
| `AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest --ignore=tests/e2e` (MongoDB 7 thật) | 1874 passed, 30 skipped, 0 failed (07/12/2026) |
| `AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest tests/e2e` (Playwright, cả bộ) | 99 passed, 0 failed (07/12/2026) |
| `cd frontend && npm run typecheck && npm run lint && npm run test` | Không lỗi kiểu, không lỗi lint, 51 test passed (07/12/2026) |
| `ruff check src tests`, `ruff format --check src tests` | Không lỗi (07/12/2026) |

### 5.1. Bổ sung D120 (SCRUM-187, 07/12/2026)

| Lệnh | Kết quả |
| --- | --- |
| `pytest tests/test_d119_level.py tests/test_review_medium.py` (MongoDB trong bộ nhớ) | 51 passed; chạy 3 lần liên tiếp vì có hai test chạy đua |
| `AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest tests/test_ui_traceability.py tests/test_d119_level.py tests/test_review_medium.py tests/test_review_fixes.py tests/test_classes.py tests/test_progress_and_stats.py tests/test_auth.py` (MongoDB 7 thật) | 156 passed, 0 failed |
| Các test mới chạy trên mã trước thay đổi (`PYTHONPATH` trỏ vào mã production) | 8 test mới đều FAILED, đúng như mong đợi |
| `AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest -m e2e tests/e2e/test_ui_depth_e2e.py -k "level_and_confirms or estimated_band"` (Playwright) | 2 passed |
| `cd frontend && npm run typecheck && npm run lint && npm run test` | Không lỗi kiểu, không lỗi lint, 52 test passed |
| `ruff check src tests tools scripts`, `ruff format --check src tests tools` | Không lỗi |
| Xem trên trình duyệt ở localhost (cơ sở dữ liệu `aicefr_level`) | Danh sách lớp: nút "Xem 3 bài" mở ba bài; trang duyệt mở từ lớp có đường về "← Lớp", ô quyết định bật cho bài `COMPLETED`, dòng nhắc hiện khi chọn band khác mà chưa nhập điểm. Không lưu quyết định nào vào cơ sở dữ liệu này |

Chưa chạy ở đợt này: cả bộ `pytest --ignore=tests/e2e` và cả bộ E2E (để CI chạy).

### 5.2. Bổ sung D121 (SCRUM-189, 08/12/2026)

Năm lỗi của lõi chấm (DF-26 đến DF-30 trong `docs/test/DEFECTS.md`). Tiêu chí: AC-06.4, AC-21.4, AC-21a.6, AC-21a.7, AC-30.6, AC-106.16.

| Lỗi | Test mới | Tiêu chí |
| --- | --- | --- |
| DF-26 Silero dùng chung hai luồng | `tests/test_vad.py` (mô hình thay thế phát hiện hai luồng cùng vào; mô hình Silero thật, hai luồng so với chạy lần lượt) | — |
| DF-27 cắt cửa sổ ở 60 giây | `tests/test_windows.py` (5 test cuối), `tests/test_scorer.py::test_the_scorer_states_the_longest_recording_it_scores_whole` | AC-21a.6, AC-21a.7 |
| DF-28 đồng ý với bài không điểm | `tests/test_review_fixes.py` (4 test), `tests/e2e/test_ui_depth_e2e.py::test_a_result_without_a_score_is_scored_or_closed_never_agreed_with` | AC-30.6 |
| DF-29 điểm làm tròn lệch band | `tests/test_scorer.py`, `tests/test_deberta_scorer.py`, `tests/test_windows.py::test_band_cua_diem_gop_la_band_cua_diem_duoc_luu`, `tests/test_d119_level.py` (2 test), `tests/test_review_fixes.py` (2 test về điểm giảng viên nhập) | AC-21.4, AC-106.16 |
| DF-30 QC không đo được nhiễu nền to | `tests/test_audio_qc.py` (5 test) | AC-06.4 |

| Lệnh | Kết quả |
| --- | --- |
| Hai test về điểm giảng viên nhập (`tests/test_review_fixes.py -k "two_decimals or only_the_unrounded"`), trước và sau khi sửa `apply_review` | Trước: 2 failed. Sau: `pytest tests/test_review_fixes.py tests/test_tasks_and_admin.py tests/test_d119_level.py` 105 passed |
| Các test mới chạy trên mã trước thay đổi (`PYTHONPATH` trỏ vào mã production `751c5d8`) | 16 test FAILED đúng như mong đợi; test Silero thật làm chết tiến trình (mã thoát 133); 5 test giữ hành vi cũ PASSED |
| `AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest` trên các tệp test liên quan (lõi chấm, QC, duyệt bài, trình độ, hồ sơ, lớp, tính lượt, sơ đồ, truy vết), MongoDB 7 thật, hai lượt (32 tệp và 20 tệp) | Lượt 1: 655 passed, 3 failed, 20 skipped. Lượt 2: 481 passed, 1 failed, 21 skipped. Bốn test hỏng đều "đồng ý" với bài mẫu không có điểm, tức dựa vào chính DF-28; đã sửa sang đường giảng viên nhập điểm và chạy lại đạt |
| `pytest -m e2e tests/e2e/test_ui_depth_e2e.py -k "without_a_score or behind_a_level"` (Playwright, Chromium) | 2 passed |
| `ruff check src tests`, `ruff format --check src tests`, `eslint src/aicefr/api/static/review_one.js` | Không lỗi |
| Script hai luồng trên một `SileroVad`, bản ghi cục bộ 40 giây: 3 lần trên macOS, 3 lần trong image `aicefr-speech` (Linux) | 6/6 lần không lỗi, kết quả hai luồng trùng với chạy lần lượt. Trước khi sửa: 6/6 lần lỗi hoặc chết tiến trình |
| Pipeline thật (Whisper small, Silero, `fusion_resp_v4`) trên bản ghi tiếng Anh do máy đọc, cắt ở 59,80, 60,00 và 60,20 giây | Cả ba `COMPLETED`, không cửa sổ, điểm ba bản lệch nhau không quá 0,01. Trước khi sửa bản 60,20 giây là `REVIEW_REQUIRED` với 2 cửa sổ |
| QC và pipeline thật với nhiễu trắng thêm vào ở −45, −35, −30, −25 dBFS | `snr_db` có giá trị ở cả bốn mức; mức −25 dBFS ra `REVIEW` kèm `LOW_SNR`. Trước khi sửa ba mức sau để trống và `PASS` |

Chưa chạy ở đợt này: cả bộ `pytest --ignore=tests/e2e` và cả bộ E2E (để CI chạy). Chưa thử với giọng người học, nhiễu phòng học thật, hay trên máy chủ production. Image `aicefr-speech` cục bộ không phải image đang chạy trên production.

## 6. Chạy thật ở localhost (07/12/2026)

Máy chủ uvicorn của nhánh, MongoDB 7 trong Docker (cơ sở dữ liệu riêng `aicefr_level`), Whisper thật (`whisper-mlx`), artifact thật ở `../aicefr-models`. Bản ghi là ba đoạn nói tiếng Anh khoảng 40 giây do máy đọc (`say` của macOS), **không phải giọng người học**: phép thử này chứng minh đường đi của dữ liệu, không chứng minh độ đúng của điểm.

| Bước | Kết quả quan sát |
| --- | --- |
| Nộp 3 bài trên 3 đề, mô hình `ridge_resp_v2` | Cả 3 bài `COMPLETED`, không có mã lý do, dù khoảng tin cậy của mỗi bài chạm 3 band. Trước D119 các bài này là `REVIEW_REQUIRED` |
| `GET /api/v1/me/progress` sau bài thứ 3 | `level.status = "ok"`, `count = 3`, một band |
| Kích hoạt `fusion_resp_v4` (mô hình đang chạy trên production), nộp lại đề `P3` | `COMPLETED`; trình độ vẫn tính 3 bài, bài `P3` mới thay bài `P3` cũ |
| Trang Tiến độ (học viên) | Dòng "Trình độ hiện tại": band và "Trung bình 3 bài gần nhất" |
| Báo cáo một bài (học viên) | Một khối band tô đậm, không có dòng khoảng tin cậy, không có câu "giảng viên sẽ xác nhận" |
| Danh sách lớp (giảng viên) | Cột "Trình độ hiện tại": người đủ bài có band; người sát ngưỡng có nhãn "Sát ngưỡng"; người chưa nộp ghi "chưa đủ bài". Dữ liệu của người sát ngưỡng được ghi thẳng vào cơ sở dữ liệu cục bộ để dựng màn hình |
| Trang duyệt (giảng viên) | Dòng khoảng tin cậy vẫn hiện |

## 7. Chưa kiểm

- Độ đúng của trình độ so với đánh giá của giảng viên trên bài của sinh viên thật: chưa có dữ liệu.
- Máy chủ production: chỉ kiểm sau khi phát hành, qua `/healthz` và trang web, không SSH.
- Bài đã lưu trước D119 không được chuyển trạng thái: bài `REVIEW_REQUIRED` cũ vẫn nằm trong hàng đợi cho tới khi giảng viên duyệt.

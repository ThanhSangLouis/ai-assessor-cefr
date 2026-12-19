# Kế hoạch kiểm thử — Làm lại giao diện (D024)

| Thuộc tính | Giá trị |
| --- | --- |
| Phạm vi | Đợt 5 của `docs/sdd/SPEC_WEB.md`, tiêu chí UX-01..UX-11 |
| Quyết định | D024, chủ dự án duyệt ngày 06/10/2026 |
| Tầng | E2E (Playwright, chỉ chạy trên máy) và tích hợp (TestClient) |
| Mã kiểm thử | `tests/e2e/test_ui_e2e.py`, `tests/test_progress_and_stats.py` |
| Giữ khớp | `tests/test_ui_traceability.py`: mỗi ca trong mã có trong bảng dưới và ngược lại; mỗi UX có ít nhất một ca |

## 1. Vì sao chủ yếu là E2E

Đợt này chỉ đổi giao diện: luật chấm, dữ liệu và API giữ nguyên (trừ trường
`home` trong phản hồi đăng nhập). Thứ cần chứng minh là người dùng **làm được việc
trên màn hình** — nghe lại trước khi nộp, thấy đúng mục điều hướng, bấm được nút
trên điện thoại — nên tầng kiểm thử đúng là trình duyệt thật. Phần máy chủ đổi
(điều hướng theo vai trò) có một ca tích hợp.

Các bất biến mã nguồn của giao diện vẫn nằm ở `tests/test_frontend_contracts.py`
và `tests/test_web.py`; đợt này sửa hai ca ở đó cho khớp cách làm mới:

- `test_dataset_reads_match_the_attributes_written` nay đọc thuộc tính `data-*`
  từ chính các template thay cho danh sách viết tay, nên ngưỡng QC truyền qua
  `data-min-seconds` cũng được kiểm.
- `test_moi_ma_ly_do_deu_co_ten_tieng_viet_tren_man_duyet` nay đọc tên lý do ở
  `frontend/src/shell/services.ts` (`REASON_NAMES`, trước D136 là `common.js`), nơi hàng đợi và trang duyệt dùng chung.

## 2. Ca kiểm thử

| Mã | Hàm kiểm thử | Tiêu chí | Loại | Nội dung |
| --- | --- | --- | --- | --- |
| TC-UI-I01 | `test_signed_in_pages_mark_the_current_nav_item_for_each_role` | UX-01 | Thuận | Mỗi trang của sinh viên và giảng viên có đúng một mục `aria-current`; giảng viên không thấy mục của sinh viên |
| TC-UI-E01 | `test_each_role_sees_only_its_own_navigation_and_lands_on_its_home` | UX-01 | Thuận | Đăng nhập không `next`: sinh viên về Luyện tập với bốn mục, giảng viên về Hàng đợi với ba mục (thêm Lộ trình luyện từ D025); logo về trang chính của vai trò |
| TC-UI-E02 | `test_account_menu_holds_theme_and_sign_out` | UX-01 | Thuận | Menu tài khoản có Đồng thuận, Đăng xuất; đổi giao diện sáng/tối; Esc đóng menu |
| TC-UI-E03 | `test_recording_waits_for_listen_back_before_anything_is_sent` | UX-03 | Âm | Ghi bằng micro giả, dừng: hiện bước nghe lại; bản quá ngắn không nộp được (D092); phím cách và chờ đợi không gửi gì; "Ghi lại" xoá bản ghi, bấm mic ghi tiếp (D093) |
| TC-UI-E04 | `test_uploaded_file_is_heard_back_then_submitted_to_a_report` | UX-04 | Thuận | Chọn file: hiện tên và độ dài 0:35, nút "Chọn file khác"; nộp xong tới báo cáo có bước tiếp và liên kết từng phần |
| TC-UI-E05 | `test_chosen_prompt_sits_above_the_record_button` | UX-05 | Thuận | Chọn đề thứ hai: đề hiện đầy đủ trên nút ghi âm, mã đề gửi đi đổi theo |
| TC-UI-E06 | `test_my_responses_lists_assessments_without_a_kind_filter` | UX-07 | Âm | Một bài đánh giá; đề luyện tập bị từ chối (422) và không còn bộ lọc Đánh giá/Luyện tập (D083) |
| TC-UI-E08 | `test_teacher_opens_the_next_free_response_and_reads_names_not_codes` | UX-08 | Thuận | "Duyệt bài tiếp theo" mở một bài; thẻ máy chấm không còn mã dạng `A_B`; lý do soạn sẵn chèn vào ô lý do |
| TC-UI-E09 | `test_admin_edits_a_threshold_and_the_submit_page_follows` | UX-10 | Thuận | Sửa ngưỡng ngắn nhất 20 → 15 giây: phiên bản mới, trang nộp bài của sinh viên ghi "15 đến" (từ D026, `/` đưa quản trị viên về trang quản trị); trả lại 20 sau ca |
| TC-UI-E10 | `test_admin_activation_asks_first_and_only_compatible_models_offer_it` | UX-10 | Âm | Mô hình không tương thích hoặc hỏng không có nút kích hoạt; bấm kích hoạt rồi Huỷ thì mô hình đang chấm không đổi |
| TC-UI-E11 | `test_phone_student_pages_keep_a_bottom_tab_bar_and_no_sideways_scroll` | UX-02 | Biên | Ở 375 px, bốn trang của sinh viên: điều hướng cố định sát đáy, không cuộn ngang |
| TC-UI-E12 | `test_the_progress_page_prints_as_a_report_not_as_the_screen` | UX-06 | Thuận | Trang Tiến độ: hai nút mỗi nút một dòng; khi in chỉ còn báo cáo một trang (Kết quả, Cần luyện tiếp, Thành tựu, lưu ý không phải chứng chỉ), không còn thẻ, đầu trang hay nút của màn hình, và báo cáo không bị in mờ |
| TC-UI-E14 | `test_a_header_tab_marks_its_section_and_leaves_its_heading_in_view` | UX-02 | Thuận | Trang chủ của khách: bấm tab "Phương pháp", "Giảng viên" thì đúng tab đó mang `aria-current` (một tab), mục cuộn tới dừng dưới thanh header, tiêu đề mục không bị che |
| TC-UI-E13 | `test_the_band_blocks_fit_a_narrow_phone` | UX-02 | Biên | Ở 340 px, sáu khối band 3D của trang Band (cùng quy tắc với khối trên báo cáo) nằm gọn trong màn hình, trang không cuộn ngang |
| TC-UI-E15 | `test_the_word_bands_lead_to_the_ai_rewrite_and_its_new_words` | UX-06 | Thuận, Biên | D125, D126. Báo cáo có điểm: thẻ "Vốn từ trong bài" có dòng A1–A2 chỉ số đếm khi kết quả không giữ từ cơ bản, từ hiện dưới dạng chữ; kết quả giữ từ A1, A2 thì mỗi band một dòng, từ xếp A đến Z, 12 từ, phần còn lại mở bằng "và N từ khác" và đóng bằng "Thu gọn", từ không được giữ chỉ đếm; không viết lại được thì dưới các dòng không có gì; viết lại được thì có nút "AI viết lại bài này ở mức B2", cạnh nút chỉ có giá khi có giá; đã có bản viết lại thì có "Từ mới ở band cao hơn" (đếm đủ, tối đa 12 từ mỗi band và "và N từ khác") và nút "Luyện nói lại 3 lượt" ghi không chấm điểm; bản viết lại không thêm từ thì không có phần từ mới. Trả lời của mô hình ngôn ngữ đặt sẵn trong trình duyệt |
| TC-UI-E16 | `test_back_from_a_report_returns_to_the_submit_page_for_another_take` | UX-06 | Hồi quy | D126. Nộp file, tới báo cáo, bấm Back: về trang Nộp bài (không bị đẩy lại báo cáo cũ), bộ ghi âm ở trạng thái ban đầu, nộp lần nữa ra báo cáo của một bài khác |
| TC-UI-E17 | `test_saying_the_task_again_from_a_report_sends_a_new_answer_to_be_scored` | UX-06 | Hồi quy | D126. Trên báo cáo, "Nói lại đề này" dẫn tới `/?task=<mã đề>`: đúng đề đó, đã ở bước ghi âm; nộp xong có báo cáo mới và danh sách bài có hai bài của đề này |
| TC-UI-E18 | `test_a_learner_report_is_the_result_the_words_and_the_recording` | UX-06 | Thuận | D126. Người học: đúng ba thẻ; có điểm; dòng "ước lượng" ẩn trên màn hình và hiện khi in, bản in có đủ điểm và thẻ vốn từ (trước đây in ra trang trắng); khối "Cần luyện trước" chỉ có nhận xét của khía cạnh yếu nhất kèm tên và một ưu tiên, ba nút với một nút chính; không có ô số đo, nhận xét, danh sách khoảnh khắc, mục tiêu bằng số, chi tiết kỹ thuật. Giảng viên mở cùng báo cáo: các phần đó vẫn còn (đủ hai nhận xét), không có khối "Cần luyện trước", không có nút nói lại. Điểm và nhận xét đặt sẵn trong trình duyệt |
| TC-UI-E19 | `test_preparation_can_be_cancelled_or_finished_early` | UX-03 | Thuận | Bắt đầu đếm ngược chuẩn bị: Huỷ đưa bộ ghi về trạng thái chờ; Nói ngay bắt đầu ghi âm ngay |
| TC-UI-E20 | `test_tc_submit_n03_and_n04_replace_and_pause_a_take` | UX-04 | Thuận | Chọn tệp, bấm Chọn file khác để thay tệp mới và nghe lại rồi tạm dừng |
| TC-UI-E21 | `test_tc_submit_e01_cancelling_a_prompt_change_keeps_the_take` | UX-05 | Biên | Đã chọn tệp ghi âm, bấm đổi đề rồi huỷ thì bản ghi vừa chọn vẫn được giữ |
| TC-UI-E22 | `test_tc_sp_a05_failed_upload_stays_on_the_submit_page` | UX-04 | Âm | Khi máy chủ báo lỗi lúc nộp tệp, màn hình báo lỗi và vẫn ở trang Nộp bài cùng bản ghi đã chọn |
| TC-UI-E23 | `test_tc_result_n04_play_the_submitted_recording` | UX-06 | Thuận | Trên báo cáo kết quả, trình phát phát và tạm dừng được bản ghi đã nộp |
| TC-UI-E24 | `test_a_report_without_a_score_explains_why` | UX-06 | Âm | Bài ở trạng thái chờ duyệt hoặc bị từ chối chỉ hiện lý do tương ứng, không hiện điểm hay band giả |

## 3. Ma trận phủ tiêu chí

| Tiêu chí | Ca kiểm thử |
| --- | --- |
| UX-01 | TC-UI-I01, TC-UI-E01, TC-UI-E02 |
| UX-02 | TC-UI-E11, TC-UI-E13, TC-UI-E14 |
| UX-03 | TC-UI-E03, TC-UI-E19 |
| UX-04 | TC-UI-E04, TC-UI-E20, TC-UI-E22 |
| UX-05 | TC-UI-E05, TC-UI-E21 |
| UX-06 | TC-UI-E04, TC-UI-E12, TC-UI-E15, TC-UI-E16, TC-UI-E17, TC-UI-E18, TC-UI-E23, TC-UI-E24 |
| UX-07 | TC-UI-E06 |
| UX-08 | TC-UI-E08 |
| UX-09 | TC-UI-E08 |
| UX-10 | TC-UI-E09, TC-UI-E10 |
| UX-11 | TC-UI-E07 |

Bộ kiểm thử luyện tập (`tests/e2e/test_practice_e2e.py`, TC-PR-E01..E15) chạy lại
trên bộ ghi âm dùng chung: các ca nộp file, ghi bằng micro giả và chưa đồng
thuận nay đi qua bước nghe lại, nên chúng cũng là kiểm thử hồi quy cho UX-03.

## 4. Cách chạy

```bash
pytest -m e2e tests/e2e
```

Cần `pip install -e ".[e2e]"` và `playwright install chromium`. CI bỏ qua tầng
này (chủ dự án chọn ngày 06/10/2026), nên chạy trên máy trước khi mở PR.

## 5. Giới hạn

- Giao diện tối mới kiểm bằng mắt trên ảnh chụp, chưa có so sánh ảnh tự động.
- Trình đọc màn hình chỉ được kiểm gián tiếp (vai trò, `aria-*`, chữ ẩn), chưa thử
  với NVDA hay VoiceOver.

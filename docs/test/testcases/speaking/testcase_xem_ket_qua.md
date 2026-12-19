# Test Case Report — Xem kết quả bài nói

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Xem kết quả bài nói |
| Phạm vi test | `/responses/{response_id}` · Giao diện QA hoặc Postman theo cột Scope |
| Phạm vi ảnh hưởng (PVAH) | Xem kết quả bài nói. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Màn kết quả](../../../../frontend/src/student/report/ReportScreen.tsx) · [Thẻ kết quả](../../../../frontend/src/student/report/Summary.tsx) · [Trình phát](../../../../frontend/src/student/report/Replay.tsx) · [Điểm và band](../../../../frontend/src/student/report/Summary.tsx) |
| Tổng số test case | 10 |
| Breakdown | Normal: 5 · Abnormal: 4 · Boundary: 0 · Edge: 1 |

### Dữ liệu cần chuẩn bị

| Nội dung | Chi tiết |
| --- | --- |
| Luồng | Học viên chọn đề, ghi âm hoặc tải tệp, nghe lại, nộp bài, theo dõi trạng thái và xem kết quả. Bộ chấm kiểm chất lượng âm thanh, nhận dạng lời nói rồi tính điểm và band khi đủ điều kiện. |
| Vai trò | Hai học viên thử A và B. A là chủ bài; B học ở lớp khác và không có quyền xem bài của A. Dùng tài khoản thử trên môi trường QA. |
| Mốc code | `wt-dev` trên nền `f68a01e5`. Các liên kết bên dưới trỏ đến mã và bộ test dùng để thiết kế ca. |
| Dữ liệu | Dùng đề đang mở cho A. Dùng `full-35s.wav` do fixture E2E tạo cho ca tải tệp. Dùng dữ liệu tổng hợp như `tone` và `typical` của các test đã dẫn cho ca QC và bộ chấm. Các ca chờ kết quả dùng môi trường kiểm thử có bộ chấm hoặc fixture trả phản hồi xác định. |
| Ranh giới | Ca hết lượt và ca chờ giảng viên chỉ kiểm kết quả tại thời điểm nộp/chấm. Việc tính số lượt, duyệt bài và tính trình độ học viên thuộc các bộ ca riêng. |

---

## 2. Test Case Matrix

### 2.1. Xem kết quả bài nói

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RESULT_N01 | FE | Normal | Mở rồi gập bản chép lời | A có bài đã chấm với bản chép lời | 1. Mở bài, đến thẻ **Nghe lại**.<br>2. Bấm phần mở bản chép lời.<br>3. Bấm lần nữa. | Lần đầu văn bản hiện, lần sau văn bản được gập; vẫn ở cùng bài | Trung bình |
| TC_RESULT_N02 | FE | Normal | Nói lại đúng đề từ kết quả | A mở bài đã chấm có liên kết đề gốc | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Bấm **Nói lại đề này** trong thẻ kết quả. | Mở Nộp bài với đúng đề cũ, sẵn sàng cho lượt nói mới | Cao |
| TC_RESULT_N03 | FE | Normal | Mở màn chọn đề cho bài mới | A mở bài hoàn tất có nút **Bài mới** | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Bấm **Bài mới**. | Mở trang Nộp bài để chọn đề mới, không bắt buộc dùng lại đề vừa làm | Trung bình |
| TC_RESULT_N04 | FE | Normal | Phát bản ghi từ trang kết quả | Bài của A có tệp ghi âm truy cập được | 1. Ở thẻ **Nghe lại**.<br>2. Bấm phát; quan sát thời gian nghe rồi tạm dừng. | Nghe được tệp của bài hiện tại; thời gian phát tăng rồi dừng khi tạm dừng | Cao |
| TC_SP_N06 | FE | Normal | Bài hoàn tất có điểm và bản ghi | A sở hữu bài đã hoàn tất, fixture trả điểm 3,20 và band B1 | 1. Đăng nhập học viên và mở báo cáo của bài QA có điểm 3,20, band B1.<br>2. Xem điểm và band trong thẻ **Kết quả**.<br>3. Mở **Nghe lại** rồi mở phần bản chép lời.<br>4. Kiểm trình phát và phần thông tin xuất hiện với vai trò học viên. | Thấy điểm tổng 3,20 trên thang 1–6, band B1, bản chép lời và trình phát. Học viên không thấy khối chi tiết kỹ thuật | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RESULT_A01 | FE | Abnormal | Không kết nối được khi mở kết quả | Môi trường QA có màn kết quả đang chạy và request đọc báo cáo thất bại do mất kết nối | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Giữ màn đang mở, ngắt kết nối trong lúc trang đọc dữ liệu báo cáo. | Nếu khung trang vẫn tải được, ứng dụng hiện **Không kết nối được máy chủ** | Trung bình |
| TC_SP_A09 | FE | Abnormal | Bài bị từ chối hiện lý do | A có bài `REJECTED` vì quá ngắn | 1. Mở kết quả của bài. | Hiện lý do bản ghi chưa dùng được; không hiện điểm hoặc band | Cao |
| TC_SP_A10 | BE | Abnormal | Học viên khác không xem được bài | A sở hữu bài đã nộp. B đã đăng nhập, ngoài lớp của A | 1. Trong Postman, đăng nhập bằng tài khoản QA B và chuẩn bị mã bài của A.<br>2. Gửi lần lượt GET `/api/v1/responses/{response_id}`, GET `/api/v1/responses/{response_id}/status` và GET `/api/v1/responses/{response_id}/audio`.<br>3. Đối chiếu HTTP status và `detail` của cả ba phản hồi. | Cả ba trả HTTP 404 | Cao |
| TC_SP_A11 | FE | Abnormal | Báo lỗi khi bài không tồn tại | A đã đăng nhập. Không có bài mang mã `khongcothat` | 1. Mở `/responses/khongcothat`. | Hiện **Không tìm thấy bài này** | Trung bình |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RESULT_E01 | FE | Edge | Bài chờ xem lại và chưa có điểm | A mở bài QA ở trạng thái chờ giảng viên và chưa có điểm | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Xem thẻ **Kết quả** trước khi giảng viên xử lý. | Thấy thông báo giảng viên sẽ xem lại bài; không hiện điểm tổng giả | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_A10 | GET | `/api/v1/responses/{response_id}`, hậu tố `/status` và `/audio` | Mã bài của A, phiên B | 404 | `detail: không tìm thấy bài này` ở mỗi yêu cầu | Abnormal |

---

## 4. UI Test Cases

### 4.1. Xem kết quả bài nói

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RESULT_N01 | FE | Normal | Mở rồi gập bản chép lời | 1. Mở bài, đến thẻ **Nghe lại**.<br>2. Bấm phần mở bản chép lời.<br>3. Bấm lần nữa. | Lần đầu văn bản hiện, lần sau văn bản được gập; vẫn ở cùng bài | Trung bình |
| TC_RESULT_N02 | FE | Normal | Nói lại đúng đề từ kết quả | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Bấm **Nói lại đề này** trong thẻ kết quả. | Mở Nộp bài với đúng đề cũ, sẵn sàng cho lượt nói mới | Cao |
| TC_RESULT_N03 | FE | Normal | Mở màn chọn đề cho bài mới | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Bấm **Bài mới**. | Mở trang Nộp bài để chọn đề mới, không bắt buộc dùng lại đề vừa làm | Trung bình |
| TC_RESULT_N04 | FE | Normal | Phát bản ghi từ trang kết quả | 1. Ở thẻ **Nghe lại**.<br>2. Bấm phát; quan sát thời gian nghe rồi tạm dừng. | Nghe được tệp của bài hiện tại; thời gian phát tăng rồi dừng khi tạm dừng | Cao |
| TC_RESULT_A01 | FE | Abnormal | Không kết nối được khi mở kết quả | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Giữ màn đang mở, ngắt kết nối trong lúc trang đọc dữ liệu báo cáo. | Nếu khung trang vẫn tải được, ứng dụng hiện **Không kết nối được máy chủ** | Trung bình |
| TC_RESULT_E01 | FE | Edge | Bài chờ xem lại và chưa có điểm | 1. Mở màn hình tại `/responses/{response_id}` trên QA.<br>2. Xem thẻ **Kết quả** trước khi giảng viên xử lý. | Thấy thông báo giảng viên sẽ xem lại bài; không hiện điểm tổng giả | Cao |
| TC_SP_N06 | FE | Normal | Bài hoàn tất có điểm và bản ghi | 1. Đăng nhập học viên và mở báo cáo của bài QA có điểm 3,20, band B1.<br>2. Xem điểm và band trong thẻ **Kết quả**.<br>3. Mở **Nghe lại** rồi mở phần bản chép lời.<br>4. Kiểm trình phát và phần thông tin xuất hiện với vai trò học viên. | Thấy điểm tổng 3,20 trên thang 1–6, band B1, bản chép lời và trình phát. Học viên không thấy khối chi tiết kỹ thuật | Cao |
| TC_SP_A09 | FE | Abnormal | Bài bị từ chối hiện lý do | 1. Mở kết quả của bài. | Hiện lý do bản ghi chưa dùng được; không hiện điểm hoặc band | Cao |
| TC_SP_A11 | FE | Abnormal | Báo lỗi khi bài không tồn tại | 1. Mở `/responses/khongcothat`. | Hiện **Không tìm thấy bài này** | Trung bình |

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_RESULT_E01 | Bài chờ xem lại và chưa có điểm | A mở bài QA ở trạng thái chờ giảng viên và chưa có điểm | Thấy thông báo giảng viên sẽ xem lại bài; không hiện điểm tổng giả | Cao |

---

## 6. Traceability Matrix

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Mở rồi gập bản chép lời | [Màn kết quả](../../../../frontend/src/student/report/ReportScreen.tsx) | TC_RESULT_N01 | [AC-27.6](../../../srs/SRS.md#L705), [FR-10](../../../srs/SRS.md#L462) — SRS dẫn tên test |
| Nói lại đúng đề từ kết quả | [Thẻ kết quả](../../../../frontend/src/student/report/Summary.tsx) | TC_RESULT_N02 | [AC-27.7](../../../srs/SRS.md#L706) — SRS dẫn tên test |
| Mở màn chọn đề cho bài mới | [Thẻ kết quả](../../../../frontend/src/student/report/Summary.tsx) | TC_RESULT_N03 | [AC-27.6](../../../srs/SRS.md#L705), [FR-27](../../../srs/SRS.md#L694) — SRS dẫn tên test |
| Phát bản ghi từ trang kết quả | [Màn kết quả](../../../../frontend/src/student/report/ReportScreen.tsx) · [Trình phát](../../../../frontend/src/student/report/Replay.tsx) | TC_RESULT_N04 | [AC-27.6](../../../srs/SRS.md#L705), [FR-10](../../../srs/SRS.md#L462) — AC liên quan |
| Không kết nối được khi mở kết quả | [Màn kết quả](../../../../frontend/src/student/report/ReportScreen.tsx) | TC_RESULT_A01 | [FR-27](../../../srs/SRS.md#L694), [AC-27.6](../../../srs/SRS.md#L705) — AC liên quan |
| Bài chờ xem lại và chưa có điểm | [Thẻ kết quả](../../../../frontend/src/student/report/Summary.tsx) | TC_RESULT_E01 | [AC-106.4](../../../srs/SRS.md#L1843), [FR-28](../../../srs/SRS.md#L726) — AC liên quan |
| Bài hoàn tất có điểm và bản ghi | [Màn kết quả](../../../../frontend/src/student/report/ReportScreen.tsx) · [Điểm và band](../../../../frontend/src/student/report/Summary.tsx) | TC_SP_N06 | [AC-27.6](../../../srs/SRS.md#L705), [AC-27.3](../../../srs/SRS.md#L702) — SRS dẫn tên test |
| Bài bị từ chối hiện lý do | [Nhánh bài REJECTED/FAILED](../../../../frontend/src/student/report/ReportScreen.tsx#L187) | TC_SP_A09 | [AC-07.4](../../../srs/SRS.md#L436), [AC-09.2](../../../srs/SRS.md#L458) — AC liên quan |
| Học viên khác không xem được bài | [Quyền đọc báo cáo, audio và trạng thái](../../../../src/aicefr/services/core/assessment/responses_api.py#L202) | TC_SP_A10 | [AC-04.2](../../../srs/SRS.md#L372) — AC liên quan |
| Báo lỗi khi bài không tồn tại | [Màn báo không tìm thấy bài](../../../../frontend/src/student/report/ReportScreen.tsx#L229) | TC_SP_A11 | [AC-04.2](../../../srs/SRS.md#L372) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_RESULT_N01 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L498) · `test_a_learner_report_is_the_result_the_words_and_the_recording` | Khớp |
| TC_RESULT_N02 | [E2E nói lại](../../../../tests/e2e/test_ui_e2e.py#L244) `test_saying_the_task_again_from_a_report_sends_a_new_answer_to_be_scored` | Khớp |
| TC_RESULT_N03 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L498) · `test_a_learner_report_is_the_result_the_words_and_the_recording` | Khớp |
| TC_RESULT_N04 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L289) · `test_tc_result_n04_play_the_submitted_recording` | Khớp |
| TC_RESULT_A01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L274) · `test_tc_result_a01_report_shows_a_network_error` | Khớp |
| TC_RESULT_E01 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L672) · `test_a_report_without_a_score_explains_why` | Khớp |
| TC_SP_N06 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L498) · `test_a_learner_report_is_the_result_the_words_and_the_recording` | Khớp |
| TC_SP_A09 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L672) · `test_a_report_without_a_score_explains_why` | Khớp |
| TC_SP_A10 | [Quyền](../../../../tests/test_auth.py#L129) · `test_another_users_response_returns_404_not_403`, `test_another_users_status_returns_404`, `test_another_users_audio_returns_404` | Khớp |
| TC_SP_A11 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L265) · `test_the_report_page_draws_its_screen_without_script_errors` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

# Test Case Report — Nộp bài

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Nộp bài |
| Phạm vi test | `/ (học viên)` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Nộp bài. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Màn Nộp bài](../../../../frontend/src/student/submit/Submit.tsx) · [Bộ ghi và nghe lại](../../../../frontend/src/student/Recorder.tsx) · [Điều hướng kết quả](../../../../frontend/src/student/progress/Progress.tsx) · [Chọn đề và màn ghi âm](../../../../frontend/src/student/submit/Submit.tsx) |
| Tổng số test case | 10 |
| Breakdown | Normal: 6 · Abnormal: 1 · Boundary: 1 · Edge: 2 |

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

### 2.1. Nộp bài

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SUBMIT_N01 | FE | Normal | Hủy đếm ngược chuẩn bị | A đã chọn đề, trình duyệt đã cấp quyền micro và ghi âm được bật | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Ghi âm sau 30 giây** hoặc nút có số giây đang cấu hình. Khi đang đếm.<br>3. Bấm **Huỷ**. | Đếm ngược dừng. Micro chưa ghi âm và nút chuẩn bị xuất hiện lại | Trung bình |
| TC_SUBMIT_N02 | FE | Normal | Bắt đầu nói trước khi hết giờ chuẩn bị | A đã chọn đề, quyền micro đã cấp, chế độ ghi âm hoạt động | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bắt đầu đếm ngược.<br>3. Bấm **Nói ngay** trước khi hết giờ. | Đếm ngược đóng và bắt đầu ghi âm; nút **Dừng ghi âm** xuất hiện | Trung bình |
| TC_SUBMIT_N03 | FE | Normal | Tạm dừng khi nghe lại | A đã chọn một WAV hợp lệ ở chế độ tải tệp | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Phát bài nói**.<br>3. Đợi thanh tiến trình chạy.<br>4. Bấm **Tạm dừng**. | Âm thanh dừng và nút quay lại trạng thái **Phát bài nói** | Trung bình |
| TC_SUBMIT_N04 | FE | Normal | Đổi tệp trước khi nộp | A có hai tệp WAV hợp lệ và tên khác nhau, chẳng hạn `bai-a.wav` và `bai-b.wav` | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Chọn tệp A.<br>3. Bấm **Chọn file khác**.<br>4. Chọn tệp B. | Khung nghe lại hiện tên tệp B; người dùng có thể nghe bản B trước khi bấm nộp | Cao |
| TC_SP_N01 | FE | Normal | Đề đã chọn hiện trên màn ghi âm | A đã đăng nhập, có ít nhất một đề mở | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Chọn một đề.<br>3. Bấm **Nói về đề này**, nhìn phần phía trên nút ghi âm. | Đề vừa chọn hiển thị phía trên nút ghi âm | Cao |
| TC_SP_N02 | Cross | Normal | Tải tệp, nghe lại rồi nộp | A có quyền nộp, tệp `full-35s.wav` | 1. Đăng nhập học viên và mở **Nộp bài**.<br>2. Chọn đề rồi bấm **Nói về đề này**.<br>3. Chọn chế độ tải tệp, tải WAV đã chuẩn bị và kiểm tên, thời lượng trong phần nghe lại.<br>4. Bấm **Nộp bài và chấm** và đợi mở kết quả. | Bản nghe lại hiện đúng tên tệp và **0:35**. Sau khi nộp và xử lý, trình duyệt mở kết quả của bài vừa nộp | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_A05 | Cross | Abnormal | Báo lỗi khi trình duyệt không gửi được bài | A đã chọn đề và tệp hợp lệ; ngắt mạng sau khi phần nghe lại đã mở | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Nộp bài và chấm**. | Hiện **Không kết nối được máy chủ. Bài chưa được gửi đi.** và chưa chuyển sang màn xử lý | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_B01 | FE | Boundary | Không gửi bản ghi quá ngắn | Bật ghi âm, A đã chọn đề, mọi thiết bị ghi âm được cho phép | 1. Tại **Nộp bài**, chọn đề và bấm **Nói về đề này**.<br>2. Bấm **Bắt đầu ghi âm**, nói khoảng 1,5 giây rồi bấm **Dừng ghi âm**.<br>3. Kiểm thông báo cạnh bản ghi và trạng thái nút **Nộp bài và chấm**.<br>4. Bấm **Ghi lại** và kiểm màn ghi âm trở về trạng thái chờ. | Có **Phát bài nói** và báo **Bản ghi quá ngắn**; nút nộp bị khóa. **Ghi lại** đưa bộ ghi về trạng thái chờ; chưa gửi yêu cầu nộp bài | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SUBMIT_E01 | FE | Edge | Giữ bản ghi khi hủy đổi đề | A đã ghi hoặc tải một bản nghe lại, chưa nộp | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Đổi đề**.<br>3. Bấm **Huỷ** trong hộp thoại xác nhận. | Vẫn ở đề cũ và còn bản nghe lại, không mất nội dung đã chuẩn bị | Cao |
| TC_SUBMIT_E02 | Cross | Edge | Quay lại màn nộp sau khi xem kết quả | A vừa nộp một tệp hợp lệ và đã vào trang kết quả | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Quay lại** của trình duyệt.<br>3. Chọn lại đề đã dùng. | Trở về màn nộp, trình ghi âm/tải tệp sẵn sàng nhận bài mới và không quay vòng về màn xử lý cũ | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Nộp bài

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SUBMIT_N01 | FE | Normal | Hủy đếm ngược chuẩn bị | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Ghi âm sau 30 giây** hoặc nút có số giây đang cấu hình. Khi đang đếm.<br>3. Bấm **Huỷ**. | Đếm ngược dừng. Micro chưa ghi âm và nút chuẩn bị xuất hiện lại | Trung bình |
| TC_SUBMIT_N02 | FE | Normal | Bắt đầu nói trước khi hết giờ chuẩn bị | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bắt đầu đếm ngược.<br>3. Bấm **Nói ngay** trước khi hết giờ. | Đếm ngược đóng và bắt đầu ghi âm; nút **Dừng ghi âm** xuất hiện | Trung bình |
| TC_SUBMIT_N03 | FE | Normal | Tạm dừng khi nghe lại | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Phát bài nói**.<br>3. Đợi thanh tiến trình chạy.<br>4. Bấm **Tạm dừng**. | Âm thanh dừng và nút quay lại trạng thái **Phát bài nói** | Trung bình |
| TC_SUBMIT_N04 | FE | Normal | Đổi tệp trước khi nộp | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Chọn tệp A.<br>3. Bấm **Chọn file khác**.<br>4. Chọn tệp B. | Khung nghe lại hiện tên tệp B; người dùng có thể nghe bản B trước khi bấm nộp | Cao |
| TC_SUBMIT_E01 | FE | Edge | Giữ bản ghi khi hủy đổi đề | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Đổi đề**.<br>3. Bấm **Huỷ** trong hộp thoại xác nhận. | Vẫn ở đề cũ và còn bản nghe lại, không mất nội dung đã chuẩn bị | Cao |
| TC_SUBMIT_E02 | Cross | Edge | Quay lại màn nộp sau khi xem kết quả | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Quay lại** của trình duyệt.<br>3. Chọn lại đề đã dùng. | Trở về màn nộp, trình ghi âm/tải tệp sẵn sàng nhận bài mới và không quay vòng về màn xử lý cũ | Cao |
| TC_SP_N01 | FE | Normal | Đề đã chọn hiện trên màn ghi âm | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Chọn một đề.<br>3. Bấm **Nói về đề này**, nhìn phần phía trên nút ghi âm. | Đề vừa chọn hiển thị phía trên nút ghi âm | Cao |
| TC_SP_N02 | Cross | Normal | Tải tệp, nghe lại rồi nộp | 1. Đăng nhập học viên và mở **Nộp bài**.<br>2. Chọn đề rồi bấm **Nói về đề này**.<br>3. Chọn chế độ tải tệp, tải WAV đã chuẩn bị và kiểm tên, thời lượng trong phần nghe lại.<br>4. Bấm **Nộp bài và chấm** và đợi mở kết quả. | Bản nghe lại hiện đúng tên tệp và **0:35**. Sau khi nộp và xử lý, trình duyệt mở kết quả của bài vừa nộp | Cao |
| TC_SP_B01 | FE | Boundary | Không gửi bản ghi quá ngắn | 1. Tại **Nộp bài**, chọn đề và bấm **Nói về đề này**.<br>2. Bấm **Bắt đầu ghi âm**, nói khoảng 1,5 giây rồi bấm **Dừng ghi âm**.<br>3. Kiểm thông báo cạnh bản ghi và trạng thái nút **Nộp bài và chấm**.<br>4. Bấm **Ghi lại** và kiểm màn ghi âm trở về trạng thái chờ. | Có **Phát bài nói** và báo **Bản ghi quá ngắn**; nút nộp bị khóa. **Ghi lại** đưa bộ ghi về trạng thái chờ; chưa gửi yêu cầu nộp bài | Cao |
| TC_SP_A05 | Cross | Abnormal | Báo lỗi khi trình duyệt không gửi được bài | 1. Mở màn hình tại `/ (học viên)` trên QA.<br>2. Bấm **Nộp bài và chấm**. | Hiện **Không kết nối được máy chủ. Bài chưa được gửi đi.** và chưa chuyển sang màn xử lý | Cao |

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_SUBMIT_E01 | Giữ bản ghi khi hủy đổi đề | A đã ghi hoặc tải một bản nghe lại, chưa nộp | Vẫn ở đề cũ và còn bản nghe lại, không mất nội dung đã chuẩn bị | Cao |
| TC_SUBMIT_E02 | Quay lại màn nộp sau khi xem kết quả | A vừa nộp một tệp hợp lệ và đã vào trang kết quả | Trở về màn nộp, trình ghi âm/tải tệp sẵn sàng nhận bài mới và không quay vòng về màn xử lý cũ | Cao |

---

## 6. Traceability Matrix

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Hủy đếm ngược chuẩn bị | [Màn Nộp bài](../../../../frontend/src/student/submit/Submit.tsx) | TC_SUBMIT_N01 | [AC-55.2](../../../srs/SRS.md#L1080) — AC liên quan |
| Bắt đầu nói trước khi hết giờ chuẩn bị | [Màn Nộp bài](../../../../frontend/src/student/submit/Submit.tsx) | TC_SUBMIT_N02 | [AC-55.2](../../../srs/SRS.md#L1080) — AC liên quan |
| Tạm dừng khi nghe lại | [Bộ ghi và nghe lại](../../../../frontend/src/student/Recorder.tsx) | TC_SUBMIT_N03 | [FR-39](../../../srs/SRS.md#L385), [UC-01](../../../srs/SRS.md#L1977) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đổi tệp trước khi nộp | [Bộ ghi và nghe lại](../../../../frontend/src/student/Recorder.tsx) | TC_SUBMIT_N04 | [FR-39](../../../srs/SRS.md#L385), [UC-01](../../../srs/SRS.md#L1977) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Giữ bản ghi khi hủy đổi đề | [Màn Nộp bài](../../../../frontend/src/student/submit/Submit.tsx) · `backToTasks` | TC_SUBMIT_E01 | [FR-39](../../../srs/SRS.md#L385), [UC-01](../../../srs/SRS.md#L1977) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Quay lại màn nộp sau khi xem kết quả | [Màn Nộp bài](../../../../frontend/src/student/submit/Submit.tsx) · [Điều hướng kết quả](../../../../frontend/src/student/progress/Progress.tsx) | TC_SUBMIT_E02 | [AC-27.7](../../../srs/SRS.md#L706) — SRS dẫn tên test |
| Đề đã chọn hiện trên màn ghi âm | [Chọn đề và màn ghi âm](../../../../frontend/src/student/submit/Submit.tsx) | TC_SP_N01 | [UC-01](../../../srs/SRS.md#L1977) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tải tệp, nghe lại rồi nộp | [Nghe lại và gửi bài](../../../../frontend/src/student/submit/Submit.tsx#L203) | TC_SP_N02 | [AC-39.1](../../../srs/SRS.md#L392), [AC-02.1](../../../srs/SRS.md#L348) — AC liên quan |
| Không gửi bản ghi quá ngắn | [Nghe lại và gửi bài](../../../../frontend/src/student/submit/Submit.tsx#L203) | TC_SP_B01 | [AC-39.8](../../../srs/SRS.md#L399), [AC-07.1](../../../srs/SRS.md#L433) — AC liên quan |
| Báo lỗi khi trình duyệt không gửi được bài | [Thông báo khi mất kết nối](../../../../frontend/src/student/submit/Submit.tsx#L218) | TC_SP_A05 | [UC-01](../../../srs/SRS.md#L1977), [FR-02](../../../srs/SRS.md#L341) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_SUBMIT_N01 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L174) · `test_preparation_can_be_cancelled_or_finished_early` | Khớp |
| TC_SUBMIT_N02 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L174) · `test_preparation_can_be_cancelled_or_finished_early` | Khớp |
| TC_SUBMIT_N03 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L188) · `test_tc_submit_n03_and_n04_replace_and_pause_a_take` | Khớp |
| TC_SUBMIT_N04 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L188) · `test_tc_submit_n03_and_n04_replace_and_pause_a_take` | Khớp |
| TC_SUBMIT_E01 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L208) · `test_tc_submit_e01_cancelling_a_prompt_change_keeps_the_take` | Khớp |
| TC_SUBMIT_E02 | [E2E](../../../../tests/e2e/test_ui_e2e.py#L218) `test_back_from_a_report_returns_to_the_submit_page_for_another_take` | Khớp |
| TC_SP_N01 | [E2E](../../../../tests/e2e/test_ui_e2e.py#L562) · `test_chosen_prompt_sits_above_the_record_button` | Khớp |
| TC_SP_N02 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L262) · `test_uploaded_file_is_heard_back_then_submitted_to_a_report` | Khớp |
| TC_SP_B01 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L231) · `test_recording_waits_for_listen_back_before_anything_is_sent` | Khớp |
| TC_SP_A05 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L220) · `test_tc_sp_a05_failed_upload_stays_on_the_submit_page` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

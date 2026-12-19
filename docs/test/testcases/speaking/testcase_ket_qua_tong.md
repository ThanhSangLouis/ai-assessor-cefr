# Test Case Report — Kết quả tổng — Tiến độ của tôi

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Kết quả tổng — Tiến độ của tôi |
| Phạm vi test | `/my-progress` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Kết quả tổng — Tiến độ của tôi. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/student/results/MyProgress.tsx) |
| Tổng số test case | 10 |
| Breakdown | Normal: 6 · Abnormal: 1 · Boundary: 3 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng một học viên QA chưa có bài được chấm, một học viên có 2 bài và một học viên có từ 3 bài đủ điều kiện ở các đề khác nhau. Các ca phân trang cần 11 bài đã chấm.

---

## 2. Test Case Matrix

### 2.1. Kết quả tổng — Tiến độ của tôi

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PROGRESS_N01 | FE | Normal | Có trình độ từ ba bài đủ điều kiện | A có 3 bài gần đây đã chấm, khác đề, không chờ duyệt | 1. Mở trang tiến độ và đọc khối trình độ. | Có band trình độ và thông tin dựa trên 3 bài | Cao |
| TC_PROGRESS_N02 | FE | Normal | Kết quả mới đặt trước kết quả cũ | Có bài được chấm ở hai ngày khác nhau | 1. Mở khu **Từng bài** và đọc các ngày. | Bài mới hơn đứng trước bài cũ | Cao |
| TC_PROGRESS_N03 | FE | Normal | Lọc đổi ngày đặt lại vị trí trang | Có trên 10 bài; đang ở trang thứ hai | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Chọn một khoảng chứa 1 bài đã biết. | Hiện bài thuộc khoảng ở trang đầu, không còn đứng ở trang thứ hai | Cao |
| TC_PROGRESS_N04 | FE | Normal | Mở kết quả chi tiết từ Từng bài | A có ít nhất một bài được chấm | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Bấm dòng của bài đã chọn. | Mở đúng báo cáo của bài đó | Cao |
| TC_PROGRESS_N05 | FE | Normal | In báo cáo tiến độ | A có kết quả và trình duyệt hỗ trợ xem trước khi in | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Bấm **In báo cáo**.<br>3. Xem khung xem trước rồi hủy hộp thoại. | Thấy bản trình bày để in dành cho tiến độ, không in nguyên phần điều hướng màn hình | Cao |
| TC_PROGRESS_N06 | FE | Normal | Thành tựu nằm ở mục riêng với điểm | A có dữ liệu luyện tập | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Cuộn đến mục Thành tựu, đối chiếu với khối điểm phía trên. | Thành tựu trình bày số ngày hoặc thời gian luyện theo dữ liệu, tách khỏi điểm bài đánh giá | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PROGRESS_A01 | FE | Abnormal | Khoảng lọc rỗng khi vẫn có lịch sử | Có bài được chấm ngoài ngày thử | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Trong **Từng bài**.<br>3. Chọn ngày không có bài. | Hiện **Không có bài nào trong khoảng này** | Trung bình |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PROGRESS_B01 | FE | Boundary | Chưa có bài nào được chấm | A chưa có bài được chấm | 1. Mở **Kết quả** và xem **Kết quả theo thời gian**. | Hiện **Chưa có bài nào được chấm** và khu **Từng bài** chưa hiện | Trung bình |
| TC_PROGRESS_B02 | FE | Boundary | Hai bài chưa đủ trình độ | A có đúng 2 bài đủ điều kiện ở hai đề khác nhau | 1. Mở trang tiến độ và đọc khối trình độ. | Hiển thị tiến độ đạt số bài, chưa kết luận band trình độ | Trung bình |
| TC_PROGRESS_B03 | FE | Boundary | Phân trang khu Từng bài | Có 11 bài được chấm, chọn toàn bộ ngày | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Đếm dòng hiển thị rồi sang trang kế tiếp. | Trang đầu hiện 10 bài, trang kế tiếp hiện bài còn lại | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Kết quả tổng — Tiến độ của tôi

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PROGRESS_B01 | FE | Boundary | Chưa có bài nào được chấm | 1. Mở **Kết quả** và xem **Kết quả theo thời gian**. | Hiện **Chưa có bài nào được chấm** và khu **Từng bài** chưa hiện | Trung bình |
| TC_PROGRESS_B02 | FE | Boundary | Hai bài chưa đủ trình độ | 1. Mở trang tiến độ và đọc khối trình độ. | Hiển thị tiến độ đạt số bài, chưa kết luận band trình độ | Trung bình |
| TC_PROGRESS_N01 | FE | Normal | Có trình độ từ ba bài đủ điều kiện | 1. Mở trang tiến độ và đọc khối trình độ. | Có band trình độ và thông tin dựa trên 3 bài | Cao |
| TC_PROGRESS_N02 | FE | Normal | Kết quả mới đặt trước kết quả cũ | 1. Mở khu **Từng bài** và đọc các ngày. | Bài mới hơn đứng trước bài cũ | Cao |
| TC_PROGRESS_B03 | FE | Boundary | Phân trang khu Từng bài | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Đếm dòng hiển thị rồi sang trang kế tiếp. | Trang đầu hiện 10 bài, trang kế tiếp hiện bài còn lại | Trung bình |
| TC_PROGRESS_N03 | FE | Normal | Lọc đổi ngày đặt lại vị trí trang | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Chọn một khoảng chứa 1 bài đã biết. | Hiện bài thuộc khoảng ở trang đầu, không còn đứng ở trang thứ hai | Cao |
| TC_PROGRESS_A01 | FE | Abnormal | Khoảng lọc rỗng khi vẫn có lịch sử | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Trong **Từng bài**.<br>3. Chọn ngày không có bài. | Hiện **Không có bài nào trong khoảng này** | Trung bình |
| TC_PROGRESS_N04 | FE | Normal | Mở kết quả chi tiết từ Từng bài | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Bấm dòng của bài đã chọn. | Mở đúng báo cáo của bài đó | Cao |
| TC_PROGRESS_N05 | FE | Normal | In báo cáo tiến độ | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Bấm **In báo cáo**.<br>3. Xem khung xem trước rồi hủy hộp thoại. | Thấy bản trình bày để in dành cho tiến độ, không in nguyên phần điều hướng màn hình | Cao |
| TC_PROGRESS_N06 | FE | Normal | Thành tựu nằm ở mục riêng với điểm | 1. Mở màn hình tại `/my-progress` trên QA.<br>2. Cuộn đến mục Thành tựu, đối chiếu với khối điểm phía trên. | Thành tựu trình bày số ngày hoặc thời gian luyện theo dữ liệu, tách khỏi điểm bài đánh giá | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/student/results/MyProgress.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Chưa có bài nào được chấm | Chưa có bài nào được chấm | TC_PROGRESS_B01 | [FR-27a](../../../srs/SRS.md#L711) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Hai bài chưa đủ trình độ | Hai bài chưa đủ trình độ | TC_PROGRESS_B02 | [AC-106.1](../../../srs/SRS.md#L1840), [AC-106.10](../../../srs/SRS.md#L1849) — AC liên quan |
| Có trình độ từ ba bài đủ điều kiện | Có trình độ từ ba bài đủ điều kiện | TC_PROGRESS_N01 | [AC-106.1](../../../srs/SRS.md#L1840), [AC-106.10](../../../srs/SRS.md#L1849) — AC liên quan |
| Kết quả mới đặt trước kết quả cũ | Kết quả mới đặt trước kết quả cũ | TC_PROGRESS_N02 | [FR-27a](../../../srs/SRS.md#L711) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Phân trang khu Từng bài | Phân trang khu Từng bài | TC_PROGRESS_B03 | [FR-27a](../../../srs/SRS.md#L711) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Lọc đổi ngày đặt lại vị trí trang | Lọc đổi ngày đặt lại vị trí trang | TC_PROGRESS_N03 | [FR-27a](../../../srs/SRS.md#L711) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Khoảng lọc rỗng khi vẫn có lịch sử | Khoảng lọc rỗng khi vẫn có lịch sử | TC_PROGRESS_A01 | [FR-27a](../../../srs/SRS.md#L711) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mở kết quả chi tiết từ Từng bài | Mở kết quả chi tiết từ Từng bài | TC_PROGRESS_N04 | [FR-27a](../../../srs/SRS.md#L711) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| In báo cáo tiến độ | In báo cáo tiến độ | TC_PROGRESS_N05 | [FR-27a](../../../srs/SRS.md#L711) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Thành tựu nằm ở mục riêng với điểm | Thành tựu nằm ở mục riêng với điểm | TC_PROGRESS_N06 | [AC-65.10](../../../srs/SRS.md#L1231), [AC-65.2](../../../srs/SRS.md#L1223) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_PROGRESS_B01 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L246) · `test_tc_progress_b01_no_scores_hides_the_scored_rows` | Khớp |
| TC_PROGRESS_B02 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L253) · `test_tc_progress_b02_and_n01_level_requires_three_distinct_prompts` | Khớp |
| TC_PROGRESS_N01 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L253) · `test_tc_progress_b02_and_n01_level_requires_three_distinct_prompts` | Khớp |
| TC_PROGRESS_N02 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L283) · `test_tc_progress_n02_and_b03_newer_scores_come_before_the_oldest` | Khớp |
| TC_PROGRESS_B03 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L283) · `test_tc_progress_n02_and_b03_newer_scores_come_before_the_oldest` | Khớp |
| TC_PROGRESS_N03 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L296) · `test_tc_progress_n03_and_n04_filter_then_open_the_selected_report` | Khớp |
| TC_PROGRESS_A01 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L307) · `test_tc_progress_a01_empty_date_range_keeps_the_progress_summary` | Khớp |
| TC_PROGRESS_N04 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L296) · `test_tc_progress_n03_and_n04_filter_then_open_the_selected_report` | Khớp |
| TC_PROGRESS_N05 | [E2E in báo cáo](../../../../tests/e2e/test_ui_e2e.py#L733) · `test_the_progress_page_prints_as_a_report_not_as_the_screen` | Khớp |
| TC_PROGRESS_N06 | [Playwright](../../../../tests/e2e/test_achievements_e2e.py#L34) · `test_a_first_recording_is_congratulated_then_listed_as_reached` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

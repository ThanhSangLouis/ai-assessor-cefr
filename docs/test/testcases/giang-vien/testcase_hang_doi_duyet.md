# Test Case Report — Hàng đợi duyệt

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Hàng đợi duyệt |
| Phạm vi test | `/teach/review` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Hàng đợi duyệt. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) |
| Tổng số test case | 10 |
| Breakdown | Normal: 6 · Abnormal: 1 · Boundary: 1 · Edge: 2 |

### Dữ liệu cần chuẩn bị

Kiểm từ hàng đợi tới quyết định của giảng viên, sau đó kiểm cách điểm đủ điều kiện được tổng hợp thành trình độ. Nhóm Speaking sở hữu các ca tạo bài và xem báo cáo bài lẻ.

Tạo lớp L1 với học viên A và hai giảng viên G1, G2. G3 chỉ dạy lớp L2. Dùng bài đã lưu ở fixture, đồng hồ cố định và điểm được gán trước để tách quy tắc tổng hợp khỏi độ chính xác của mô hình.

Hồ sơ lịch sử và các ca mở rộng nằm ở [D119](../../plans/TEST_PLAN_D119.md).

---

## 2. Test Case Matrix

### 2.1. Hàng đợi duyệt

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_QUEUE_N01 | FE | Normal | Chuyển giữa Lịch và Bảng | G1 có ít nhất một bài chờ trong ngày đang xem | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Bấm **Lịch**.<br>3. Bấm **Bảng**. | Lịch xếp bài theo ngày; Bảng liệt kê bài đang thấy trong cùng khoảng thời gian | Trung bình |
| TC_QUEUE_N02 | FE | Normal | Lọc theo lý do gắn cờ | Trong cùng tuần có hai bài QA mang hai lý do gắn cờ khác nhau | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Chọn một lý do.<br>3. Đổi sang **Mọi lý do**. | Lúc lọc chỉ còn bài có lý do đã chọn; khi bỏ lọc thấy lại cả hai | Cao |
| TC_QUEUE_N03 | FE | Normal | Bỏ bộ lọc để tìm lại bài | Ca trước đang hiển thị trạng thái không khớp và có ít nhất một bài của tuần hiện tại | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Bấm **Bỏ mọi bộ lọc**. | Quay về khoảng **Tuần**, lý do về mặc định và bài trong tuần xuất hiện lại | Trung bình |
| TC_QUEUE_N04 | FE | Normal | Mở bài cũ nhất còn trống | Có hai bài chưa ai giữ, thời gian nộp khác nhau; ghi lại tên hai học viên | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Bấm **Duyệt bài tiếp theo**. | Mở chi tiết của bài nộp sớm hơn | Cao |
| TC_QUEUE_N05 | FE | Normal | Về hôm nay sau khi đổi ngày | G1 có bài chờ và đang xem chế độ **Ngày** | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Lùi một ngày.<br>3. Kiểm nhãn ngày.<br>4. Bấm **Hôm nay**. | Nhãn trở về ngày hiện tại và danh sách theo ngày hiện tại | Trung bình |
| TC_RV_N01 | Cross | Normal | Lọc hàng đợi theo lớp | G1 có hai lớp thử, mỗi lớp một bài chờ duyệt | 1. Mở hàng đợi.<br>2. Chọn L1.<br>3. Chọn L2. | Mỗi lần chỉ thấy bài của lớp đã chọn và số bài chờ đúng với lớp | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_QUEUE_A01 | FE | Abnormal | Lớp không có bài chờ | G1 có một lớp QA trống hàng đợi | 1. Mở **Hàng đợi duyệt**.<br>2. Chọn lớp trống. | Hiện **Hàng đợi trống** và thông báo lớp đó không có bài chờ | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_QUEUE_B01 | FE | Boundary | Khoảng ngày không có bài | G1 có một bài chờ ngày hôm nay; biết một ngày trước đó không có bài | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Chọn **Tùy chọn**.<br>3. Nhập cùng ngày không có bài vào ô **Từ** và **đến**. | Hiện **Không có bài nào khớp bộ lọc** và số bài đang hiển thị bằng 0 | Trung bình |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_QUEUE_E01 | FE | Edge | Không còn bài chưa có người duyệt | Lớp không có bài nào chờ hoặc các bài đều đang được giảng viên khác giữ | 1. Mở hàng đợi và kiểm nút **Duyệt bài tiếp theo**. | Nút ở trạng thái không sẵn sàng; không mở nhầm bài đã được người khác giữ | Cao |
| TC_QUEUE_E02 | FE | Edge | Mở ngày có bài cũ nằm ngoài khoảng | G1 có bài chờ cũ hơn tuần hiện tại | 1. Mở khoảng **Tuần**, tìm thông báo bài nằm ngoài khoảng.<br>2. Bấm **Xem ngày đó**. | Chuyển sang chế độ **Ngày** tại ngày của bài cũ nhất nằm ngoài khoảng | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Hàng đợi duyệt

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_QUEUE_N01 | FE | Normal | Chuyển giữa Lịch và Bảng | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Bấm **Lịch**.<br>3. Bấm **Bảng**. | Lịch xếp bài theo ngày; Bảng liệt kê bài đang thấy trong cùng khoảng thời gian | Trung bình |
| TC_QUEUE_A01 | FE | Abnormal | Lớp không có bài chờ | 1. Mở **Hàng đợi duyệt**.<br>2. Chọn lớp trống. | Hiện **Hàng đợi trống** và thông báo lớp đó không có bài chờ | Cao |
| TC_QUEUE_N02 | FE | Normal | Lọc theo lý do gắn cờ | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Chọn một lý do.<br>3. Đổi sang **Mọi lý do**. | Lúc lọc chỉ còn bài có lý do đã chọn; khi bỏ lọc thấy lại cả hai | Cao |
| TC_QUEUE_B01 | FE | Boundary | Khoảng ngày không có bài | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Chọn **Tùy chọn**.<br>3. Nhập cùng ngày không có bài vào ô **Từ** và **đến**. | Hiện **Không có bài nào khớp bộ lọc** và số bài đang hiển thị bằng 0 | Trung bình |
| TC_QUEUE_N03 | FE | Normal | Bỏ bộ lọc để tìm lại bài | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Bấm **Bỏ mọi bộ lọc**. | Quay về khoảng **Tuần**, lý do về mặc định và bài trong tuần xuất hiện lại | Trung bình |
| TC_QUEUE_N04 | FE | Normal | Mở bài cũ nhất còn trống | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Bấm **Duyệt bài tiếp theo**. | Mở chi tiết của bài nộp sớm hơn | Cao |
| TC_QUEUE_E01 | FE | Edge | Không còn bài chưa có người duyệt | 1. Mở hàng đợi và kiểm nút **Duyệt bài tiếp theo**. | Nút ở trạng thái không sẵn sàng; không mở nhầm bài đã được người khác giữ | Cao |
| TC_QUEUE_N05 | FE | Normal | Về hôm nay sau khi đổi ngày | 1. Mở màn hình tại `/teach/review` trên QA.<br>2. Lùi một ngày.<br>3. Kiểm nhãn ngày.<br>4. Bấm **Hôm nay**. | Nhãn trở về ngày hiện tại và danh sách theo ngày hiện tại | Trung bình |
| TC_QUEUE_E02 | FE | Edge | Mở ngày có bài cũ nằm ngoài khoảng | 1. Mở khoảng **Tuần**, tìm thông báo bài nằm ngoài khoảng.<br>2. Bấm **Xem ngày đó**. | Chuyển sang chế độ **Ngày** tại ngày của bài cũ nhất nằm ngoài khoảng | Trung bình |
| TC_RV_N01 | Cross | Normal | Lọc hàng đợi theo lớp | 1. Mở hàng đợi.<br>2. Chọn L1.<br>3. Chọn L2. | Mỗi lần chỉ thấy bài của lớp đã chọn và số bài chờ đúng với lớp | Cao |

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_QUEUE_E01 | Không còn bài chưa có người duyệt | Lớp không có bài nào chờ hoặc các bài đều đang được giảng viên khác giữ | Nút ở trạng thái không sẵn sàng; không mở nhầm bài đã được người khác giữ | Cao |
| TC_QUEUE_E02 | Mở ngày có bài cũ nằm ngoài khoảng | G1 có bài chờ cũ hơn tuần hiện tại | Chuyển sang chế độ **Ngày** tại ngày của bài cũ nhất nằm ngoài khoảng | Trung bình |

---

## 6. Traceability Matrix

- **Review** [API duyệt bài](../../../../src/aicefr/services/core/assessment/review_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Chuyển giữa Lịch và Bảng | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_N01 | [FR-29](../../../srs/SRS.md#L748), [UC-05](../../../srs/SRS.md#L2065) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Lớp không có bài chờ | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_A01 | [FR-29](../../../srs/SRS.md#L748), [UC-05](../../../srs/SRS.md#L2065) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Lọc theo lý do gắn cờ | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_N02 | [AC-29.2](../../../srs/SRS.md#L756) — AC liên quan |
| Khoảng ngày không có bài | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_B01 | [FR-29](../../../srs/SRS.md#L748), [UC-05](../../../srs/SRS.md#L2065) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Bỏ bộ lọc để tìm lại bài | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_N03 | [FR-29](../../../srs/SRS.md#L748), [UC-05](../../../srs/SRS.md#L2065) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mở bài cũ nhất còn trống | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_N04 | [AC-29.1](../../../srs/SRS.md#L755) — AC liên quan |
| Không còn bài chưa có người duyệt | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_E01 | [AC-29.1](../../../srs/SRS.md#L755) — AC liên quan |
| Về hôm nay sau khi đổi ngày | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_N05 | [FR-29](../../../srs/SRS.md#L748), [UC-05](../../../srs/SRS.md#L2065) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mở ngày có bài cũ nằm ngoài khoảng | [Hàng đợi React](../../../../frontend/src/teacher/queue/QueueApp.tsx) | TC_QUEUE_E02 | [FR-29](../../../srs/SRS.md#L748), [UC-05](../../../srs/SRS.md#L2065) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Lọc hàng đợi theo lớp | Review | TC_RV_N01 | [FR-29](../../../srs/SRS.md#L748), [UC-30](../../../srs/SRS.md#L2511) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_QUEUE_N01 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L516) · `test_tc_queue_n01_the_calendar_and_table_show_the_same_waiting_items` | Khớp |
| TC_QUEUE_A01 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L802) · `test_the_review_queue_is_read_one_class_at_a_time` | Khớp |
| TC_QUEUE_N02 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L526) · `test_tc_queue_n02_reason_filter_then_all_reasons` | Khớp |
| TC_QUEUE_B01 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L539) · `test_tc_queue_b01_and_n03_empty_range_and_reset` | Khớp |
| TC_QUEUE_N03 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L539) · `test_tc_queue_b01_and_n03_empty_range_and_reset` | Khớp |
| TC_QUEUE_N04 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L552) · `test_tc_queue_n04_next_review_targets_the_oldest_free_response` | Khớp |
| TC_QUEUE_E01 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L466) · `test_an_empty_queue_says_so_and_next_review_stays_off` | Khớp |
| TC_QUEUE_N05 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L560) · `test_tc_queue_n05_today_returns_the_date_after_stepping_back` | Khớp |
| TC_QUEUE_E02 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L570) · `test_tc_queue_e02_jump_to_oldest_outside_day` | Khớp |
| TC_RV_N01 | [E2E](../../../../tests/e2e/test_admin_e2e.py#L775) `test_the_review_queue_is_read_one_class_at_a_time` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

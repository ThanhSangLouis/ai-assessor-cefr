# Test Case Report — Thống kê lớp

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Thống kê lớp |
| Phạm vi test | `/teach/stats` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Thống kê lớp. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/teacher/stats/StatsApp.tsx) |
| Tổng số test case | 10 |
| Breakdown | Normal: 7 · Abnormal: 1 · Boundary: 1 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng giảng viên QA có 2 lớp khác nhau, một lớp có bài đã chấm và một lớp chưa có bài. Chuẩn bị thêm một giảng viên chỉ có 1 lớp cho ca tương ứng.

---

## 2. Test Case Matrix

### 2.1. Thống kê lớp

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STATS_N01 | FE | Normal | Mở thống kê khi chỉ dạy một lớp | G chỉ dạy lớp L1 | 1. Mở **Thống kê**. | Tiêu đề khối thống kê hiện L1 và không hiện ô chọn lớp | Cao |
| TC_STATS_N02 | FE | Normal | Xem tổng hợp hai lớp | G dạy L1 và L2 | 1. Mở **Thống kê** khi URL không có lớp đã chọn. | Khối thống kê báo **Tất cả lớp của tôi** và số lớp là 2 | Cao |
| TC_STATS_N03 | FE | Normal | Chọn thống kê lớp cụ thể | G dạy L1 và L2 | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn L2 ở ô **Lớp**. | Khối thống kê đổi sang L2 và URL có tham số lớp | Cao |
| TC_STATS_N04 | FE | Normal | Đổi đơn vị thời gian | Lớp có bài trong nhiều ngày của khoảng đang xem | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Trong **Hoạt động theo thời gian**, lần lượt chuyển Ngày, Tuần, Tháng. | Nhãn hàng và biểu đồ cập nhật theo đơn vị đã chọn | Cao |
| TC_STATS_N05 | FE | Normal | Dùng khoảng ngày tùy chọn | Biết ngày có bài của lớp | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn khoảng thời gian tùy chỉnh gồm ngày đó. | Bảng và tổng số lượt phản ánh khoảng đã nhập | Cao |
| TC_STATS_N06 | FE | Normal | Phân bố band của lớp có điểm | Lớp có bài đã chấm và sinh viên có số liệu band | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn lớp và cuộn đến **Phân bố band**. | Thấy mục phân bố band của lớp được chọn | Cao |
| TC_STATS_N07 | FE | Normal | In hoặc lưu PDF theo lớp | Đang xem L2 | 1. Đăng nhập giảng viên và mở **Thống kê**.<br>2. Chọn lớp L2.<br>3. Bấm **In hoặc lưu PDF**.<br>4. Trong khung xem trước, kiểm tên lớp và dòng thời điểm lấy số liệu rồi đóng hộp thoại. | Bản xem trước có phạm vi L2 và dòng thời điểm lấy số liệu | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STATS_A01 | FE | Abnormal | Học viên không mở thống kê lớp giảng viên | Đăng nhập tài khoản học viên QA | 1. Mở trực tiếp `/teach/stats`. | Không xem được số liệu lớp dành cho giảng viên | Trung bình |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STATS_B01 | FE | Boundary | Lớp chưa có bài chấm | G có quyền với lớp thử chưa có bài đã chấm | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn lớp đó và đọc phần tổng hợp. | Hiện **Chưa có bài nào được chấm** | Trung bình |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STATS_E01 | FE | Edge | Tải lại giữ lớp đã chọn | G đang xem riêng L2 | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Tải lại trình duyệt. | Ô lớp và khối thống kê vẫn là L2 | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Thống kê lớp

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STATS_N01 | FE | Normal | Mở thống kê khi chỉ dạy một lớp | 1. Mở **Thống kê**. | Tiêu đề khối thống kê hiện L1 và không hiện ô chọn lớp | Cao |
| TC_STATS_N02 | FE | Normal | Xem tổng hợp hai lớp | 1. Mở **Thống kê** khi URL không có lớp đã chọn. | Khối thống kê báo **Tất cả lớp của tôi** và số lớp là 2 | Cao |
| TC_STATS_N03 | FE | Normal | Chọn thống kê lớp cụ thể | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn L2 ở ô **Lớp**. | Khối thống kê đổi sang L2 và URL có tham số lớp | Cao |
| TC_STATS_E01 | FE | Edge | Tải lại giữ lớp đã chọn | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Tải lại trình duyệt. | Ô lớp và khối thống kê vẫn là L2 | Trung bình |
| TC_STATS_B01 | FE | Boundary | Lớp chưa có bài chấm | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn lớp đó và đọc phần tổng hợp. | Hiện **Chưa có bài nào được chấm** | Trung bình |
| TC_STATS_N04 | FE | Normal | Đổi đơn vị thời gian | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Trong **Hoạt động theo thời gian**, lần lượt chuyển Ngày, Tuần, Tháng. | Nhãn hàng và biểu đồ cập nhật theo đơn vị đã chọn | Cao |
| TC_STATS_N05 | FE | Normal | Dùng khoảng ngày tùy chọn | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn khoảng thời gian tùy chỉnh gồm ngày đó. | Bảng và tổng số lượt phản ánh khoảng đã nhập | Cao |
| TC_STATS_N06 | FE | Normal | Phân bố band của lớp có điểm | 1. Mở màn hình tại `/teach/stats` trên QA.<br>2. Chọn lớp và cuộn đến **Phân bố band**. | Thấy mục phân bố band của lớp được chọn | Cao |
| TC_STATS_N07 | FE | Normal | In hoặc lưu PDF theo lớp | 1. Đăng nhập giảng viên và mở **Thống kê**.<br>2. Chọn lớp L2.<br>3. Bấm **In hoặc lưu PDF**.<br>4. Trong khung xem trước, kiểm tên lớp và dòng thời điểm lấy số liệu rồi đóng hộp thoại. | Bản xem trước có phạm vi L2 và dòng thời điểm lấy số liệu | Cao |
| TC_STATS_A01 | FE | Abnormal | Học viên không mở thống kê lớp giảng viên | 1. Mở trực tiếp `/teach/stats`. | Không xem được số liệu lớp dành cho giảng viên | Trung bình |

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_STATS_E01 | Tải lại giữ lớp đã chọn | G đang xem riêng L2 | Ô lớp và khối thống kê vẫn là L2 | Trung bình |

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/teacher/stats/StatsApp.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Mở thống kê khi chỉ dạy một lớp | Mở thống kê khi chỉ dạy một lớp | TC_STATS_N01 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Xem tổng hợp hai lớp | Xem tổng hợp hai lớp | TC_STATS_N02 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Chọn thống kê lớp cụ thể | Chọn thống kê lớp cụ thể | TC_STATS_N03 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Tải lại giữ lớp đã chọn | Tải lại giữ lớp đã chọn | TC_STATS_E01 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Lớp chưa có bài chấm | Lớp chưa có bài chấm | TC_STATS_B01 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Đổi đơn vị thời gian | Đổi đơn vị thời gian | TC_STATS_N04 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Dùng khoảng ngày tùy chọn | Dùng khoảng ngày tùy chọn | TC_STATS_N05 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Phân bố band của lớp có điểm | Phân bố band của lớp có điểm | TC_STATS_N06 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| In hoặc lưu PDF theo lớp | In hoặc lưu PDF theo lớp | TC_STATS_N07 | [AC-29.4](../../../srs/SRS.md#L758), [UC-31](../../../srs/SRS.md#L2541) — AC liên quan |
| Học viên không mở thống kê lớp giảng viên | Học viên không mở thống kê lớp giảng viên | TC_STATS_A01 | [FR-32](../../../srs/SRS.md#L788), [AC-32.1](../../../srs/SRS.md#L795) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_STATS_N01 | [E2E lọc theo lớp](../../../../tests/e2e/test_admin_e2e.py#L727) · `test_class_statistics_are_read_one_class_at_a_time` | Khớp |
| TC_STATS_N02 | [E2E lọc theo lớp](../../../../tests/e2e/test_admin_e2e.py#L727) · `test_class_statistics_are_read_one_class_at_a_time` | Khớp |
| TC_STATS_N03 | [E2E lọc theo lớp](../../../../tests/e2e/test_admin_e2e.py#L727) · `test_class_statistics_are_read_one_class_at_a_time` | Khớp |
| TC_STATS_E01 | [E2E lọc theo lớp](../../../../tests/e2e/test_admin_e2e.py#L727) · `test_class_statistics_are_read_one_class_at_a_time` | Khớp |
| TC_STATS_B01 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L745) · `test_class_statistics_are_read_one_class_at_a_time` | Khớp |
| TC_STATS_N04 | [E2E khoảng thời gian](../../../../tests/e2e/test_teacher_e2e.py#L209) · `test_the_class_chart_filters_by_day_week_month_and_a_custom_range` | Khớp |
| TC_STATS_N05 | [E2E khoảng thời gian](../../../../tests/e2e/test_teacher_e2e.py#L209) · `test_the_class_chart_filters_by_day_week_month_and_a_custom_range` | Khớp |
| TC_STATS_N06 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L353) · `test_tc_stats_n06_selected_class_has_its_band_counts` | Khớp |
| TC_STATS_N07 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L745) · `test_class_statistics_are_read_one_class_at_a_time` | Khớp |
| TC_STATS_A01 | [Quyền xem thống kê](../../../../tests/e2e/test_teacher_e2e.py#L292) · `test_a_student_cannot_read_the_class_figures` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

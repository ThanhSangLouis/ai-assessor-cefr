# Test Case Report — Quản trị AI viết lại

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Quản trị AI viết lại |
| Phạm vi test | `/admin/ai` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Quản trị AI viết lại. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/admin/coach/CoachTab.tsx) |
| Tổng số test case | 5 |
| Breakdown | Normal: 4 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng quản trị viên QA có dữ liệu thống kê AI mẫu. Ca đọc cấu hình chỉ xem trạng thái hiện có.

---

## 2. Test Case Matrix

### 2.1. Quản trị AI viết lại

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_COACH_N01 | FE | Normal | Xem lịch sử sử dụng AI | QA bật phần thống kê AI | 1. Mở **AI viết lại**, tìm **Lịch sử sử dụng**. | Hiện số yêu cầu hoặc biểu đồ sử dụng | Cao |
| TC_COACH_N02 | FE | Normal | Làm mới số liệu | Đang mở lịch sử và không có lỗi cấu hình | 1. Mở màn hình tại `/admin/ai` trên QA.<br>2. Bấm **Làm mới** và đợi tải xong. | Thẻ lịch sử tải lại và hiện số liệu hiện có | Cao |
| TC_COACH_N03 | FE | Normal | Đổi biểu đồ cột sang đường | Lịch sử có dữ liệu mẫu | 1. Mở màn hình tại `/admin/ai` trên QA.<br>2. Bấm **Cột**.<br>3. Bấm **Đường**. | Biểu đồ đổi kiểu và vẫn dùng khoảng ngày đã chọn | Cao |
| TC_COACH_N04 | FE | Normal | Xem lịch sử theo khoảng tùy chọn | Biết một khoảng có dữ liệu sử dụng | 1. Mở màn hình tại `/admin/ai` trên QA.<br>2. Chọn khoảng tùy chỉnh.<br>3. Nhập Từ ngày và Đến ngày. | Nhãn và kết quả lịch sử cập nhật theo hai ngày đã nhập | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_COACH_A01 | FE | Abnormal | Đọc trạng thái khi QA chưa bật AI | Dùng QA đã tắt nhà cung cấp AI | 1. Mở **AI viết lại**. | Hiện nhãn **Chưa bật** hoặc lý do cấu hình tương ứng | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Quản trị AI viết lại

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_COACH_N01 | FE | Normal | Xem lịch sử sử dụng AI | 1. Mở **AI viết lại**, tìm **Lịch sử sử dụng**. | Hiện số yêu cầu hoặc biểu đồ sử dụng | Cao |
| TC_COACH_N02 | FE | Normal | Làm mới số liệu | 1. Mở màn hình tại `/admin/ai` trên QA.<br>2. Bấm **Làm mới** và đợi tải xong. | Thẻ lịch sử tải lại và hiện số liệu hiện có | Cao |
| TC_COACH_N03 | FE | Normal | Đổi biểu đồ cột sang đường | 1. Mở màn hình tại `/admin/ai` trên QA.<br>2. Bấm **Cột**.<br>3. Bấm **Đường**. | Biểu đồ đổi kiểu và vẫn dùng khoảng ngày đã chọn | Cao |
| TC_COACH_N04 | FE | Normal | Xem lịch sử theo khoảng tùy chọn | 1. Mở màn hình tại `/admin/ai` trên QA.<br>2. Chọn khoảng tùy chỉnh.<br>3. Nhập Từ ngày và Đến ngày. | Nhãn và kết quả lịch sử cập nhật theo hai ngày đã nhập | Cao |
| TC_COACH_A01 | FE | Abnormal | Đọc trạng thái khi QA chưa bật AI | 1. Mở **AI viết lại**. | Hiện nhãn **Chưa bật** hoặc lý do cấu hình tương ứng | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/admin/coach/CoachTab.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Xem lịch sử sử dụng AI | Xem lịch sử sử dụng AI | TC_COACH_N01 | [UC-33](../../../srs/SRS.md#L2591) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Làm mới số liệu | Làm mới số liệu | TC_COACH_N02 | [UC-33](../../../srs/SRS.md#L2591) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đổi biểu đồ cột sang đường | Đổi biểu đồ cột sang đường | TC_COACH_N03 | [UC-33](../../../srs/SRS.md#L2591) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Xem lịch sử theo khoảng tùy chọn | Xem lịch sử theo khoảng tùy chọn | TC_COACH_N04 | [UC-33](../../../srs/SRS.md#L2591) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đọc trạng thái khi QA chưa bật AI | Đọc trạng thái khi QA chưa bật AI | TC_COACH_A01 | [UC-33](../../../srs/SRS.md#L2591) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_COACH_N01 | [E2E tab AI](../../../../tests/e2e/test_admin_e2e.py#L1005) · `test_the_language_model_tab_refreshes` | Khớp |
| TC_COACH_N02 | [E2E tab AI](../../../../tests/e2e/test_admin_e2e.py#L1005) · `test_the_language_model_tab_refreshes` | Khớp |
| TC_COACH_N03 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L1069) · `test_ai_history_renders_the_custom_range_in_both_chart_styles` | Khớp |
| TC_COACH_N04 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L1069) · `test_ai_history_renders_the_custom_range_in_both_chart_styles` | Khớp |
| TC_COACH_A01 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L1095) · `test_tc_coach_a01_unconfigured_provider_is_labelled_as_off` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

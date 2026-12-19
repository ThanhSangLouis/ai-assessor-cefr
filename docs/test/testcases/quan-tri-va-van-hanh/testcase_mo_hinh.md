# Test Case Report — Quản trị mô hình chấm

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Quản trị mô hình chấm |
| Phạm vi test | `/admin/models` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Quản trị mô hình chấm. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/admin/models/ModelsTab.tsx) |
| Tổng số test case | 4 |
| Breakdown | Normal: 3 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng tài khoản quản trị viên trên QA với danh sách mô hình mẫu. Với ca kích hoạt, chỉ mở rồi hủy xác nhận.

---

## 2. Test Case Matrix

### 2.1. Quản trị mô hình chấm

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_MODELS_N01 | FE | Normal | Nhận diện mô hình đang chấm | QA có mô hình đang dùng | 1. Mở **Mô hình** và xem cột Trạng thái. | Dòng hiện hành có nhãn **Đang chấm** | Cao |
| TC_MODELS_N02 | FE | Normal | Đọc trạng thái hiệu chuẩn | Danh sách có mô hình với thông tin hiệu chuẩn | 1. Mở màn hình tại `/admin/models` trên QA.<br>2. Xem phần ngay dưới tên mô hình. | Nhãn **Đã hiệu chuẩn** hoặc **Chưa hiệu chuẩn** khớp mô hình | Cao |
| TC_MODELS_N03 | FE | Normal | Hủy trước khi đổi mô hình | QA có mô hình tương thích chưa dùng | 1. Mở màn hình tại `/admin/models` trên QA.<br>2. Bấm **Kích hoạt** ở dòng đó rồi hủy xác nhận. | Hộp xác nhận xuất hiện trước khi đổi; mô hình đang chấm giữ nguyên | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_MODELS_A01 | FE | Abnormal | Mô hình không tương thích không có nút kích hoạt | QA có mô hình được gắn trạng thái không tương thích | 1. Mở màn hình tại `/admin/models` trên QA.<br>2. Tìm dòng có nhãn **Không tương thích**. | Dòng này không có nút **Kích hoạt** | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Quản trị mô hình chấm

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_MODELS_N01 | FE | Normal | Nhận diện mô hình đang chấm | 1. Mở **Mô hình** và xem cột Trạng thái. | Dòng hiện hành có nhãn **Đang chấm** | Cao |
| TC_MODELS_N02 | FE | Normal | Đọc trạng thái hiệu chuẩn | 1. Mở màn hình tại `/admin/models` trên QA.<br>2. Xem phần ngay dưới tên mô hình. | Nhãn **Đã hiệu chuẩn** hoặc **Chưa hiệu chuẩn** khớp mô hình | Cao |
| TC_MODELS_A01 | FE | Abnormal | Mô hình không tương thích không có nút kích hoạt | 1. Mở màn hình tại `/admin/models` trên QA.<br>2. Tìm dòng có nhãn **Không tương thích**. | Dòng này không có nút **Kích hoạt** | Trung bình |
| TC_MODELS_N03 | FE | Normal | Hủy trước khi đổi mô hình | 1. Mở màn hình tại `/admin/models` trên QA.<br>2. Bấm **Kích hoạt** ở dòng đó rồi hủy xác nhận. | Hộp xác nhận xuất hiện trước khi đổi; mô hình đang chấm giữ nguyên | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/admin/models/ModelsTab.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Nhận diện mô hình đang chấm | Nhận diện mô hình đang chấm | TC_MODELS_N01 | [FR-36](../../../srs/SRS.md#L837) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đọc trạng thái hiệu chuẩn | Đọc trạng thái hiệu chuẩn | TC_MODELS_N02 | [FR-36](../../../srs/SRS.md#L837) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mô hình không tương thích không có nút kích hoạt | Mô hình không tương thích không có nút kích hoạt | TC_MODELS_A01 | [AC-36.2](../../../srs/SRS.md#L845) — AC liên quan |
| Hủy trước khi đổi mô hình | Hủy trước khi đổi mô hình | TC_MODELS_N03 | [AC-36.2](../../../srs/SRS.md#L845) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_MODELS_N01 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L1102) · `test_the_models_table_identifies_the_active_model_and_calibration` | Khớp |
| TC_MODELS_N02 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L1102) · `test_the_models_table_identifies_the_active_model_and_calibration` | Khớp |
| TC_MODELS_A01 | [E2E kích hoạt](../../../../tests/e2e/test_ui_e2e.py#L652) · `test_admin_activation_asks_first_and_only_compatible_models_offer_it` | Khớp |
| TC_MODELS_N03 | [E2E kích hoạt](../../../../tests/e2e/test_ui_e2e.py#L652) · `test_admin_activation_asks_first_and_only_compatible_models_offer_it` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

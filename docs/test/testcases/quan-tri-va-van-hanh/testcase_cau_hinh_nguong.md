# Test Case Report — Cấu hình ngưỡng đánh giá

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Cấu hình ngưỡng đánh giá |
| Phạm vi test | `/admin/config` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Cấu hình ngưỡng đánh giá. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 1 |
| Breakdown | Normal: 1 · Abnormal: 0 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm các màn quản trị, cấu hình mà luồng học viên đọc lại, kiểm tra sẵn sàng, báo cáo uptime và thời gian phản hồi. Cảnh báo sự cố chỉ dùng GitHub CLI giả lập trong test.

Tạo một quản trị viên Q, một học viên A và một giảng viên G. Dùng môi trường QA có dữ liệu mẫu. Kiểm hiệu năng trên `live_server` với 20 người dùng đồng thời và 10 lượt mỗi đường dẫn. Dùng đồng hồ cố định cho ca uptime.

Tham chiếu [D115](../../plans/TEST_PLAN_D115.md) và [kế hoạch tổng](../../TEST_PLAN.md).

---

## 2. Test Case Matrix

### 2.1. Cấu hình ngưỡng đánh giá

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_N03 | Cross | Normal | Ngưỡng QC mới đến màn nộp bài | Q và A đã đăng nhập; ghi lại giá trị ngưỡng đang hiển thị | 1. Mở màn hình tại `/admin/config` trên QA.<br>2. Q lưu ngưỡng thời lượng hợp lệ khác giá trị ban đầu theo fixture; A mở lại màn nộp bài. | Màn nộp hiển thị ngưỡng mới đã lưu | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Cấu hình ngưỡng đánh giá

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_N03 | Cross | Normal | Ngưỡng QC mới đến màn nộp bài | 1. Mở màn hình tại `/admin/config` trên QA.<br>2. Q lưu ngưỡng thời lượng hợp lệ khác giá trị ban đầu theo fixture; A mở lại màn nộp bài. | Màn nộp hiển thị ngưỡng mới đã lưu | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Admin** [Điểm vào giao diện quản trị](../../../../frontend/src/admin/main.tsx)
- **Config** [Cấu hình đánh giá](../../../../src/aicefr/services/core/assessment/admin_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Ngưỡng QC mới đến màn nộp bài | Config, Admin | TC_OP_N03 | [AC-08.1](../../../srs/SRS.md#L445) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_OP_N03 | [E2E](../../../../tests/e2e/test_ui_e2e.py#L625) `test_admin_edits_a_threshold_and_the_submit_page_follows` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

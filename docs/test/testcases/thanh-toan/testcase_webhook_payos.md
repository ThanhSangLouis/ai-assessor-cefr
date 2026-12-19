# Test Case Report — Ghi nhận thanh toán qua webhook

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Ghi nhận thanh toán qua webhook |
| Phạm vi test | `/api/v1/billing/notify/payos` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Ghi nhận thanh toán qua webhook. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 2 |
| Breakdown | Normal: 0 · Abnormal: 1 · Boundary: 0 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm giữ và quyết toán lượt, tạo đơn và ghi nhận thanh toán. Các tình huống payOS dùng transport giả và fixture trong repo. Giá, gói và số dư trong ca là dữ liệu thử.

Tạo tài khoản A với sổ lượt riêng mỗi ca. Nhóm sổ dùng đơn vị nguyên của fixture: 1.000 tương ứng một lượt. Nhóm thanh toán dùng gói 10 lượt của `tests/test_d095_payos.py`, số dư đầu 0 và cổng payOS giả.

Tham chiếu [D049](../../plans/TEST_PLAN_D049.md), [D095](../../plans/TEST_PLAN_D095.md), [D098](../../plans/TEST_PLAN_D098.md) và [D099](../../plans/TEST_PLAN_D099.md).

---

## 2. Test Case Matrix

### 2.1. Ghi nhận thanh toán qua webhook

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_A03 | BE | Abnormal | Thông báo thanh toán không hợp lệ không cộng lượt | Đơn thử 10 lượt đang chờ | 1. Gửi thông báo thử lần lượt với chữ ký sai và số tiền khác số tiền của đơn. | Chữ ký sai trả HTTP 400; sai số tiền không làm đơn được cộng lượt; số dư A vẫn 0 | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_E02 | BE | Edge | Webhook đúng được gửi lại | Cổng giả đã ghi nhận trả tiền cho đơn 10 lượt; A chưa mở trang quay lại | 1. Gửi thông báo hợp lệ hai lần và kiểm số dư sau mỗi lần. | Lần đầu cộng 10, lần sau số dư vẫn 10 | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_BL_E02 | Webhook đúng được gửi lại | Cổng giả đã ghi nhận trả tiền cho đơn 10 lượt; A chưa mở trang quay lại | Lần đầu cộng 10, lần sau số dư vẫn 10 | Cao |

---

## 6. Traceability Matrix

- **Bill** [API đơn và thông báo thanh toán](../../../../src/aicefr/services/core/billing/billing_api.py)
- **Pay** [Bộ kết nối payOS](../../../../src/aicefr/billing/payos_gateway.py)
- **State** [Trạng thái đơn](../../../../src/aicefr/billing/order_state.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Thông báo thanh toán không hợp lệ không cộng lượt | Bill, Pay | TC_BL_A03 | [AC-100.3](../../../srs/SRS.md#L1750) — SRS dẫn tên test |
| Webhook đúng được gửi lại | Bill, Pay, State | TC_BL_E02 | [AC-100.3](../../../srs/SRS.md#L1750) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_BL_A03 | [payOS](../../../../tests/test_d095_payos.py#L164) `test_the_payos_webhook_alone_credits_the_runs_once` | Khớp |
| TC_BL_E02 | [payOS](../../../../tests/test_d095_payos.py#L164) `test_the_payos_webhook_alone_credits_the_runs_once` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

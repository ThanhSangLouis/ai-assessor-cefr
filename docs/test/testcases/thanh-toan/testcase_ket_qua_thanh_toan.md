# Test Case Report — Kết quả thanh toán

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Kết quả thanh toán |
| Phạm vi test | `/billing/return/payos` · Giao diện QA hoặc Postman theo cột Scope |
| Phạm vi ảnh hưởng (PVAH) | Kết quả thanh toán. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 2 |
| Breakdown | Normal: 1 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm giữ và quyết toán lượt, tạo đơn và ghi nhận thanh toán. Các tình huống payOS dùng transport giả và fixture trong repo. Giá, gói và số dư trong ca là dữ liệu thử.

Tạo tài khoản A với sổ lượt riêng mỗi ca. Nhóm sổ dùng đơn vị nguyên của fixture: 1.000 tương ứng một lượt. Nhóm thanh toán dùng gói 10 lượt của `tests/test_d095_payos.py`, số dư đầu 0 và cổng payOS giả.

Tham chiếu [D049](../../plans/TEST_PLAN_D049.md), [D095](../../plans/TEST_PLAN_D095.md), [D098](../../plans/TEST_PLAN_D098.md) và [D099](../../plans/TEST_PLAN_D099.md).

---

## 2. Test Case Matrix

### 2.1. Kết quả thanh toán

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_N03 | Cross | Normal | Thanh toán một đơn rồi quay lại | payOS giả cấp link cho đơn 10 lượt của A | 1. Mở màn hình tại `/billing/return/payos` trên QA.<br>2. Tạo đơn qua POST `/api/v1/me/credit-orders`; đánh dấu đã trả trên cổng giả.<br>3. Mở URL quay lại hai lần. | Đơn thành đã thanh toán và ví cộng đúng 10 lượt, lần mở lại không cộng thêm | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_A04 | Cross | Abnormal | Rời trang thanh toán chưa làm đơn thành đã trả | Cổng giả còn báo đang chờ, ví A bằng 0 | 1. Mở trang quay lại với trạng thái URL `PAID`.<br>2. Thử link `left=1&cancel=true`. | Đơn vẫn chờ và ví vẫn 0. Lịch sử gói đã mua chưa liệt kê đơn này | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_N03 | POST | `/api/v1/me/credit-orders` | payOS giả cấp link cho đơn 10 lượt của A | Xem kết quả theo ca | Đơn thành đã thanh toán và ví cộng đúng 10 lượt, lần mở lại không cộng thêm | Normal |

---

## 4. UI Test Cases

### 4.1. Kết quả thanh toán

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_N03 | Cross | Normal | Thanh toán một đơn rồi quay lại | 1. Mở màn hình tại `/billing/return/payos` trên QA.<br>2. Tạo đơn qua POST `/api/v1/me/credit-orders`; đánh dấu đã trả trên cổng giả.<br>3. Mở URL quay lại hai lần. | Đơn thành đã thanh toán và ví cộng đúng 10 lượt, lần mở lại không cộng thêm | Cao |
| TC_BL_A04 | Cross | Abnormal | Rời trang thanh toán chưa làm đơn thành đã trả | 1. Mở trang quay lại với trạng thái URL `PAID`.<br>2. Thử link `left=1&cancel=true`. | Đơn vẫn chờ và ví vẫn 0. Lịch sử gói đã mua chưa liệt kê đơn này | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Bill** [API đơn và thông báo thanh toán](../../../../src/aicefr/services/core/billing/billing_api.py)
- **Pay** [Bộ kết nối payOS](../../../../src/aicefr/billing/payos_gateway.py)
- **State** [Trạng thái đơn](../../../../src/aicefr/billing/order_state.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Thanh toán một đơn rồi quay lại | Bill, Pay | TC_BL_N03 | [AC-91.6](../../../srs/SRS.md#L1637), [AC-100.2](../../../srs/SRS.md#L1749) — SRS dẫn tên test |
| Rời trang thanh toán chưa làm đơn thành đã trả | Bill, Pay, State | TC_BL_A04 | [AC-100.4](../../../srs/SRS.md#L1751) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_BL_N03 | [Playwright](../../../../tests/e2e/test_billing_e2e.py#L211) · `test_a_learner_buys_a_pack_and_gets_a_receipt` | Khớp |
| TC_BL_A04 | [Playwright](../../../../tests/e2e/test_billing_e2e.py#L256) · `test_a_cancelled_payment_credits_nothing` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

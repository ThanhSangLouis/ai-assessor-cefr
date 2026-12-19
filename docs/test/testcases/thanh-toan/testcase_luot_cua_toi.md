# Test Case Report — Lượt của tôi và đặt mua gói

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Lượt của tôi và đặt mua gói |
| Phạm vi test | `/credits` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Lượt của tôi và đặt mua gói. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 1 |
| Breakdown | Normal: 0 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm giữ và quyết toán lượt, tạo đơn và ghi nhận thanh toán. Các tình huống payOS dùng transport giả và fixture trong repo. Giá, gói và số dư trong ca là dữ liệu thử.

Tạo tài khoản A với sổ lượt riêng mỗi ca. Nhóm sổ dùng đơn vị nguyên của fixture: 1.000 tương ứng một lượt. Nhóm thanh toán dùng gói 10 lượt của `tests/test_d095_payos.py`, số dư đầu 0 và cổng payOS giả.

Tham chiếu [D049](../../plans/TEST_PLAN_D049.md), [D095](../../plans/TEST_PLAN_D095.md), [D098](../../plans/TEST_PLAN_D098.md) và [D099](../../plans/TEST_PLAN_D099.md).

---

## 2. Test Case Matrix

### 2.1. Lượt của tôi và đặt mua gói

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_A05 | BE | Abnormal | Không bán gói khi triển khai tắt thanh toán | Triển khai thử không cho bán gói lượt | 1. Gọi POST `/api/v1/me/credit-orders` với yêu cầu gói hợp lệ. | HTTP 409, thông báo bản triển khai này không bán gói lượt | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_A05 | POST | `/api/v1/me/credit-orders` | Triển khai thử không cho bán gói lượt | 409 | HTTP 409, thông báo bản triển khai này không bán gói lượt | Abnormal |

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Bill** [API đơn và thông báo thanh toán](../../../../src/aicefr/services/core/billing/billing_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Không bán gói khi triển khai tắt thanh toán | Bill | TC_BL_A05 | [AC-87.3](../../../srs/SRS.md#L1579) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_BL_A05 | [API](../../../../tests/test_d095_payos.py#L220) · `test_tc_bl_a05_disabled_billing_refuses_a_valid_credit_pack` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

# Test Case Report — Xác minh địa chỉ email

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Xác minh địa chỉ email |
| Phạm vi test | `Tài khoản · Email` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Xác minh địa chỉ email. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 1 |
| Breakdown | Normal: 1 · Abnormal: 0 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm đăng ký, đăng nhập, xác minh email, khôi phục mật khẩu và vòng đời thành viên lớp. Quyền duyệt bài nằm ở bộ ca giảng viên. Tác vụ quản trị tài khoản hàng loạt nằm ở bộ ca quản trị.

Dùng hộp thư giả lập, tài khoản học viên A/B, giảng viên G1/G2, quản trị viên Q và lớp L1 của G1. G2 không dạy L1. Dùng email miền `example.test` chưa tồn tại cho ca đăng ký.

Đối chiếu lịch sử ở [D065](../../plans/TEST_PLAN_D065.md) và [D101](../../plans/TEST_PLAN_D101.md).

---

## 2. Test Case Matrix

### 2.1. Xác minh địa chỉ email

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_N02 | BE | Normal | Xác minh email bằng mã mới nhận | A mới đăng ký; hộp thư thử có mã xác minh | 1. Lấy mã từ thư.<br>2. Gửi POST `/api/v1/me/email/verify`.<br>3. Kiểm trạng thái email và gửi lại mã cũ. | Email chuyển sang đã xác minh; mã cũ không xác minh thêm lần nữa | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_N02 | POST | `/api/v1/me/email/verify` | A mới đăng ký; hộp thư thử có mã xác minh | Xem kết quả theo ca | Email chuyển sang đã xác minh; mã cũ không xác minh thêm lần nữa | Normal |

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Email** [API xác minh và khôi phục](../../../../src/aicefr/services/core/identity/email_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Xác minh email bằng mã mới nhận | Email | TC_AC_N02 | [AC-93.1](../../../srs/SRS.md#L1666) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_AC_N02 | [Email](../../../../tests/test_d079_email.py#L96) `test_signing_up_sends_a_code_that_verifies_the_address_once` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

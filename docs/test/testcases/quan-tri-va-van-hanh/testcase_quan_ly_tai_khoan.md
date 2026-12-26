# Test Case Report — Quản lý tài khoản

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Quản lý tài khoản |
| Phạm vi test | `/admin/accounts` · Giao diện QA hoặc Postman theo cột Scope |
| Phạm vi ảnh hưởng (PVAH) | Quản lý tài khoản. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 2 |
| Breakdown | Normal: 1 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm các màn quản trị, cấu hình mà luồng học viên đọc lại, kiểm tra sẵn sàng, báo cáo uptime và thời gian phản hồi. Cảnh báo sự cố chỉ dùng GitHub CLI giả lập trong test.

Tạo một quản trị viên Q, một học viên A và một giảng viên G. Dùng môi trường QA có dữ liệu mẫu. Kiểm hiệu năng trên `live_server` với 20 người dùng đồng thời và 10 lượt mỗi đường dẫn. Dùng đồng hồ cố định cho ca uptime.

Tham chiếu [D115](../../plans/TEST_PLAN_D115.md) và [kế hoạch tổng](../../TEST_PLAN.md).

---

## 2. Test Case Matrix

### 2.1. Quản lý tài khoản

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_N02 | Cross | Normal | Vô hiệu hóa rồi bật lại tài khoản | Q quản lý A. A có phiên đang hoạt động | 1. Mở màn hình tại `/admin/accounts` trên QA.<br>2. Q chọn vô hiệu hóa A; A thử dùng phiên cũ. Q bật lại rồi A đăng nhập lại. | Phiên cũ mất quyền sau khi vô hiệu hóa; khi bật lại A có thể đăng nhập bằng thông tin hợp lệ | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_A01 | BE | Abnormal | Học viên không vào API quản trị | A đăng nhập vai trò học viên | 1. Gọi GET `/api/v1/admin/accounts`. | Yêu cầu bị từ chối theo vai trò và không trả danh sách tài khoản | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_A01 | GET | `/api/v1/admin/accounts` | A đăng nhập vai trò học viên | Xem kết quả theo ca | Yêu cầu bị từ chối theo vai trò và không trả danh sách tài khoản | Abnormal |

---

## 4. UI Test Cases

### 4.1. Quản lý tài khoản

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_N02 | Cross | Normal | Vô hiệu hóa rồi bật lại tài khoản | 1. Mở màn hình tại `/admin/accounts` trên QA.<br>2. Q chọn vô hiệu hóa A; A thử dùng phiên cũ. Q bật lại rồi A đăng nhập lại. | Phiên cũ mất quyền sau khi vô hiệu hóa; khi bật lại A có thể đăng nhập bằng thông tin hợp lệ | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Admin** [Điểm vào giao diện quản trị](../../../../frontend/src/admin/main.tsx)
- **Account** [API quản trị tài khoản](../../../../src/aicefr/services/core/identity/accounts_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Học viên không vào API quản trị | Account | TC_OP_A01 | [AC-52.6](../../../srs/SRS.md#L1050) — AC liên quan |
| Vô hiệu hóa rồi bật lại tài khoản | Admin, Account | TC_OP_N02 | [AC-52.4](../../../srs/SRS.md#L1048) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_OP_A01 | [Ma trận quyền](../../../../tests/test_admin_access.py#L167) `test_a_student_is_refused_every_admin_and_staff_route` | Khớp |
| TC_OP_N02 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L426) · `test_tc_op_n02_disabling_an_account_ends_its_session_until_it_is_enabled` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

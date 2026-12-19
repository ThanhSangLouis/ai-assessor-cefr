# Test Case Report — Lớp học và thành viên

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Lớp học và thành viên |
| Phạm vi test | `Lớp của tôi · /teach/classes` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Lớp học và thành viên. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 4 |
| Breakdown | Normal: 2 · Abnormal: 1 · Boundary: 0 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm đăng ký, đăng nhập, xác minh email, khôi phục mật khẩu và vòng đời thành viên lớp. Quyền duyệt bài nằm ở bộ ca giảng viên. Tác vụ quản trị tài khoản hàng loạt nằm ở bộ ca quản trị.

Dùng hộp thư giả lập, tài khoản học viên A/B, giảng viên G1/G2, quản trị viên Q và lớp L1 của G1. G2 không dạy L1. Dùng email miền `example.test` chưa tồn tại cho ca đăng ký.

Đối chiếu lịch sử ở [D065](../../plans/TEST_PLAN_D065.md) và [D101](../../plans/TEST_PLAN_D101.md).

---

## 2. Test Case Matrix

### 2.1. Lớp học và thành viên

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_N04 | BE | Normal | Chấp nhận lời mời mới trở thành thành viên | G1 mời A vào L1; A chưa chấp nhận | 1. Đọc lớp của A, POST `/api/v1/me/classes/{class_id}/accept`.<br>2. Đọc lại lớp và danh sách của G1. | Trước khi chấp nhận chưa tạo quyền xem bài; sau khi chấp nhận A là thành viên L1 | Cao |
| TC_AC_N05 | BE | Normal | Rời lớp thu hồi quyền xem bài qua lớp | A là thành viên L1 và có bài mà G1 đang xem được qua L1 | 1. A gửi POST `/api/v1/me/classes/{class_id}/leave`; G1 thử mở lại bài. | A rời L1 và G1 mất quyền xem qua L1 | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_A05 | BE | Abnormal | Giảng viên ngoài lớp không xem được chi tiết | G1 quản lý L1; G2 không có quyền với L1 | 1. G2 gọi GET `/api/v1/classes/{class_id}` của L1. | HTTP 404, không trả thông tin lớp | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_E01 | BE | Edge | Mã cũ mất hiệu lực khi đổi mã lớp | G1 tạo mã L1. A tham gia bằng mã hiện hành, sau đó G1 đổi mã | 1. B dùng mã cũ.<br>2. Thử mã mới qua POST `/api/v1/me/classes/join`. | Mã cũ trả 404; mã mới hợp lệ cho phép B tham gia | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_N04 | POST | `/api/v1/me/classes/{class_id}/accept` | G1 mời A vào L1; A chưa chấp nhận | Xem kết quả theo ca | Trước khi chấp nhận chưa tạo quyền xem bài; sau khi chấp nhận A là thành viên L1 | Normal |
| TC_AC_E01 | POST | `/api/v1/me/classes/join` | G1 tạo mã L1. A tham gia bằng mã hiện hành, sau đó G1 đổi mã | 404 | Mã cũ trả 404; mã mới hợp lệ cho phép B tham gia | Edge |
| TC_AC_A05 | GET | `/api/v1/classes/{class_id}` | G1 quản lý L1; G2 không có quyền với L1 | 404 | HTTP 404, không trả thông tin lớp | Abnormal |
| TC_AC_N05 | POST | `/api/v1/me/classes/{class_id}/leave` | A là thành viên L1 và có bài mà G1 đang xem được qua L1 | Xem kết quả theo ca | A rời L1 và G1 mất quyền xem qua L1 | Normal |

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_AC_E01 | Mã cũ mất hiệu lực khi đổi mã lớp | G1 tạo mã L1. A tham gia bằng mã hiện hành, sau đó G1 đổi mã | Mã cũ trả 404; mã mới hợp lệ cho phép B tham gia | Cao |

---

## 6. Traceability Matrix

- **Class** [API lớp học](../../../../src/aicefr/services/core/assessment/classes_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Chấp nhận lời mời mới trở thành thành viên | Class | TC_AC_N04 | [AC-88.6](../../../srs/SRS.md#L1593) — SRS dẫn tên test |
| Mã cũ mất hiệu lực khi đổi mã lớp | Class | TC_AC_E01 | [AC-88.8](../../../srs/SRS.md#L1595) — SRS dẫn tên test |
| Giảng viên ngoài lớp không xem được chi tiết | Class | TC_AC_A05 | [AC-88.3](../../../srs/SRS.md#L1590), [AC-106.13](../../../srs/SRS.md#L1852) — SRS dẫn tên test |
| Rời lớp thu hồi quyền xem bài qua lớp | Class | TC_AC_N05 | [AC-88.9](../../../srs/SRS.md#L1596) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_AC_N04 | [Lớp học](../../../../tests/test_classes.py#L140) `test_an_invited_student_gives_the_teacher_nothing_until_they_accept` | Khớp |
| TC_AC_E01 | [Lớp học](../../../../tests/test_classes.py#L187) `test_a_student_joins_by_the_class_code_until_it_changes_or_goes` | Khớp |
| TC_AC_A05 | [Lớp học](../../../../tests/test_classes.py#L57) `test_another_teachers_class_is_not_found` | Khớp |
| TC_AC_N05 | [Lớp học](../../../../tests/test_classes.py#L226) `test_a_student_who_leaves_takes_their_work_from_the_teacher` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

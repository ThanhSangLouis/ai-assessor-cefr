# Test Case Report — Hồ sơ cá nhân và phiên đăng nhập

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Hồ sơ cá nhân và phiên đăng nhập |
| Phạm vi test | `Postman · /api/v1/me/profile và /api/v1/me/sessions` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Hồ sơ cá nhân và phiên đăng nhập. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Lưu hồ sơ](../../../../src/aicefr/services/core/identity/accounts_api.py#L173) · [Đọc mục tiêu trên lộ trình](../../../../src/aicefr/services/core/learning/lessons_api.py#L388) · [Kiểm dữ liệu hồ sơ](../../../../src/aicefr/services/core/identity/accounts_api.py#L173) · [Danh sách và thu hồi phiên](../../../../src/aicefr/services/core/identity/accounts_api.py#L323) |
| Tổng số test case | 3 |
| Breakdown | Normal: 1 · Abnormal: 0 · Boundary: 1 · Edge: 1 |

### Dữ liệu cần chuẩn bị

**Kênh tự kiểm** Postman trên môi trường QA. Dùng tài khoản học viên thử, giữ cookie mỗi phiên trong cookie jar riêng. [Hướng dẫn đăng nhập và tự kiểm](../../SELF_TEST.md)

---

## 2. Test Case Matrix

### 2.1. Hồ sơ cá nhân và phiên đăng nhập

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_N06 | BE | Normal | Đổi mục tiêu hằng ngày thành 10 phút | QA, học viên A đã đăng nhập | 1. Ghi lại mục tiêu hiện tại từ GET `/api/v1/me/account`. PATCH `/api/v1/me/profile` với JSON `{"daily_goal_seconds":600}`, rồi GET `/api/v1/learn`. Sau cùng khôi phục giá trị ban đầu. | PATCH trả 200; GET trả `today.goal_seconds=600` | Trung bình |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_B01 | BE | Boundary | Từ chối mục tiêu không có trong danh sách | QA, học viên A đã đăng nhập | 1. PATCH `/api/v1/me/profile` với JSON `{"daily_goal_seconds":90}`. | HTTP 422 | Trung bình |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_E02 | BE | Edge | Thu hồi một phiên của chính mình | Cùng tài khoản QA đăng nhập ở hai phiên. Dùng hồ sơ trình duyệt riêng hoặc cookie jar riêng để phân biệt A1 và A2 | 1. Ở A1, GET `/api/v1/me/sessions`.<br>2. Chọn `session_id` có `current=false`; DELETE `/api/v1/me/sessions/{session_id}`. Ở A2.<br>3. Gọi GET `/api/v1/me`. | DELETE trả `{"revoked":true,"current":false}`; A2 nhận HTTP 401 | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_N06 | GET | `/api/v1/me/account` | QA, học viên A đã đăng nhập | 200 | PATCH trả 200; GET trả `today.goal_seconds=600` | Normal |
| TC_AC_N06 | PATCH | `/api/v1/me/profile` | `{"daily_goal_seconds":600}` | 200 | PATCH trả 200; GET trả `today.goal_seconds=600` | Normal |
| TC_AC_N06 | GET | `/api/v1/learn` | QA, học viên A đã đăng nhập | 200 | PATCH trả 200; GET trả `today.goal_seconds=600` | Normal |
| TC_AC_B01 | PATCH | `/api/v1/me/profile` | `{"daily_goal_seconds":90}` | 422 | HTTP 422 | Boundary |
| TC_AC_E02 | GET | `/api/v1/me/sessions` | Cùng tài khoản QA đăng nhập ở hai phiên. Dùng hồ sơ trình duyệt riêng hoặc cookie jar riêng để phân biệt A1 và A2 | Xem kết quả theo ca | DELETE trả `{"revoked":true,"current":false}`; A2 nhận HTTP 401 | Edge |
| TC_AC_E02 | DELETE | `/api/v1/me/sessions/{session_id}` | Cùng tài khoản QA đăng nhập ở hai phiên. Dùng hồ sơ trình duyệt riêng hoặc cookie jar riêng để phân biệt A1 và A2 | Xem kết quả theo ca | DELETE trả `{"revoked":true,"current":false}`; A2 nhận HTTP 401 | Edge |
| TC_AC_E02 | GET | `/api/v1/me` | Cùng tài khoản QA đăng nhập ở hai phiên. Dùng hồ sơ trình duyệt riêng hoặc cookie jar riêng để phân biệt A1 và A2 | Xem kết quả theo ca | DELETE trả `{"revoked":true,"current":false}`; A2 nhận HTTP 401 | Edge |

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_AC_E02 | Thu hồi một phiên của chính mình | Cùng tài khoản QA đăng nhập ở hai phiên. Dùng hồ sơ trình duyệt riêng hoặc cookie jar riêng để phân biệt A1 và A2 | DELETE trả `{"revoked":true,"current":false}`; A2 nhận HTTP 401 | Cao |

---

## 6. Traceability Matrix

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Đổi mục tiêu hằng ngày thành 10 phút | [Lưu hồ sơ](../../../../src/aicefr/services/core/identity/accounts_api.py#L173) · [Đọc mục tiêu trên lộ trình](../../../../src/aicefr/services/core/learning/lessons_api.py#L388) | TC_AC_N06 | [AC-56.2](../../../srs/SRS.md#L1094) — SRS dẫn tên test |
| Từ chối mục tiêu không có trong danh sách | [Kiểm dữ liệu hồ sơ](../../../../src/aicefr/services/core/identity/accounts_api.py#L173) | TC_AC_B01 | [AC-56.1](../../../srs/SRS.md#L1093) — SRS dẫn tên test |
| Thu hồi một phiên của chính mình | [Danh sách và thu hồi phiên](../../../../src/aicefr/services/core/identity/accounts_api.py#L323) | TC_AC_E02 | [AC-57.1](../../../srs/SRS.md#L1110) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_AC_N06 | [Test hồ sơ](../../../../tests/test_profile.py#L166) · `test_the_daily_goal_sets_the_target_on_the_path_page` | Khớp |
| TC_AC_B01 | [Test hồ sơ](../../../../tests/test_profile.py#L146) · `test_a_profile_takes_only_listed_avatars_and_goals` | Khớp |
| TC_AC_E02 | [Test hồ sơ](../../../../tests/test_profile.py#L284) · `test_a_person_sees_their_sessions_and_ends_one` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

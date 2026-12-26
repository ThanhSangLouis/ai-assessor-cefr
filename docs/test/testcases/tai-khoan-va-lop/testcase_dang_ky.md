# Test Case Report — Đăng ký tài khoản

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Đăng ký tài khoản |
| Phạm vi test | `/signup` · Giao diện QA hoặc Postman theo cột Scope |
| Phạm vi ảnh hưởng (PVAH) | Đăng ký tài khoản. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Giao diện đăng ký](../../../../frontend/src/public/Signup.tsx) · [Route đăng ký](../../../../src/aicefr/services/web/pages.py#L281) |
| Tổng số test case | 10 |
| Breakdown | Normal: 3 · Abnormal: 6 · Boundary: 0 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm đăng ký, đăng nhập, xác minh email, khôi phục mật khẩu và vòng đời thành viên lớp. Quyền duyệt bài nằm ở bộ ca giảng viên. Tác vụ quản trị tài khoản hàng loạt nằm ở bộ ca quản trị.

Dùng hộp thư giả lập, tài khoản học viên A/B, giảng viên G1/G2, quản trị viên Q và lớp L1 của G1. G2 không dạy L1. Dùng email miền `example.test` chưa tồn tại cho ca đăng ký.

Đối chiếu lịch sử ở [D065](../../plans/TEST_PLAN_D065.md) và [D101](../../plans/TEST_PLAN_D101.md).

---

## 2. Test Case Matrix

### 2.1. Đăng ký tài khoản

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SIGNUP_N01 | FE | Normal | Hiện mật khẩu nhập lại một cách riêng biệt | Mở `/signup` và điền hai ô mật khẩu bằng chuỗi thử | 1. Mở màn hình tại `/signup` trên QA.<br>2. Chỉ bấm biểu tượng mắt ở ô nhập lại.<br>3. Bấm lần nữa. | Chỉ ô nhập lại hiện rồi ẩn chuỗi; ô mật khẩu chính vẫn được che | Trung bình |
| TC_SIGNUP_N02 | FE | Normal | Quay về đăng nhập khi đã có tài khoản | Mở `/signup` ở trạng thái đăng xuất | 1. Mở màn hình tại `/signup` trên QA.<br>2. Bấm liên kết **Đăng nhập** trong form. | Mở `/login` và thấy form đăng nhập | Trung bình |
| TC_AC_N01 | BE | Normal | Tự đăng ký thành học viên | Bật tự đăng ký, email `a@example.test` chưa dùng; chuẩn bị mật khẩu thử hợp lệ | 1. POST `/api/v1/auth/signup` với email, tên và mật khẩu; sau đó GET `/api/v1/me`. | Có phiên đăng nhập và vai trò học viên | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SIGNUP_A01 | FE | Abnormal | Bỏ trống email | QA bật tự đăng ký, mở `/signup` | 1. Mở màn hình tại `/signup` trên QA.<br>2. Điền họ tên và hai ô mật khẩu hợp lệ, bỏ trống **Email**.<br>3. Bấm **Tạo tài khoản**. | Hiện **Hãy nhập email.** tại ô email và form vẫn mở | Cao |
| TC_SIGNUP_A02 | FE | Abnormal | Email sai định dạng | QA bật tự đăng ký, mở `/signup` | 1. Mở màn hình tại `/signup` trên QA.<br>2. Nhập `hocvien.example.test` và dữ liệu hợp lệ vào các ô còn lại.<br>3. Bấm **Tạo tài khoản**. | Hiện **Hãy nhập một email hợp lệ.** và chưa tạo tài khoản | Cao |
| TC_SIGNUP_A03 | FE | Abnormal | Bỏ trống họ tên | QA bật tự đăng ký, mở `/signup` | 1. Mở màn hình tại `/signup` trên QA.<br>2. Điền email thử và hai ô mật khẩu hợp lệ, để trống họ tên.<br>3. Bấm **Tạo tài khoản**. | Hiện **Hãy nhập họ và tên.** | Cao |
| TC_SIGNUP_A04 | FE | Abnormal | Hai lần nhập mật khẩu không khớp | Dùng email QA chưa đăng ký | 1. Mở màn hình tại `/signup` trên QA.<br>2. Điền form.<br>3. Nhập hai mật khẩu thử khác nhau.<br>4. Bấm **Tạo tài khoản**. | Hiện **Hai lần nhập mật khẩu chưa khớp nhau.** ở ô nhập lại | Cao |
| TC_AC_A01 | BE | Abnormal | Mật khẩu ngắn không mở tài khoản | Bật tự đăng ký; email chưa tồn tại; mật khẩu `abc` | 1. Gửi form đăng ký.<br>2. Thử đăng nhập với dữ liệu đã gửi. | Đăng ký bị từ chối và thông tin vừa gửi không đăng nhập được | Cao |
| TC_AC_A02 | BE | Abnormal | Email đã dùng không tạo tài khoản thứ hai | A đã có tài khoản bằng `a@example.test` | 1. Thử tạo thêm tài khoản dùng cùng địa chỉ email. | Yêu cầu tạo trùng bị từ chối; chỉ có một tài khoản sử dụng email đó | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SIGNUP_E01 | Cross | Edge | Tài khoản đã đăng nhập mở link đăng ký | A đã đăng nhập trên QA | 1. Mở màn hình tại `/signup` trên QA.<br>2. Gõ trực tiếp `/signup` trên thanh địa chỉ. | Hệ thống chuyển A ra khỏi màn đăng ký tới trang mặc định của vai trò | Trung bình |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_AC_N01 | POST | `/api/v1/auth/signup` | Bật tự đăng ký, email `a@example.test` chưa dùng; chuẩn bị mật khẩu thử hợp lệ | Xem kết quả theo ca | Có phiên đăng nhập và vai trò học viên | Normal |
| TC_AC_N01 | GET | `/api/v1/me` | Bật tự đăng ký, email `a@example.test` chưa dùng; chuẩn bị mật khẩu thử hợp lệ | Xem kết quả theo ca | Có phiên đăng nhập và vai trò học viên | Normal |

---

## 4. UI Test Cases

### 4.1. Đăng ký tài khoản

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SIGNUP_A01 | FE | Abnormal | Bỏ trống email | 1. Mở màn hình tại `/signup` trên QA.<br>2. Điền họ tên và hai ô mật khẩu hợp lệ, bỏ trống **Email**.<br>3. Bấm **Tạo tài khoản**. | Hiện **Hãy nhập email.** tại ô email và form vẫn mở | Cao |
| TC_SIGNUP_A02 | FE | Abnormal | Email sai định dạng | 1. Mở màn hình tại `/signup` trên QA.<br>2. Nhập `hocvien.example.test` và dữ liệu hợp lệ vào các ô còn lại.<br>3. Bấm **Tạo tài khoản**. | Hiện **Hãy nhập một email hợp lệ.** và chưa tạo tài khoản | Cao |
| TC_SIGNUP_A03 | FE | Abnormal | Bỏ trống họ tên | 1. Mở màn hình tại `/signup` trên QA.<br>2. Điền email thử và hai ô mật khẩu hợp lệ, để trống họ tên.<br>3. Bấm **Tạo tài khoản**. | Hiện **Hãy nhập họ và tên.** | Cao |
| TC_SIGNUP_A04 | FE | Abnormal | Hai lần nhập mật khẩu không khớp | 1. Mở màn hình tại `/signup` trên QA.<br>2. Điền form.<br>3. Nhập hai mật khẩu thử khác nhau.<br>4. Bấm **Tạo tài khoản**. | Hiện **Hai lần nhập mật khẩu chưa khớp nhau.** ở ô nhập lại | Cao |
| TC_SIGNUP_N01 | FE | Normal | Hiện mật khẩu nhập lại một cách riêng biệt | 1. Mở màn hình tại `/signup` trên QA.<br>2. Chỉ bấm biểu tượng mắt ở ô nhập lại.<br>3. Bấm lần nữa. | Chỉ ô nhập lại hiện rồi ẩn chuỗi; ô mật khẩu chính vẫn được che | Trung bình |
| TC_SIGNUP_N02 | FE | Normal | Quay về đăng nhập khi đã có tài khoản | 1. Mở màn hình tại `/signup` trên QA.<br>2. Bấm liên kết **Đăng nhập** trong form. | Mở `/login` và thấy form đăng nhập | Trung bình |
| TC_SIGNUP_E01 | Cross | Edge | Tài khoản đã đăng nhập mở link đăng ký | 1. Mở màn hình tại `/signup` trên QA.<br>2. Gõ trực tiếp `/signup` trên thanh địa chỉ. | Hệ thống chuyển A ra khỏi màn đăng ký tới trang mặc định của vai trò | Trung bình |

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_SIGNUP_E01 | Tài khoản đã đăng nhập mở link đăng ký | A đã đăng nhập trên QA | Hệ thống chuyển A ra khỏi màn đăng ký tới trang mặc định của vai trò | Trung bình |

---

## 6. Traceability Matrix

- **Auth** [API đăng ký và đăng nhập](../../../../src/aicefr/services/core/identity/auth_api.py)
- **Account** [API tài khoản](../../../../src/aicefr/services/core/identity/accounts_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Bỏ trống email | [Giao diện đăng ký](../../../../frontend/src/public/Signup.tsx) | TC_SIGNUP_A01 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Email sai định dạng | [Giao diện đăng ký](../../../../frontend/src/public/Signup.tsx) | TC_SIGNUP_A02 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Bỏ trống họ tên | [Giao diện đăng ký](../../../../frontend/src/public/Signup.tsx) | TC_SIGNUP_A03 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Hai lần nhập mật khẩu không khớp | [Giao diện đăng ký](../../../../frontend/src/public/Signup.tsx) | TC_SIGNUP_A04 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Hiện mật khẩu nhập lại một cách riêng biệt | [Giao diện đăng ký](../../../../frontend/src/public/Signup.tsx) | TC_SIGNUP_N01 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Quay về đăng nhập khi đã có tài khoản | [Giao diện đăng ký](../../../../frontend/src/public/Signup.tsx) | TC_SIGNUP_N02 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tài khoản đã đăng nhập mở link đăng ký | [Route đăng ký](../../../../src/aicefr/services/web/pages.py#L281) | TC_SIGNUP_E01 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tự đăng ký thành học viên | Auth | TC_AC_N01 | [UC-37](../../../srs/SRS.md#L2696) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mật khẩu ngắn không mở tài khoản | Auth | TC_AC_A01 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Email đã dùng không tạo tài khoản thứ hai | Auth, Account | TC_AC_A02 | [UC-37](../../../srs/SRS.md#L2696), [FR-32](../../../srs/SRS.md#L788) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_SIGNUP_A01 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L106) · `test_signup_form_explains_invalid_input` | Khớp |
| TC_SIGNUP_A02 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L106) · `test_signup_form_explains_invalid_input` | Khớp |
| TC_SIGNUP_A03 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L106) · `test_signup_form_explains_invalid_input` | Khớp |
| TC_SIGNUP_A04 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L106) · `test_signup_form_explains_invalid_input` | Khớp |
| TC_SIGNUP_N01 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L123) · `test_tc_signup_n01_password_confirmation_has_its_own_visibility` | Khớp |
| TC_SIGNUP_N02 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L138) · `test_tc_signup_n02_sign_in_link_opens_the_login_page` | Khớp |
| TC_SIGNUP_E01 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L146) · `test_tc_signup_e01_signed_in_learner_returns_to_their_home` | Khớp |
| TC_AC_N01 | [Đăng ký](../../../../tests/test_signup.py#L84) `test_a_student_signs_up_with_a_password_and_is_signed_in` | Khớp |
| TC_AC_A01 | [Đăng ký](../../../../tests/test_signup.py#L102) `test_a_short_password_opens_no_account` | Khớp |
| TC_AC_A02 | [Tài khoản và lớp](../../../../tests/test_d071_accounts_and_classes.py#L54) `test_the_email_is_the_way_in_and_one_account_per_email` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

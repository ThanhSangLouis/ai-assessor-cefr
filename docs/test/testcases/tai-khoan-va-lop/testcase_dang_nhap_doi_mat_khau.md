# Test Case Report — Đăng nhập và đổi mật khẩu lần đầu

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Đăng nhập và đổi mật khẩu lần đầu |
| Phạm vi test | `/login` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Đăng nhập và đổi mật khẩu lần đầu. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Đăng nhập React](../../../../frontend/src/public/Login.tsx) · [Nút hiện mật khẩu](../../../../frontend/src/public/signin.tsx#L98) |
| Tổng số test case | 10 |
| Breakdown | Normal: 4 · Abnormal: 5 · Boundary: 0 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm đăng ký, đăng nhập, xác minh email, khôi phục mật khẩu và vòng đời thành viên lớp. Quyền duyệt bài nằm ở bộ ca giảng viên. Tác vụ quản trị tài khoản hàng loạt nằm ở bộ ca quản trị.

Dùng hộp thư giả lập, tài khoản học viên A/B, giảng viên G1/G2, quản trị viên Q và lớp L1 của G1. G2 không dạy L1. Dùng email miền `example.test` chưa tồn tại cho ca đăng ký.

Đối chiếu lịch sử ở [D065](../../plans/TEST_PLAN_D065.md) và [D101](../../plans/TEST_PLAN_D101.md).

---

## 2. Test Case Matrix

### 2.1. Đăng nhập và đổi mật khẩu lần đầu

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LOGIN_N01 | Cross | Normal | Học viên đăng nhập thành công | Tài khoản học viên QA đang hoạt động | 1. Mở `/login`.<br>2. Nhập đúng email và mật khẩu.<br>3. Bấm **Đăng nhập**. | Trang **Lộ trình học** mở, thanh điều hướng hiện mục học viên | Cao |
| TC_LOGIN_N02 | Cross | Normal | Giảng viên vào đúng hàng đợi | Tài khoản giảng viên QA đang hoạt động | 1. Mở `/login`, đăng nhập bằng tài khoản giảng viên. | Mở **Hàng đợi duyệt** của giảng viên | Cao |
| TC_LOGIN_N03 | FE | Normal | Hiện rồi ẩn mật khẩu | Bạn đang ở `/login` | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập một chuỗi thử.<br>3. Bấm biểu tượng mắt hai lần. | Lần đầu thấy chuỗi, lần sau chuỗi được che; nội dung ô không đổi | Trung bình |
| TC_LOGIN_N04 | FE | Normal | Mở màn Quên mật khẩu từ form | QA bật tự đăng ký | 1. Tại `/login`.<br>2. Bấm **Quên mật khẩu?**. | Mở trang `/forgot-password`, thấy màn khôi phục | Trung bình |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LOGIN_A01 | FE | Abnormal | Bỏ trống email | Bạn đang ở `/login` | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập mật khẩu thử, để trống **Email**.<br>3. Bấm **Đăng nhập**. | Ô email hiện **Hãy nhập email.** và vẫn ở màn đăng nhập | Cao |
| TC_LOGIN_A02 | FE | Abnormal | Email sai định dạng | Bạn đang ở `/login` | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập `hocvien.example.test` và mật khẩu thử.<br>3. Bấm **Đăng nhập**. | Hiện **Hãy nhập một email hợp lệ.** ở ô email | Trung bình |
| TC_LOGIN_A03 | FE | Abnormal | Bỏ trống mật khẩu | Bạn đang ở `/login` | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập email QA hợp lệ, bỏ trống **Mật khẩu**.<br>3. Bấm **Đăng nhập**. | Hiện lỗi yêu cầu nhập mật khẩu và không chuyển trang | Cao |
| TC_LOGIN_A04 | Cross | Abnormal | Mật khẩu sai một lần | Tài khoản QA đang hoạt động, chưa bị khóa | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập email đúng và một mật khẩu sai.<br>3. Bấm **Đăng nhập**. | Hiện thông báo email hoặc mật khẩu không đúng và vẫn ở `/login` | Cao |
| TC_AC_A04 | BE | Abnormal | Mật khẩu tạm giới hạn quyền truy cập | A được cấp mật khẩu tạm và đã đăng nhập | 1. Gọi API bài nộp.<br>2. Mở quy trình đổi mật khẩu lần đầu. | Phiên tạm yêu cầu đổi mật khẩu trước khi truy cập chức năng bảo vệ; vẫn có lối vào trang đổi mật khẩu | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LOGIN_E01 | FE | Edge | Thông báo phiên hết hạn | Bạn đang đăng xuất khỏi QA | 1. Mở `/login?expired=1`. | Hiện thông báo phiên đã hết hạn và có thể nhập thông tin để đăng nhập lại | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Đăng nhập và đổi mật khẩu lần đầu

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LOGIN_N01 | Cross | Normal | Học viên đăng nhập thành công | 1. Mở `/login`.<br>2. Nhập đúng email và mật khẩu.<br>3. Bấm **Đăng nhập**. | Trang **Lộ trình học** mở, thanh điều hướng hiện mục học viên | Cao |
| TC_LOGIN_N02 | Cross | Normal | Giảng viên vào đúng hàng đợi | 1. Mở `/login`, đăng nhập bằng tài khoản giảng viên. | Mở **Hàng đợi duyệt** của giảng viên | Cao |
| TC_LOGIN_A01 | FE | Abnormal | Bỏ trống email | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập mật khẩu thử, để trống **Email**.<br>3. Bấm **Đăng nhập**. | Ô email hiện **Hãy nhập email.** và vẫn ở màn đăng nhập | Cao |
| TC_LOGIN_A02 | FE | Abnormal | Email sai định dạng | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập `hocvien.example.test` và mật khẩu thử.<br>3. Bấm **Đăng nhập**. | Hiện **Hãy nhập một email hợp lệ.** ở ô email | Trung bình |
| TC_LOGIN_A03 | FE | Abnormal | Bỏ trống mật khẩu | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập email QA hợp lệ, bỏ trống **Mật khẩu**.<br>3. Bấm **Đăng nhập**. | Hiện lỗi yêu cầu nhập mật khẩu và không chuyển trang | Cao |
| TC_LOGIN_A04 | Cross | Abnormal | Mật khẩu sai một lần | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập email đúng và một mật khẩu sai.<br>3. Bấm **Đăng nhập**. | Hiện thông báo email hoặc mật khẩu không đúng và vẫn ở `/login` | Cao |
| TC_LOGIN_N03 | FE | Normal | Hiện rồi ẩn mật khẩu | 1. Mở màn hình tại `/login` trên QA.<br>2. Nhập một chuỗi thử.<br>3. Bấm biểu tượng mắt hai lần. | Lần đầu thấy chuỗi, lần sau chuỗi được che; nội dung ô không đổi | Trung bình |
| TC_LOGIN_N04 | FE | Normal | Mở màn Quên mật khẩu từ form | 1. Tại `/login`.<br>2. Bấm **Quên mật khẩu?**. | Mở trang `/forgot-password`, thấy màn khôi phục | Trung bình |
| TC_LOGIN_E01 | FE | Edge | Thông báo phiên hết hạn | 1. Mở `/login?expired=1`. | Hiện thông báo phiên đã hết hạn và có thể nhập thông tin để đăng nhập lại | Cao |

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_LOGIN_E01 | Thông báo phiên hết hạn | Bạn đang đăng xuất khỏi QA | Hiện thông báo phiên đã hết hạn và có thể nhập thông tin để đăng nhập lại | Cao |

---

## 6. Traceability Matrix

- **Auth** [API đăng ký và đăng nhập](../../../../src/aicefr/services/core/identity/auth_api.py)
- **Account** [API tài khoản](../../../../src/aicefr/services/core/identity/accounts_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Học viên đăng nhập thành công | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_N01 | [UC-17](../../../srs/SRS.md#L2208), [FR-32](../../../srs/SRS.md#L786) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Giảng viên vào đúng hàng đợi | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_N02 | [UC-17](../../../srs/SRS.md#L2208), [FR-32](../../../srs/SRS.md#L786) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Bỏ trống email | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_A01 | [UC-17](../../../srs/SRS.md#L2208), [FR-32](../../../srs/SRS.md#L786) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Email sai định dạng | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_A02 | [UC-17](../../../srs/SRS.md#L2208), [FR-32](../../../srs/SRS.md#L786) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Bỏ trống mật khẩu | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_A03 | [UC-17](../../../srs/SRS.md#L2208), [FR-32](../../../srs/SRS.md#L786) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mật khẩu sai một lần | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_A04 | [NFR-07](../../../srs/SRS.md#L2873), [UC-17](../../../srs/SRS.md#L2208) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Hiện rồi ẩn mật khẩu | [Nút hiện mật khẩu](../../../../frontend/src/public/signin.tsx#L98) | TC_LOGIN_N03 | [UC-17](../../../srs/SRS.md#L2208), [FR-32](../../../srs/SRS.md#L786) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mở màn Quên mật khẩu từ form | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_N04 | [AC-92.3](../../../srs/SRS.md#L1648), [UC-35](../../../srs/SRS.md#L2628) — AC liên quan |
| Thông báo phiên hết hạn | [Đăng nhập React](../../../../frontend/src/public/Login.tsx) | TC_LOGIN_E01 | [AC-32.3](../../../srs/SRS.md#L795) — AC liên quan |
| Mật khẩu tạm giới hạn quyền truy cập | Auth, Account | TC_AC_A04 | [AC-52.2](../../../srs/SRS.md#L1044) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_LOGIN_N01 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L88) · `test_each_role_sees_only_its_own_navigation_and_lands_on_its_home` | Khớp |
| TC_LOGIN_N02 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L88) · `test_each_role_sees_only_its_own_navigation_and_lands_on_its_home` | Khớp |
| TC_LOGIN_A01 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L49) · `test_login_form_explains_invalid_input` | Khớp |
| TC_LOGIN_A02 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L49) · `test_login_form_explains_invalid_input` | Khớp |
| TC_LOGIN_A03 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L49) · `test_login_form_explains_invalid_input` | Khớp |
| TC_LOGIN_A04 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L61) · `test_tc_login_a04_wrong_password_keeps_the_learner_on_login` | Khớp |
| TC_LOGIN_N03 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L71) · `test_tc_login_n03_password_visibility_preserves_the_input` | Khớp |
| TC_LOGIN_N04 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L153) · `test_a_visitor_signs_up_and_a_forgotten_password_names_whom_to_ask` | Khớp |
| TC_LOGIN_E01 | [Playwright](../../../../tests/e2e/test_signup_e2e.py#L83) · `test_tc_login_e01_expired_session_explains_why_login_is_needed` | Khớp |
| TC_AC_A04 | [Tài khoản](../../../../tests/test_accounts.py#L193) `test_a_temporary_password_opens_nothing_but_the_password_change` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

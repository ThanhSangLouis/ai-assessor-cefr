# Test Case Report — Nói lại bài nói

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Nói lại bài nói |
| Phạm vi test | `/responses/{response_id}/retell` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Nói lại bài nói. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/student/practice/Retell.tsx) |
| Tổng số test case | 3 |
| Breakdown | Normal: 2 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng bài QA có sẵn tài nguyên nói lại. Để kiểm ghi âm cần micro hoặc tệp thử. Dùng chính tài khoản sở hữu bài.

---

## 2. Test Case Matrix

### 2.1. Nói lại bài nói

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RETELL_N01 | FE | Normal | Mở màn nói lại của đúng bài | Bài có tài nguyên nói lại | 1. Mở Nói lại từ bài đó. | Thấy đề và ba lượt luyện; có phần nghe mẫu khi bài có giọng mẫu | Cao |
| TC_RETELL_N02 | FE | Normal | Gửi lượt nói đầu tiên | Đang ở lượt đầu, có bản ghi thử hợp lệ | 1. Mở màn hình tại `/responses/{response_id}/retell` trên QA.<br>2. Ghi hoặc tải lại câu trả lời cho lượt đầu và gửi. | Kết quả của lượt đầu hiện phía dưới; màn chuyển tới lượt kế tiếp | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RETELL_A01 | FE | Abnormal | Mở mã bài không tồn tại | A đã đăng nhập | 1. Mở đường dẫn nói lại với mã bài QA không tồn tại. | Hiện **Không mở được đề này** | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Nói lại bài nói

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RETELL_N01 | FE | Normal | Mở màn nói lại của đúng bài | 1. Mở Nói lại từ bài đó. | Thấy đề và ba lượt luyện; có phần nghe mẫu khi bài có giọng mẫu | Cao |
| TC_RETELL_N02 | FE | Normal | Gửi lượt nói đầu tiên | 1. Mở màn hình tại `/responses/{response_id}/retell` trên QA.<br>2. Ghi hoặc tải lại câu trả lời cho lượt đầu và gửi. | Kết quả của lượt đầu hiện phía dưới; màn chuyển tới lượt kế tiếp | Cao |
| TC_RETELL_A01 | FE | Abnormal | Mở mã bài không tồn tại | 1. Mở đường dẫn nói lại với mã bài QA không tồn tại. | Hiện **Không mở được đề này** | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/student/practice/Retell.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Mở màn nói lại của đúng bài | Mở màn nói lại của đúng bài | TC_RETELL_N01 | [AC-27.5](../../../srs/SRS.md#L704), [UC-25](../../../srs/SRS.md#L2377) — AC liên quan |
| Gửi lượt nói đầu tiên | Gửi lượt nói đầu tiên | TC_RETELL_N02 | [AC-27.5](../../../srs/SRS.md#L704), [UC-25](../../../srs/SRS.md#L2377) — AC liên quan |
| Mở mã bài không tồn tại | Mở mã bài không tồn tại | TC_RETELL_A01 | [AC-27.5](../../../srs/SRS.md#L704), [UC-25](../../../srs/SRS.md#L2377) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_RETELL_N01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L100) · `test_retell_shows_the_original_prompt_and_advances_after_the_first_recording` | Khớp |
| TC_RETELL_N02 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L100) · `test_retell_shows_the_original_prompt_and_advances_after_the_first_recording` | Khớp |
| TC_RETELL_A01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L94) · `test_missing_response_is_explained_on_practice_screens` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

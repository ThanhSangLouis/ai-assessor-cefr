# Test Case Report — Sổ cụm từ

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Sổ cụm từ |
| Phạm vi test | `/practice/phrases` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Sổ cụm từ. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/student/phrases/Phrases.tsx) |
| Tổng số test case | 5 |
| Breakdown | Normal: 3 · Abnormal: 0 · Boundary: 2 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Chuẩn bị một tài khoản chưa có thẻ và một tài khoản QA đã có hai cụm đến hạn. Dùng dữ liệu mẫu thay vì phát sinh yêu cầu AI mới.

---

## 2. Test Case Matrix

### 2.1. Sổ cụm từ

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PHRASE_N01 | FE | Normal | Đọc cụm và nghĩa | A có thẻ đến hạn | 1. Mở mục **Hôm nay**. | Thấy cụm tiếng Anh, nghĩa tiếng Việt và số cụm đến hạn | Cao |
| TC_PHRASE_N02 | FE | Normal | Mở câu mẫu | Thẻ đến hạn có câu mẫu | 1. Mở màn hình tại `/practice/phrases` trên QA.<br>2. Bấm **Câu mẫu trong bài của bạn**. | Hiện câu mẫu của đúng cụm đang ôn | Cao |
| TC_PHRASE_N03 | FE | Normal | Tự đánh giá một cụm | A có hai thẻ đến hạn | 1. Mở màn hình tại `/practice/phrases` trên QA.<br>2. Nói một câu với thẻ đầu.<br>3. Chọn kết quả tự đánh giá. | Thẻ đầu chuyển khỏi hàng chờ hôm nay; thẻ tiếp theo xuất hiện | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PHRASE_B01 | FE | Boundary | Sổ trống | A chưa có cụm từ | 1. Mở Sổ cụm từ. | Hiện **Sổ còn trống** và liên kết **Bài đã nộp** | Trung bình |
| TC_PHRASE_B02 | FE | Boundary | Ôn hết mục hôm nay | A còn đúng một thẻ đến hạn | 1. Mở màn hình tại `/practice/phrases` trên QA.<br>2. Hoàn tất tự đánh giá thẻ cuối. | Hiện **Xong phần hôm nay** | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Sổ cụm từ

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PHRASE_B01 | FE | Boundary | Sổ trống | 1. Mở Sổ cụm từ. | Hiện **Sổ còn trống** và liên kết **Bài đã nộp** | Trung bình |
| TC_PHRASE_N01 | FE | Normal | Đọc cụm và nghĩa | 1. Mở mục **Hôm nay**. | Thấy cụm tiếng Anh, nghĩa tiếng Việt và số cụm đến hạn | Cao |
| TC_PHRASE_N02 | FE | Normal | Mở câu mẫu | 1. Mở màn hình tại `/practice/phrases` trên QA.<br>2. Bấm **Câu mẫu trong bài của bạn**. | Hiện câu mẫu của đúng cụm đang ôn | Cao |
| TC_PHRASE_N03 | FE | Normal | Tự đánh giá một cụm | 1. Mở màn hình tại `/practice/phrases` trên QA.<br>2. Nói một câu với thẻ đầu.<br>3. Chọn kết quả tự đánh giá. | Thẻ đầu chuyển khỏi hàng chờ hôm nay; thẻ tiếp theo xuất hiện | Cao |
| TC_PHRASE_B02 | FE | Boundary | Ôn hết mục hôm nay | 1. Mở màn hình tại `/practice/phrases` trên QA.<br>2. Hoàn tất tự đánh giá thẻ cuối. | Hiện **Xong phần hôm nay** | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/student/phrases/Phrases.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Sổ trống | Sổ trống | TC_PHRASE_B01 | [UC-26](../../../srs/SRS.md#L2402) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đọc cụm và nghĩa | Đọc cụm và nghĩa | TC_PHRASE_N01 | [UC-26](../../../srs/SRS.md#L2402) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mở câu mẫu | Mở câu mẫu | TC_PHRASE_N02 | [UC-26](../../../srs/SRS.md#L2402) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tự đánh giá một cụm | Tự đánh giá một cụm | TC_PHRASE_N03 | [UC-26](../../../srs/SRS.md#L2402) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Ôn hết mục hôm nay | Ôn hết mục hôm nay | TC_PHRASE_B02 | [UC-26](../../../srs/SRS.md#L2402) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_PHRASE_B01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L41) · `test_the_phrase_book_draws_its_screen_without_script_errors` | Khớp |
| TC_PHRASE_N01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L51) · `test_due_phrases_show_examples_and_advance_after_self_review` | Khớp |
| TC_PHRASE_N02 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L51) · `test_due_phrases_show_examples_and_advance_after_self_review` | Khớp |
| TC_PHRASE_N03 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L51) · `test_due_phrases_show_examples_and_advance_after_self_review` | Khớp |
| TC_PHRASE_B02 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L51) · `test_due_phrases_show_examples_and_advance_after_self_review` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

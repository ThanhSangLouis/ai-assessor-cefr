# Test Case Report — Đọc đoạn luyện từ

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Đọc đoạn luyện từ |
| Phạm vi test | `/practice/passage` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Đọc đoạn luyện từ. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/student/practice/Passage.tsx) |
| Tổng số test case | 3 |
| Breakdown | Normal: 3 · Abnormal: 0 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Chuẩn bị học viên QA có ít nhất ba từ đang cần luyện và cụm từ mẫu. Dùng chế độ từ cụm của mình khi không bật tạo đoạn bằng AI.

---

## 2. Test Case Matrix

### 2.1. Đọc đoạn luyện từ

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PASSAGE_N01 | FE | Normal | Xem từ dùng trong đoạn | A có các từ luyện phù hợp | 1. Mở màn Đọc đoạn luyện từ. | Hiện danh sách từ được chọn ở mục từ trong đoạn | Cao |
| TC_PASSAGE_N02 | FE | Normal | Tạo đoạn từ cụm đã có | A có từ và cụm mẫu, màn cho phép tạo từ cụm | 1. Mở màn hình tại `/practice/passage` trên QA.<br>2. Bấm nút tạo đoạn từ cụm.<br>3. Đợi tải xong. | Hiện đoạn có thể đọc luyện và vùng nghe mẫu nếu trình duyệt hỗ trợ | Cao |
| TC_PASSAGE_N03 | FE | Normal | Nộp bản đọc để xem kết quả từng từ | Đoạn đã tạo và có bản ghi thử | 1. Mở màn hình tại `/practice/passage` trên QA.<br>2. Đọc đoạn, dừng ghi hoặc chọn tệp.<br>3. Gửi. | Hiện phản hồi đo trên đoạn vừa đọc | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Đọc đoạn luyện từ

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_PASSAGE_N01 | FE | Normal | Xem từ dùng trong đoạn | 1. Mở màn Đọc đoạn luyện từ. | Hiện danh sách từ được chọn ở mục từ trong đoạn | Cao |
| TC_PASSAGE_N02 | FE | Normal | Tạo đoạn từ cụm đã có | 1. Mở màn hình tại `/practice/passage` trên QA.<br>2. Bấm nút tạo đoạn từ cụm.<br>3. Đợi tải xong. | Hiện đoạn có thể đọc luyện và vùng nghe mẫu nếu trình duyệt hỗ trợ | Cao |
| TC_PASSAGE_N03 | FE | Normal | Nộp bản đọc để xem kết quả từng từ | 1. Mở màn hình tại `/practice/passage` trên QA.<br>2. Đọc đoạn, dừng ghi hoặc chọn tệp.<br>3. Gửi. | Hiện phản hồi đo trên đoạn vừa đọc | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/student/practice/Passage.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Xem từ dùng trong đoạn | Xem từ dùng trong đoạn | TC_PASSAGE_N01 | [AC-98.2](../../../srs/SRS.md#L1727), [UC-39](../../../srs/SRS.md#L2748) — AC liên quan |
| Tạo đoạn từ cụm đã có | Tạo đoạn từ cụm đã có | TC_PASSAGE_N02 | [AC-98.5](../../../srs/SRS.md#L1730) — AC liên quan |
| Nộp bản đọc để xem kết quả từng từ | Nộp bản đọc để xem kết quả từng từ | TC_PASSAGE_N03 | [AC-98.4](../../../srs/SRS.md#L1729) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_PASSAGE_N01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L127) · `test_passage_lists_open_words_builds_a_reading_and_displays_word_verdicts` | Khớp |
| TC_PASSAGE_N02 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L127) · `test_passage_lists_open_words_builds_a_reading_and_displays_word_verdicts` | Khớp |
| TC_PASSAGE_N03 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L127) · `test_passage_lists_open_words_builds_a_reading_and_displays_word_verdicts` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

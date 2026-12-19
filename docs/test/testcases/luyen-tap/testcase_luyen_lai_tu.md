# Test Case Report — Luyện lại từ

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Luyện lại từ |
| Phạm vi test | `/responses/{response_id}/drill` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Luyện lại từ. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/student/practice/Drill.tsx) |
| Tổng số test case | 4 |
| Breakdown | Normal: 3 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng bài QA của chính học viên có từ chưa rõ và bản ghi nghe được. Để kiểm ghi âm, cấp quyền micro trong QA.

---

## 2. Test Case Matrix

### 2.1. Luyện lại từ

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_DRILL_N01 | FE | Normal | Mở danh sách từ cần luyện | Báo cáo có luồng luyện từ chưa rõ | 1. Mở Luyện lại từ từ bài đã chấm. | Hiện danh sách từ cần luyện của bài đó | Cao |
| TC_DRILL_N02 | FE | Normal | Nghe lại đoạn gốc của từ | Bài có bản ghi và mốc của từ hiện tại | 1. Mở màn hình tại `/responses/{response_id}/drill` trên QA.<br>2. Bấm nút nghe lại trong mục **Nghe lại bạn nói**. | Phát đoạn liên quan đến từ đang chọn | Cao |
| TC_DRILL_N03 | FE | Normal | Nghe giọng mẫu chậm | Trình duyệt QA hỗ trợ giọng đọc | 1. Mở màn hình tại `/responses/{response_id}/drill` trên QA.<br>2. Bấm **Nghe từ, chậm** và **Nghe cả cụm, chậm** lần lượt. | Phát từ và cụm theo lựa chọn | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_DRILL_A01 | FE | Abnormal | Mã bài không hợp lệ | A đăng nhập và có mã QA chưa tồn tại | 1. Mở đường dẫn luyện lại từ với mã thử không tồn tại. | Hiện **Không mở được bài này** | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Luyện lại từ

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_DRILL_N01 | FE | Normal | Mở danh sách từ cần luyện | 1. Mở Luyện lại từ từ bài đã chấm. | Hiện danh sách từ cần luyện của bài đó | Cao |
| TC_DRILL_N02 | FE | Normal | Nghe lại đoạn gốc của từ | 1. Mở màn hình tại `/responses/{response_id}/drill` trên QA.<br>2. Bấm nút nghe lại trong mục **Nghe lại bạn nói**. | Phát đoạn liên quan đến từ đang chọn | Cao |
| TC_DRILL_N03 | FE | Normal | Nghe giọng mẫu chậm | 1. Mở màn hình tại `/responses/{response_id}/drill` trên QA.<br>2. Bấm **Nghe từ, chậm** và **Nghe cả cụm, chậm** lần lượt. | Phát từ và cụm theo lựa chọn | Cao |
| TC_DRILL_A01 | FE | Abnormal | Mã bài không hợp lệ | 1. Mở đường dẫn luyện lại từ với mã thử không tồn tại. | Hiện **Không mở được bài này** | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/student/practice/Drill.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Mở danh sách từ cần luyện | Mở danh sách từ cần luyện | TC_DRILL_N01 | [AC-97.2](../../../srs/SRS.md#L1704), [UC-38](../../../srs/SRS.md#L2711) — AC liên quan |
| Nghe lại đoạn gốc của từ | Nghe lại đoạn gốc của từ | TC_DRILL_N02 | [AC-97.2](../../../srs/SRS.md#L1704), [UC-38](../../../srs/SRS.md#L2711) — AC liên quan |
| Nghe giọng mẫu chậm | Nghe giọng mẫu chậm | TC_DRILL_N03 | [AC-97.2](../../../srs/SRS.md#L1704), [UC-38](../../../srs/SRS.md#L2711) — AC liên quan |
| Mã bài không hợp lệ | Mã bài không hợp lệ | TC_DRILL_A01 | [AC-97.1](../../../srs/SRS.md#L1703) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_DRILL_N01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L156) · `test_drill_lists_unclear_words_and_plays_the_recording_and_both_slow_models` | Khớp |
| TC_DRILL_N02 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L156) · `test_drill_lists_unclear_words_and_plays_the_recording_and_both_slow_models` | Khớp |
| TC_DRILL_N03 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L156) · `test_drill_lists_unclear_words_and_plays_the_recording_and_both_slow_models` | Khớp |
| TC_DRILL_A01 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L94) · `test_missing_response_is_explained_on_practice_screens` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

# Test Case Report — Làm bài luyện

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Làm bài luyện |
| Phạm vi test | `/practice/lessons/{lesson_id}` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Làm bài luyện. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 5 |
| Breakdown | Normal: 2 · Abnormal: 2 · Boundary: 1 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm lộ trình theo trình độ, bài nháp và bản công bố, nộp bước luyện, từ cần ôn và bảo toàn tiến độ. Các ca không có band của bài luyện được đối chiếu ở nơi đọc kết quả luyện và hàng đợi đánh giá.

Dùng tài khoản học viên A, B, giảng viên G và lộ trình thử có 2 bài cùng chặng. Thêm lộ trình nháp riêng có một bài. Khi kiểm lịch ôn, cố định đồng hồ tại ngày D trong fixture. Bản ghi đều là âm thanh thử.

Hồ sơ trước đây nằm ở [D023](../../plans/TEST_PLAN_D023.md), [D025](../../plans/TEST_PLAN_D025.md), [D113](../../plans/TEST_PLAN_D113.md) và [D045/D047](../../plans/TEST_PLAN_D045_D047.md).

---

## 2. Test Case Matrix

### 2.1. Làm bài luyện

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_N03 | BE | Normal | Lưu đúng phiên bản bài và luật của lần luyện | Bài X và bước S đã công bố; A có dữ liệu hợp lệ của fixture | 1. Nộp một lần cho S.<br>2. Đọc lần vừa lưu. | Lần luyện ghi đúng mã bước và phiên bản bài, phiên bản quy tắc áp dụng | Cao |
| TC_LN_N04 | BE | Normal | Người học điền chỗ trống mà không thấy đáp án trước | Bài công bố có bước điền 1 chỗ trống với đáp án thử | 1. A đọc GET `/api/v1/learn/lessons/{lesson_id}`, rồi nộp đáp án đúng. | Payload đọc bài không lộ đáp án; yêu cầu nộp vẫn được chấm theo đáp án | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_A01 | BE | Abnormal | Bài nháp không thể làm từ phiên học viên | G có lộ trình nháp; A biết mã bài và mã bước thử | 1. Gửi POST `/api/v1/learn/lessons/{lesson_id}/steps/{step_id}/attempts` cho bước trong lộ trình nháp. | HTTP 404 và không có lần luyện mới của A | Cao |
| TC_LN_A03 | BE | Abnormal | Lượt luyện không đi vào hàng đợi đánh giá | A có một lượt luyện đã lưu; G dạy A | 1. Đọc hàng đợi duyệt và thống kê lớp của G. | Lượt luyện không xuất hiện trong hàng đợi và không được tính là bài đánh giá trong thống kê lớp | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_B02 | BE | Boundary | Không đủ dữ liệu thì mục tiêu chưa đo được | Dùng bản chép lời thử không có đoạn nói hoặc mốc từ | 1. Đo mục tiêu thời gian nói. | Trạng thái chưa đo được, không tự gán thời lượng bằng 0 để kết luận trượt | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_A01 | POST | `/api/v1/learn/lessons/{lesson_id}/steps/{step_id}/attempts` | G có lộ trình nháp; A biết mã bài và mã bước thử | 404 | HTTP 404 và không có lần luyện mới của A | Abnormal |
| TC_LN_N04 | GET | `/api/v1/learn/lessons/{lesson_id}` | Bài công bố có bước điền 1 chỗ trống với đáp án thử | Xem kết quả theo ca | Payload đọc bài không lộ đáp án; yêu cầu nộp vẫn được chấm theo đáp án | Normal |

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Learn** [API lộ trình, bài học, bước luyện và lịch ôn](../../../../src/aicefr/services/core/learning/lessons_api.py)
- **Mission** [Quy tắc đo mục tiêu luyện](../../../../src/aicefr/practice/missions.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Bài nháp không thể làm từ phiên học viên | Learn | TC_LN_A01 | [AC-45.1](../../../srs/SRS.md#L945) — AC liên quan |
| Lưu đúng phiên bản bài và luật của lần luyện | Learn | TC_LN_N03 | [AC-45.2](../../../srs/SRS.md#L946) — SRS dẫn tên test |
| Người học điền chỗ trống mà không thấy đáp án trước | Learn | TC_LN_N04 | [AC-46.3](../../../srs/SRS.md#L959) — AC liên quan |
| Lượt luyện không đi vào hàng đợi đánh giá | Learn | TC_LN_A03 | [AC-49.2](../../../srs/SRS.md#L1007) — SRS dẫn tên test |
| Không đủ dữ liệu thì mục tiêu chưa đo được | Mission | TC_LN_B02 | [FR-46](../../../srs/SRS.md#L950) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_LN_A01 | [API](../../../../tests/test_lessons_integration.py#L330) · `test_attempts_on_a_lesson_of_a_draft_path_are_refused` | Khớp |
| TC_LN_N03 | [Bài học](../../../../tests/test_lessons_integration.py#L282) `test_attempt_records_lesson_version_and_rules_version` | Khớp |
| TC_LN_N04 | [Bài học](../../../../tests/test_lessons_integration.py#L462) `test_learner_lesson_view_never_carries_gap_answers_but_attempts_use_them` | Khớp |
| TC_LN_A03 | [Bài học](../../../../tests/test_lessons_integration.py#L934) `test_lesson_attempts_stay_out_of_queue_and_class_statistics` | Khớp |
| TC_LN_B02 | [Mục tiêu luyện](../../../../tests/test_practice_unit.py#L175) `test_speaking_time_is_unmeasured_without_segments_or_words` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

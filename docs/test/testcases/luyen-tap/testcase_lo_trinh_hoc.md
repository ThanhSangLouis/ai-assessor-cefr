# Test Case Report — Lộ trình học và mở khóa

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Lộ trình học và mở khóa |
| Phạm vi test | `/practice` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Lộ trình học và mở khóa. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 2 |
| Breakdown | Normal: 1 · Abnormal: 0 · Boundary: 1 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm lộ trình theo trình độ, bài nháp và bản công bố, nộp bước luyện, từ cần ôn và bảo toàn tiến độ. Các ca không có band của bài luyện được đối chiếu ở nơi đọc kết quả luyện và hàng đợi đánh giá.

Dùng tài khoản học viên A, B, giảng viên G và lộ trình thử có 2 bài cùng chặng. Thêm lộ trình nháp riêng có một bài. Khi kiểm lịch ôn, cố định đồng hồ tại ngày D trong fixture. Bản ghi đều là âm thanh thử.

Hồ sơ trước đây nằm ở [D023](../../plans/TEST_PLAN_D023.md), [D025](../../plans/TEST_PLAN_D025.md), [D113](../../plans/TEST_PLAN_D113.md) và [D045/D047](../../plans/TEST_PLAN_D045_D047.md).

---

## 2. Test Case Matrix

### 2.1. Lộ trình học và mở khóa

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_N01 | BE | Normal | Tạo lộ trình từ các bài đã công bố | A có dữ liệu đánh giá và kho bài có bài đã công bố | 1. Yêu cầu tạo lộ trình bằng fixture trong `tests/test_learning_plans.py`.<br>2. Đọc danh sách bài được gợi ý. | Mỗi bài được chọn từ kho bài công bố và có lý do gợi ý | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_B01 | BE | Boundary | Bài đầu mở, bài sau cần điều kiện | A đang ở đầu một chặng với hai bài đã công bố | 1. Đọc bài 1 và bài 2; hoàn thành bài 1.<br>2. Thử lại bài 2. | Bài 1 mở ngay. Bài 2 bị chặn khi bài 1 chưa hoàn thành, sau đó mở được | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Learn** [API lộ trình, bài học, bước luyện và lịch ôn](../../../../src/aicefr/services/core/learning/lessons_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Tạo lộ trình từ các bài đã công bố | Learn | TC_LN_N01 | [AC-81.4](../../../srs/SRS.md#L1493), [AC-45.3](../../../srs/SRS.md#L947) — SRS dẫn tên test |
| Bài đầu mở, bài sau cần điều kiện | Learn | TC_LN_B01 | [FR-45](../../../srs/SRS.md#L938), [FR-50](../../../srs/SRS.md#L1009) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_LN_N01 | [Lộ trình](../../../../tests/test_learning_plans.py#L32) `test_a_learner_gets_a_path_of_published_lessons_with_reasons` | Khớp |
| TC_LN_B01 | [Bài học](../../../../tests/test_lessons_integration.py#L1205) `test_band_entry_open_but_later_lessons_require_completion` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

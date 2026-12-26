# Test Case Report — Nhận dạng lời nói

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Nhận dạng lời nói |
| Phạm vi test | `Pipeline · nhận dạng` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Nhận dạng lời nói. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Xử lý ngoại lệ khi chạy pipeline](../../../../src/aicefr/pipeline.py#L268) · [Ngưỡng theo ngôn ngữ](../../../../src/aicefr/contracts.py#L257) |
| Tổng số test case | 2 |
| Breakdown | Normal: 0 · Abnormal: 1 · Boundary: 1 · Edge: 0 |

### Dữ liệu cần chuẩn bị

| Nội dung | Chi tiết |
| --- | --- |
| Luồng | Học viên chọn đề, ghi âm hoặc tải tệp, nghe lại, nộp bài, theo dõi trạng thái và xem kết quả. Bộ chấm kiểm chất lượng âm thanh, nhận dạng lời nói rồi tính điểm và band khi đủ điều kiện. |
| Vai trò | Hai học viên thử A và B. A là chủ bài; B học ở lớp khác và không có quyền xem bài của A. Dùng tài khoản thử trên môi trường QA. |
| Mốc code | `wt-dev` trên nền `f68a01e5`. Các liên kết bên dưới trỏ đến mã và bộ test dùng để thiết kế ca. |
| Dữ liệu | Dùng đề đang mở cho A. Dùng `full-35s.wav` do fixture E2E tạo cho ca tải tệp. Dùng dữ liệu tổng hợp như `tone` và `typical` của các test đã dẫn cho ca QC và bộ chấm. Các ca chờ kết quả dùng môi trường kiểm thử có bộ chấm hoặc fixture trả phản hồi xác định. |
| Ranh giới | Ca hết lượt và ca chờ giảng viên chỉ kiểm kết quả tại thời điểm nộp/chấm. Việc tính số lượt, duyệt bài và tính trình độ học viên thuộc các bộ ca riêng. |

---

## 2. Test Case Matrix

### 2.1. Nhận dạng lời nói

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_A07 | BE | Abnormal | Lỗi nhận dạng làm bài chuyển sang thất bại | Dùng tệp đạt QC. Bộ nhận dạng giả lập ném lỗi khi được gọi | 1. Xử lý bài qua pipeline và đọc trạng thái cuối. | `FAILED`, ghi lý do nhận dạng thất bại và không trả điểm | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_B06 | BE | Boundary | Ngưỡng nhận diện bài không nói tiếng Anh | Dùng bản ghi hợp lệ và chích kết quả nhận dạng `vi` tại 0,49/0,50; `fr` tại 0,96/0,97; `en` tại 0,99 | 1. Kiểm quy tắc xác định ngôn ngữ cho từng cặp. | `vi` bị chặn từ 0,50; `fr` từ 0,97; `en` không bị chặn bởi quy tắc này | Cao |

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

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Lỗi nhận dạng làm bài chuyển sang thất bại | [Xử lý ngoại lệ khi chạy pipeline](../../../../src/aicefr/pipeline.py#L268) | TC_SP_A07 | [AC-12.1](../../../srs/SRS.md#L493) — AC liên quan |
| Ngưỡng nhận diện bài không nói tiếng Anh | [Ngưỡng theo ngôn ngữ](../../../../src/aicefr/contracts.py#L257) | TC_SP_B06 | [FR-12](../../../srs/SRS.md#L486) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_SP_A07 | [Pipeline](../../../../tests/test_pipeline.py#L63) · `test_asr_error_reports_failure` | Khớp |
| TC_SP_B06 | [Hồi quy ASR](../../../../tests/test_df_o1_language_rule.py#L55) · `test_tc_sp_b06_language_confidence_boundaries` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

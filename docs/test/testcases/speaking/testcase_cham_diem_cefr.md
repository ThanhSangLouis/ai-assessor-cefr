# Test Case Report — Chấm điểm và quy đổi CEFR

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Chấm điểm và quy đổi CEFR |
| Phạm vi test | `Pipeline · bộ chấm` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Chấm điểm và quy đổi CEFR. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Trả điểm tổng và năm tiêu chí](../../../../src/aicefr/scoring/scorer.py#L311) · [Từ chối khi thiếu đặc trưng](../../../../src/aicefr/scoring/scorer.py#L170) · [Giới hạn điểm trong thang 1–6](../../../../src/aicefr/scoring/scorer.py#L186) · [Làm tròn điểm trước khi quy band](../../../../src/aicefr/scoring/scorer.py#L325) |
| Tổng số test case | 5 |
| Breakdown | Normal: 1 · Abnormal: 1 · Boundary: 3 · Edge: 0 |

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

### 2.1. Chấm điểm và quy đổi CEFR

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_N04 | BE | Normal | Chấm được bài có đủ đặc trưng | Dùng fixture `typical` của Ridge; mọi đặc trưng nằm giữa khoảng huấn luyện | 1. Chấm một bài và đọc điểm tổng, band, tiêu chí. | Điểm thuộc 1,00–6,00, band thuộc A1–C2 và có năm tiêu chí; máy không tự đánh dấu giảng viên đã xác nhận | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_A08 | BE | Abnormal | Thiếu đặc trưng thì không cho điểm | Dùng fixture `typical`, đặt số từ thành null | 1. Chấm bài bằng Ridge và đọc kết quả. | Điểm tổng và band rỗng, có lý do `FEATURE_NOT_COMPUTABLE` | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_B07 | BE | Boundary | Điểm thô bị giới hạn ở hai đầu thang | Dùng mô hình thử hợp lệ với đầu vào đủ đặc trưng; đặt điểm thô lần lượt 0,80 và 6,20 | 1. Chấm từng bài và đọc kết quả. | Điểm lần lượt 1,00 và 6,00; band tương ứng A1 và C2 | Cao |
| TC_SP_B08 | BE | Boundary | Làm tròn trước khi chọn band | Dùng hai ngưỡng A2/B1 và B1/B2 của mô hình. Với mỗi ngưỡng T, chuẩn bị dự đoán thô T − 0,003 | 1. Chấm bài và so band với điểm hiển thị sau làm tròn. | Điểm làm tròn đúng ngưỡng T ở hai chữ số; band là B1 hoặc B2 tương ứng | Cao |
| TC_SP_B09 | BE | Boundary | Chia cửa sổ theo giới hạn của mô hình | Dùng fixture hợp lệ có giới hạn chấm nguyên bài L. Chuẩn bị bài dài L và L + 0,01 giây theo fixture | 1. Xử lý lần lượt qua pipeline. | Bài tại L được chấm nguyên. Bài vượt L đi qua nhánh chia cửa sổ nếu đáp ứng các điều kiện còn lại | Cao |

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
| Chấm được bài có đủ đặc trưng | [Trả điểm tổng và năm tiêu chí](../../../../src/aicefr/scoring/scorer.py#L311) | TC_SP_N04 | [AC-18.1](../../../srs/SRS.md#L560) — AC liên quan |
| Thiếu đặc trưng thì không cho điểm | [Từ chối khi thiếu đặc trưng](../../../../src/aicefr/scoring/scorer.py#L170) | TC_SP_A08 | [FR-18](../../../srs/SRS.md#L553) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Điểm thô bị giới hạn ở hai đầu thang | [Giới hạn điểm trong thang 1–6](../../../../src/aicefr/scoring/scorer.py#L186) | TC_SP_B07 | [FR-18](../../../srs/SRS.md#L553), [FR-21](../../../srs/SRS.md#L591) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Làm tròn trước khi chọn band | [Làm tròn điểm trước khi quy band](../../../../src/aicefr/scoring/scorer.py#L325) | TC_SP_B08 | [AC-21.4](../../../srs/SRS.md#L608) — AC liên quan |
| Chia cửa sổ theo giới hạn của mô hình | [Giới hạn chấm nguyên bài](../../../../src/aicefr/pipeline.py#L143) | TC_SP_B09 | [AC-21a.6](../../../srs/SRS.md#L633) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_SP_N04 | [Ridge](../../../../tests/test_scorer.py#L43) · `test_normal_input_is_scored`, `test_never_sets_teacher_verified_by_itself` | Khớp |
| TC_SP_A08 | [Hồi quy Ridge](../../../../tests/test_scorer.py#L61) · `test_missing_features_prevent_scoring` | Khớp |
| TC_SP_B07 | [Hồi quy Ridge](../../../../tests/test_scorer.py#L73) · `test_tc_sp_b07_clips_the_prediction_before_assigning_a_band` | Khớp |
| TC_SP_B08 | [Ridge](../../../../tests/test_scorer.py#L149) · `test_the_band_is_the_band_of_the_score_that_is_stored` | Khớp |
| TC_SP_B09 | [Pipeline](../../../../tests/test_windows.py#L455) · `test_chi_cat_khi_qua_do_dai_mo_hinh_tu_nhan` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

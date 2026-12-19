# Test Case Report — Kiểm tra chất lượng âm thanh

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Kiểm tra chất lượng âm thanh |
| Phạm vi test | `Pipeline · kiểm chất lượng` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Kiểm tra chất lượng âm thanh. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Luật kiểm chất lượng âm thanh](../../../../src/aicefr/qc/audio_qc.py) |
| Tổng số test case | 4 |
| Breakdown | Normal: 0 · Abnormal: 1 · Boundary: 3 · Edge: 0 |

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

### 2.1. Kiểm tra chất lượng âm thanh

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_A06 | BE | Abnormal | Im lặng hoàn toàn bị từ chối | Tạo 40 giây âm thanh có toàn bộ mẫu bằng 0 | 1. Đưa bản ghi qua bộ kiểm chất lượng. | `REJECT`, có lý do `HIGH_SILENCE_RATIO` | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_B03 | BE | Boundary | Âm thanh quá ngắn bị từ chối | Đặt ngưỡng mặc định; cắt fixture `tone` còn 14 giây | 1. Đưa bản ghi qua bộ kiểm chất lượng. | `REJECT`, `passed=false`, có lý do `AUDIO_TOO_SHORT` | Cao |
| TC_SP_B04 | BE | Boundary | Bản ghi 25 giây cần xem lại | Đặt ngưỡng mặc định; cắt fixture `tone` còn 25 giây | 1. Đưa bản ghi qua bộ kiểm chất lượng. | `REVIEW`, `passed=true`, có lý do `AUDIO_TOO_SHORT` | Cao |
| TC_SP_B05 | BE | Boundary | Bản ghi 30 giây qua ngưỡng | Đặt ngưỡng mặc định; cắt fixture `tone` còn 30 giây | 1. Đưa bản ghi qua bộ kiểm chất lượng. | `PASS` nếu bản ghi còn đáp ứng các điều kiện âm thanh của fixture | Cao |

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
| Âm thanh quá ngắn bị từ chối | [Luật kiểm chất lượng âm thanh](../../../../src/aicefr/qc/audio_qc.py) | TC_SP_B03 | [AC-07.1](../../../srs/SRS.md#L433) — AC liên quan |
| Bản ghi 25 giây cần xem lại | [Luật kiểm chất lượng âm thanh](../../../../src/aicefr/qc/audio_qc.py) | TC_SP_B04 | [FR-07](../../../srs/SRS.md#L416) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Bản ghi 30 giây qua ngưỡng | [Luật kiểm chất lượng âm thanh](../../../../src/aicefr/qc/audio_qc.py) | TC_SP_B05 | [FR-07](../../../srs/SRS.md#L416) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Im lặng hoàn toàn bị từ chối | [Luật kiểm chất lượng âm thanh](../../../../src/aicefr/qc/audio_qc.py) | TC_SP_A06 | [FR-07](../../../srs/SRS.md#L416) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_SP_B03 | [QC](../../../../tests/test_audio_qc.py#L27) · `test_response_under_20_seconds_rejected`, `test_20_to_29_second_response_goes_to_teacher`, `test_30_second_response_passes`, `test_complete_silence_rejected` | Khớp |
| TC_SP_B04 | [QC](../../../../tests/test_audio_qc.py#L27) · `test_response_under_20_seconds_rejected`, `test_20_to_29_second_response_goes_to_teacher`, `test_30_second_response_passes`, `test_complete_silence_rejected` | Khớp |
| TC_SP_B05 | [QC](../../../../tests/test_audio_qc.py#L27) · `test_response_under_20_seconds_rejected`, `test_20_to_29_second_response_goes_to_teacher`, `test_30_second_response_passes`, `test_complete_silence_rejected` | Khớp |
| TC_SP_A06 | [QC](../../../../tests/test_audio_qc.py#L27) · `test_response_under_20_seconds_rejected`, `test_20_to_29_second_response_goes_to_teacher`, `test_30_second_response_passes`, `test_complete_silence_rejected` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

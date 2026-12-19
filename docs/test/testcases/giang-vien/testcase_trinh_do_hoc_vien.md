# Test Case Report — Trình độ hiện tại

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Trình độ hiện tại |
| Phạm vi test | `Khối Trình độ hiện tại trên Kết quả` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Trình độ hiện tại. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 4 |
| Breakdown | Normal: 1 · Abnormal: 0 · Boundary: 2 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm từ hàng đợi tới quyết định của giảng viên, sau đó kiểm cách điểm đủ điều kiện được tổng hợp thành trình độ. Nhóm Speaking sở hữu các ca tạo bài và xem báo cáo bài lẻ.

Tạo lớp L1 với học viên A và hai giảng viên G1, G2. G3 chỉ dạy lớp L2. Dùng bài đã lưu ở fixture, đồng hồ cố định và điểm được gán trước để tách quy tắc tổng hợp khỏi độ chính xác của mô hình.

Hồ sơ lịch sử và các ca mở rộng nằm ở [D119](../../plans/TEST_PLAN_D119.md).

---

## 2. Test Case Matrix

### 2.1. Trình độ hiện tại

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_N04 | BE | Normal | Trình độ là điểm trung bình nhiều bài | Bốn đề riêng, điểm gần đây 3,10; 3,90; 3,30; 3,50 | 1. Tính trình độ hiện tại với bộ ngưỡng fixture. | Điểm 3,45, band B1, số bài 4 | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_B02 | BE | Boundary | Hai bài đủ điều kiện vẫn chưa có trình độ | A có hai bài gần đây từ hai đề khác nhau, điểm 3,10 và 3,90 | 1. Tính trình độ hiện tại. | Có 2 bài được tính, cần tối thiểu 3; điểm và band trình độ đều rỗng | Cao |
| TC_RV_B03 | BE | Boundary | Chỉ lấy bốn bài mới nhất | Hai bài cũ điểm 5,00 và bốn bài mới điểm 3,00; sáu đề riêng | 1. Tính trình độ hiện tại. | Kết quả dựa trên bốn bài mới, điểm trung bình 3,00 | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_E02 | BE | Edge | Ba lần làm cùng đề tính một bài | A làm T1 ba lần, điểm lần lượt 3,00; 3,20; 3,40 | 1. Tính trình độ; sau đó thêm T2=3,00 và T3=3,20 rồi tính lại. | Ban đầu chưa đủ. Sau khi thêm hai đề, tính 3 bài và dùng lần mới nhất 3,40 của T1, cho trung bình 3,20 | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_RV_E02 | Ba lần làm cùng đề tính một bài | A làm T1 ba lần, điểm lần lượt 3,00; 3,20; 3,40 | Ban đầu chưa đủ. Sau khi thêm hai đề, tính 3 bài và dùng lần mới nhất 3,40 của T1, cho trung bình 3,20 | Cao |

---

## 6. Traceability Matrix

- **Level** [Tổng hợp trình độ](../../../../src/aicefr/report/level.py)
- **Results** [API kết quả học viên](../../../../src/aicefr/services/core/assessment/responses_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Hai bài đủ điều kiện vẫn chưa có trình độ | Level | TC_RV_B02 | [AC-106.1](../../../srs/SRS.md#L1840) — SRS dẫn tên test |
| Trình độ là điểm trung bình nhiều bài | Level | TC_RV_N04 | [AC-106.2](../../../srs/SRS.md#L1841) — SRS dẫn tên test |
| Chỉ lấy bốn bài mới nhất | Level | TC_RV_B03 | [AC-106.3](../../../srs/SRS.md#L1842) — SRS dẫn tên test |
| Ba lần làm cùng đề tính một bài | Level, Results | TC_RV_E02 | [AC-106.3](../../../srs/SRS.md#L1842) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_RV_B02 | [D119](../../../../tests/test_d119_level.py#L54) `test_fewer_than_three_responses_state_no_level` | Khớp |
| TC_RV_N04 | [D119](../../../../tests/test_d119_level.py#L62) `test_the_level_is_the_mean_of_the_recent_responses_as_one_band` | Khớp |
| TC_RV_B03 | [D119](../../../../tests/test_d119_level.py#L118) `test_only_the_newest_four_count` | Khớp |
| TC_RV_E02 | [D119](../../../../tests/test_d119_level.py#L126) `test_the_same_task_answered_again_is_one_measurement` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

# Test Case Report — Duyệt chi tiết bài

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Duyệt chi tiết bài |
| Phạm vi test | `/teach/review/{response_id}` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Duyệt chi tiết bài. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 6 |
| Breakdown | Normal: 2 · Abnormal: 2 · Boundary: 1 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm từ hàng đợi tới quyết định của giảng viên, sau đó kiểm cách điểm đủ điều kiện được tổng hợp thành trình độ. Nhóm Speaking sở hữu các ca tạo bài và xem báo cáo bài lẻ.

Tạo lớp L1 với học viên A và hai giảng viên G1, G2. G3 chỉ dạy lớp L2. Dùng bài đã lưu ở fixture, đồng hồ cố định và điểm được gán trước để tách quy tắc tổng hợp khỏi độ chính xác của mô hình.

Hồ sơ lịch sử và các ca mở rộng nằm ở [D119](../../plans/TEST_PLAN_D119.md).

---

## 2. Test Case Matrix

### 2.1. Duyệt chi tiết bài

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_N02 | BE | Normal | Giảng viên bổ sung điểm cho bài chưa chấm được | Bài r1 chờ duyệt; ngưỡng fixture quy 3,00 thành B1 | 1. Nhập điểm 3,00 và ghi chú.<br>2. Lưu. | Bài hoàn tất, có điểm 3,00, band B1 và cờ giảng viên xác nhận | Cao |
| TC_RV_N03 | BE | Normal | Đóng bài không thể chấm | Bài r1 chờ duyệt nhưng không có điểm; G1 có quyền | 1. Gửi POST `/api/v1/review/r1/close` với lý do bài quá ít lời. | Bài chuyển sang bị từ chối và rời hàng đợi chờ duyệt | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_A01 | BE | Abnormal | Bài ngoài lớp không được duyệt | A thuộc L1; G3 thuộc L2; bài của A đã máy chấm | 1. Dùng phiên G3 gửi POST `/api/v1/review/{response_id}` cho bài A. | Yêu cầu bị từ chối, quyết định và điểm cũ giữ nguyên | Cao |
| TC_RV_A02 | BE | Abnormal | Không thể đồng ý với bài chưa có điểm | Bài r1 đang chờ duyệt, chưa có điểm hoặc band | 1. Lưu quyết định đồng ý với cả hai giá trị điểm và band rỗng. | Quyết định bị từ chối, bài vẫn chờ duyệt và chưa được giảng viên xác nhận | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_B01 | BE | Boundary | Điểm giảng viên sát ngưỡng band | A2/B1 ở 2,75; r1 đang chờ duyệt | 1. Lưu điểm 2,7499, để trống band để hệ thống tính. | Lưu điểm 2,75 và band B1 | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_E01 | BE | Edge | Hai giảng viên mở cùng bài | G1 và G2 có quyền với bài r1; G1 đang giữ khóa | 1. G2 gửi POST `/api/v1/review/r1/lock` sau G1. | G2 nhận HTTP 409, bài vẫn do G1 giữ | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_RV_A01 | POST | `/api/v1/review/{response_id}` | A thuộc L1; G3 thuộc L2; bài của A đã máy chấm | Xem kết quả theo ca | Yêu cầu bị từ chối, quyết định và điểm cũ giữ nguyên | Abnormal |
| TC_RV_E01 | POST | `/api/v1/review/r1/lock` | G1 và G2 có quyền với bài r1; G1 đang giữ khóa | 409 | G2 nhận HTTP 409, bài vẫn do G1 giữ | Edge |
| TC_RV_N03 | POST | `/api/v1/review/r1/close` | Bài r1 chờ duyệt nhưng không có điểm; G1 có quyền | Xem kết quả theo ca | Bài chuyển sang bị từ chối và rời hàng đợi chờ duyệt | Normal |

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_RV_E01 | Hai giảng viên mở cùng bài | G1 và G2 có quyền với bài r1; G1 đang giữ khóa | G2 nhận HTTP 409, bài vẫn do G1 giữ | Cao |

---

## 6. Traceability Matrix

- **Review** [API duyệt bài](../../../../src/aicefr/services/core/assessment/review_api.py)
- **Store** [Kho bài và quyết định duyệt](../../../../src/aicefr/storage/repository.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Bài ngoài lớp không được duyệt | Review | TC_RV_A01 | [AC-106.13](../../../srs/SRS.md#L1852) — SRS dẫn tên test |
| Hai giảng viên mở cùng bài | Review | TC_RV_E01 | [AC-29.3](../../../srs/SRS.md#L755) — AC liên quan |
| Không thể đồng ý với bài chưa có điểm | Review, Store | TC_RV_A02 | [AC-30.6](../../../srs/SRS.md#L772) — AC liên quan |
| Giảng viên bổ sung điểm cho bài chưa chấm được | Review, Store | TC_RV_N02 | [AC-30.6](../../../srs/SRS.md#L772) — AC liên quan |
| Đóng bài không thể chấm | Review, Store | TC_RV_N03 | [AC-30.6](../../../srs/SRS.md#L772) — AC liên quan |
| Điểm giảng viên sát ngưỡng band | Store | TC_RV_B01 | [AC-21.4](../../../srs/SRS.md#L608) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_RV_A01 | [D119](../../../../tests/test_d119_level.py#L532) `test_a_completed_response_outside_the_teachers_classes_is_not_theirs_to_decide` | Khớp |
| TC_RV_E01 | [Auth](../../../../tests/test_auth.py#L529) `test_second_teacher_cannot_lock_a_held_response` | Khớp |
| TC_RV_A02 | [Hồi quy](../../../../tests/test_review_fixes.py#L275) `test_agreeing_with_a_result_that_has_no_score_is_refused` | Khớp |
| TC_RV_N02 | [Hồi quy](../../../../tests/test_review_fixes.py#L291) `test_a_teacher_can_score_a_result_that_has_no_score` | Khớp |
| TC_RV_N03 | [Hồi quy](../../../../tests/test_review_fixes.py#L350) `test_the_close_endpoint_takes_an_unscored_response_out_of_the_queue` | Khớp |
| TC_RV_B01 | [Hồi quy](../../../../tests/test_review_fixes.py#L311) `test_a_teacher_score_is_stored_with_two_decimals_and_its_own_band` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

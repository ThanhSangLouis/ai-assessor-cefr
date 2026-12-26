# Test Case Report — Soạn, xem thử và công bố bài

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Soạn, xem thử và công bố bài |
| Phạm vi test | `/teach` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Soạn, xem thử và công bố bài. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 3 |
| Breakdown | Normal: 1 · Abnormal: 1 · Boundary: 0 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm lộ trình theo trình độ, bài nháp và bản công bố, nộp bước luyện, từ cần ôn và bảo toàn tiến độ. Các ca không có band của bài luyện được đối chiếu ở nơi đọc kết quả luyện và hàng đợi đánh giá.

Dùng tài khoản học viên A, B, giảng viên G và lộ trình thử có 2 bài cùng chặng. Thêm lộ trình nháp riêng có một bài. Khi kiểm lịch ôn, cố định đồng hồ tại ngày D trong fixture. Bản ghi đều là âm thanh thử.

Hồ sơ trước đây nằm ở [D023](../../plans/TEST_PLAN_D023.md), [D025](../../plans/TEST_PLAN_D025.md), [D113](../../plans/TEST_PLAN_D113.md) và [D045/D047](../../plans/TEST_PLAN_D045_D047.md).

---

## 2. Test Case Matrix

### 2.1. Soạn, xem thử và công bố bài

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_N02 | BE | Normal | Bản nháp không thay bản học viên đang thấy | G đã công bố bài có nội dung X, sau đó sửa bản nháp thành Y | 1. A đọc bài trước và sau khi G công bố lại. | Trước khi công bố lại A đọc X, sau đó đọc Y | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_A02 | BE | Abnormal | Học viên không sửa lộ trình | A có phiên học viên và G sở hữu lộ trình thử | 1. A gọi PATCH `/api/v1/teach/paths/{path_id}` với tên mới. | Yêu cầu bị từ chối do vai trò; tên cũ giữ nguyên | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_E01 | BE | Edge | Xem thử của giảng viên không tạo lịch sử học viên | G sở hữu bài đã soạn và có bản thu thử | 1. Chạy một lần ở chế độ xem thử và kiểm số bản ghi lượt luyện trước/sau. | Có phản hồi xem thử; số bản ghi lượt luyện không tăng | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_LN_A02 | PATCH | `/api/v1/teach/paths/{path_id}` | A có phiên học viên và G sở hữu lộ trình thử | Xem kết quả theo ca | Yêu cầu bị từ chối do vai trò; tên cũ giữ nguyên | Abnormal |

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_LN_E01 | Xem thử của giảng viên không tạo lịch sử học viên | G sở hữu bài đã soạn và có bản thu thử | Có phản hồi xem thử; số bản ghi lượt luyện không tăng | Cao |

---

## 6. Traceability Matrix

- **Learn** [API lộ trình, bài học, bước luyện và lịch ôn](../../../../src/aicefr/services/core/learning/lessons_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Bản nháp không thay bản học viên đang thấy | Learn | TC_LN_N02 | [AC-45.1](../../../srs/SRS.md#L947) — SRS dẫn tên test |
| Học viên không sửa lộ trình | Learn | TC_LN_A02 | [AC-47.3](../../../srs/SRS.md#L975) — SRS dẫn tên test |
| Xem thử của giảng viên không tạo lịch sử học viên | Learn | TC_LN_E01 | [FR-47](../../../srs/SRS.md#L966) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_LN_N02 | [Bài học](../../../../tests/test_lessons_integration.py#L263) `test_students_see_the_published_version_until_republished` | Khớp |
| TC_LN_A02 | [API](../../../../tests/test_lessons_integration.py#L504) · `test_students_cannot_edit_paths` | Khớp |
| TC_LN_E01 | [Bài học](../../../../tests/test_lessons_integration.py#L654) `test_teacher_preview_attempt_stores_nothing` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

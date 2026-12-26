# Test Case Report — Theo dõi xử lý bài nói

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Theo dõi xử lý bài nói |
| Phạm vi test | `/responses/{response_id}/progress` · Giao diện QA hoặc Postman theo cột Scope |
| Phạm vi ảnh hưởng (PVAH) | Theo dõi xử lý bài nói. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Màn xử lý](../../../../frontend/src/student/progress/Progress.tsx) · [API trạng thái](../../../../src/aicefr/services/core/assessment/responses_api.py#L246) |
| Tổng số test case | 2 |
| Breakdown | Normal: 1 · Abnormal: 1 · Boundary: 0 · Edge: 0 |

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

### 2.1. Theo dõi xử lý bài nói

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_N05 | Cross | Normal | Từ màn xử lý đến kết quả | A đã nhận một mã bài, trạng thái luân chuyển `QUEUED` → `RUNNING` → `COMPLETED` | 1. Mở màn **Đang xử lý bài nói**, chờ trạng thái kết thúc. | Trong khi chờ, màn hình tiếp tục kiểm tra trạng thái. Khi bài hoàn tất, mở kết quả của đúng mã bài | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_A13 | FE | Abnormal | Màn xử lý báo bài không tồn tại | A đăng nhập trong môi trường QA; mã `NOPE-404` không có trong dữ liệu | 1. Mở `/responses/NOPE-404/progress` và chờ phản hồi. | Hiện **Không tìm thấy bài này.**; thanh tiến trình ở 0 và không mở trang kết quả | Trung bình |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_N05 | GET | `/api/v1/responses/{response_id}/status` | Mã bài của A, phiên A | 200 | `status` và `is_pending` phản ánh vòng đời bài | Normal |

---

## 4. UI Test Cases

### 4.1. Theo dõi xử lý bài nói

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_N05 | Cross | Normal | Từ màn xử lý đến kết quả | 1. Mở màn **Đang xử lý bài nói**, chờ trạng thái kết thúc. | Trong khi chờ, màn hình tiếp tục kiểm tra trạng thái. Khi bài hoàn tất, mở kết quả của đúng mã bài | Cao |
| TC_SP_A13 | FE | Abnormal | Màn xử lý báo bài không tồn tại | 1. Mở `/responses/NOPE-404/progress` và chờ phản hồi. | Hiện **Không tìm thấy bài này.**; thanh tiến trình ở 0 và không mở trang kết quả | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Từ màn xử lý đến kết quả | [Màn xử lý](../../../../frontend/src/student/progress/Progress.tsx) · [API trạng thái](../../../../src/aicefr/services/core/assessment/responses_api.py#L246) | TC_SP_N05 | [AC-05.2](../../../srs/SRS.md#L384) — AC liên quan |
| Màn xử lý báo bài không tồn tại | [Màn xử lý](../../../../frontend/src/student/progress/Progress.tsx) | TC_SP_A13 | [FR-05](../../../srs/SRS.md#L376), [FR-04](../../../srs/SRS.md#L366) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_SP_N05 | [Playwright](../../../../tests/e2e/test_student_screens_e2e.py#L243) · `test_tc_sp_n05_progress_polls_then_opens_the_same_response` | Khớp |
| TC_SP_A13 | [E2E](../../../../tests/e2e/test_student_screens_e2e.py#L64) · `test_the_progress_page_says_when_a_response_is_not_there` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

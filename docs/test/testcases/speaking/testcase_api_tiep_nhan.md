# Test Case Report — Tiếp nhận bài nộp

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Tiếp nhận bài nộp |
| Phạm vi test | `POST /api/v1/responses` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Tiếp nhận bài nộp. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nhận bài và trả 202](../../../../src/aicefr/services/core/assessment/responses_api.py#L53) · [Yêu cầu phiên đăng nhập](../../../../src/aicefr/services/core/assessment/responses_api.py#L53) · [Tra mã đề](../../../../src/aicefr/services/core/assessment/responses_api.py#L68) · [Nhận dạng loại tệp từ nội dung](../../../../src/aicefr/services/core/assessment/responses_api.py#L97) |
| Tổng số test case | 7 |
| Breakdown | Normal: 1 · Abnormal: 5 · Boundary: 1 · Edge: 0 |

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

### 2.1. Tiếp nhận bài nộp

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_N03 | BE | Normal | Nhận bài và trả mã trước khi chấm | A đã đăng nhập, đề hợp lệ, tệp WAV đủ điều kiện | 1. Mở Postman và chọn POST `/api/v1/responses`.<br>2. Chọn **Body → form-data**. Điền `task_id` và chọn tệp thử ở trường File `audio` theo điều kiện của ca.<br>3. Bấm **Send** và đối chiếu mã HTTP cùng phản hồi ở mục 3. | HTTP 202, `status=QUEUED`, có `response_id` và thông báo **Đã nhận bài, đang xử lý.** | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_A01 | BE | Abnormal | Từ chối nộp khi chưa đăng nhập | Không có phiên đăng nhập, dùng đề và tệp hợp lệ | 1. Mở Postman và chọn POST `/api/v1/responses`.<br>2. Chọn **Body → form-data**. Điền `task_id` và chọn tệp thử ở trường File `audio` theo điều kiện của ca.<br>3. Bấm **Send** và đối chiếu mã HTTP cùng phản hồi ở mục 3. | HTTP 401 | Cao |
| TC_SP_A02 | BE | Abnormal | Từ chối đề không tồn tại | A đăng nhập, dùng tệp WAV và mã đề `DE-KHONG-TON-TAI` | 1. Mở Postman và chọn POST `/api/v1/responses`.<br>2. Chọn **Body → form-data**. Thêm trường Text `task_id=DE-KHONG-TON-TAI` và chọn tệp WAV ở trường File `audio`.<br>3. Bấm **Send** và đối chiếu mã HTTP cùng phản hồi ở mục 3.<br>4. Với tài khoản QA mới, gọi GET `/api/v1/me/responses` và kiểm không có bài mới. | HTTP 422, `detail` là **đề bài không tồn tại** | Cao |
| TC_SP_A03 | BE | Abnormal | Tệp giả WAV bị từ chối | A đăng nhập, đề hợp lệ. Tệp `a.wav` chỉ chứa chữ `day khong phai audio` | 1. Mở Postman và chọn POST `/api/v1/responses`.<br>2. Chọn **Body → form-data**. Điền `task_id` và chọn tệp thử ở trường File `audio` theo điều kiện của ca.<br>3. Bấm **Send** và đối chiếu mã HTTP cùng phản hồi ở mục 3. | HTTP 415, phản hồi báo không nhận ra định dạng âm thanh | Cao |
| TC_SP_A04 | BE | Abnormal | Từ chối nộp khi không còn lượt | Bật tính lượt, tài khoản A có 0 lượt và không có nguồn lượt khác, tệp và đề hợp lệ | 1. Mở Postman và chọn POST `/api/v1/responses`.<br>2. Chọn **Body → form-data**. Điền `task_id` và chọn tệp thử ở trường File `audio` theo điều kiện của ca.<br>3. Bấm **Send** và đối chiếu mã HTTP cùng phản hồi ở mục 3. | HTTP 402; không nhận mã bài ở trạng thái `QUEUED` | Cao |
| TC_SP_A12 | BE | Abnormal | Từ chối yêu cầu thiếu bản ghi | A đăng nhập bằng tài khoản QA mới, chưa nộp bài; dùng mã đề hợp lệ | 1. Mở Postman và chọn POST `/api/v1/responses`.<br>2. Chọn **Body → form-data**. Thêm trường Text `task_id`, bỏ trường `audio`.<br>3. Bấm **Send** và đối chiếu mã HTTP cùng phản hồi ở mục 3.<br>4. Với tài khoản QA mới, gọi GET `/api/v1/me/responses` và kiểm không có bài mới. | POST trả 422, `detail[].loc` có `["body","audio"]`; GET trả danh sách rỗng | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_B02 | BE | Boundary | Từ chối khi vượt giới hạn tải tệp | Dùng cấu hình mặc định 25 MiB. Chuẩn bị tệp có kích thước 26.214.401 byte | 1. Mở Postman và chọn POST `/api/v1/responses`.<br>2. Chọn **Body → form-data**. Điền `task_id` và chọn tệp thử ở trường File `audio` theo điều kiện của ca.<br>3. Bấm **Send** và đối chiếu mã HTTP cùng phản hồi ở mục 3. | HTTP 413 và phản hồi **file vượt quá 25 MiB** | Cao |

---

## 3. API Test Cases

### 3.1. Yêu cầu và phản hồi

Chuẩn bị phiên đăng nhập và dữ liệu ở mục 2 trước khi gửi request. Xem [cách dùng Postman](../../SELF_TEST.md#3-kiểm-thêm-bằng-postman).

| TC ID | Method | Endpoint | Request | Expected Status | Expected Response | Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_SP_N03 | POST | `/api/v1/responses` | Multipart gồm `task_id` hợp lệ và tệp trong trường `audio` | 202 | `response_id`, `status: QUEUED`, `message` | Normal |
| TC_SP_A01 | POST | `/api/v1/responses` | Như N03, không có phiên | 401 | Yêu cầu đăng nhập | Abnormal |
| TC_SP_A02 | POST | `/api/v1/responses` | Như N03, dùng mã đề giả | 422 | `detail: đề bài không tồn tại` | Abnormal |
| TC_SP_A03 | POST | `/api/v1/responses` | Như N03, gửi nội dung chữ với tên WAV | 415 | `detail` báo không nhận ra định dạng audio | Abnormal |
| TC_SP_B02 | POST | `/api/v1/responses` | Tệp lớn hơn giới hạn mặc định một byte | 413 | `detail: file vượt quá 25 MiB` | Boundary |
| TC_SP_A04 | POST | `/api/v1/responses` | Như N03, bật tính lượt và A hết lượt | 402 | `detail` có lý do từ chối của dịch vụ quản lý lượt | Abnormal |
| TC_SP_A12 | POST | `/api/v1/responses` | Multipart chỉ có `task_id` hợp lệ | 422 | Lỗi validation có vị trí `body.audio` | Abnormal |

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
| Nhận bài và trả mã trước khi chấm | [Nhận bài và trả 202](../../../../src/aicefr/services/core/assessment/responses_api.py#L53) | TC_SP_N03 | [AC-02.1](../../../srs/SRS.md#L348), [AC-05.1](../../../srs/SRS.md#L381) — AC liên quan |
| Từ chối nộp khi chưa đăng nhập | [Yêu cầu phiên đăng nhập](../../../../src/aicefr/services/core/assessment/responses_api.py#L53) | TC_SP_A01 | [FR-32](../../../srs/SRS.md#L786), [UC-01](../../../srs/SRS.md#L1977) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Từ chối đề không tồn tại | [Tra mã đề](../../../../src/aicefr/services/core/assessment/responses_api.py#L68) | TC_SP_A02 | [UC-01](../../../srs/SRS.md#L1977), [FR-02](../../../srs/SRS.md#L341) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tệp giả WAV bị từ chối | [Nhận dạng loại tệp từ nội dung](../../../../src/aicefr/services/core/assessment/responses_api.py#L97) | TC_SP_A03 | [AC-02.2](../../../srs/SRS.md#L349) — AC liên quan |
| Từ chối khi vượt giới hạn tải tệp | [Dừng đọc khi vượt giới hạn](../../../../src/aicefr/services/core/assessment/responses_api.py#L84) | TC_SP_B02 | [AC-02.3](../../../srs/SRS.md#L350) — AC liên quan |
| Từ chối nộp khi không còn lượt | [Từ chối khi không giữ được lượt](../../../../src/aicefr/services/core/assessment/responses_api.py#L127) | TC_SP_A04 | [AC-85.9](../../../srs/SRS.md#L1556) — SRS dẫn tên test |
| Từ chối yêu cầu thiếu bản ghi | [Trường audio bắt buộc](../../../../src/aicefr/services/core/assessment/responses_api.py#L53) | TC_SP_A12 | [UC-01](../../../srs/SRS.md#L1977), [FR-02](../../../srs/SRS.md#L341) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_SP_N03 | [API](../../../../tests/test_api.py#L101) · `test_submit_returns_202_and_queued_status` | Khớp |
| TC_SP_A01 | [Quyền](../../../../tests/test_auth.py#L121) · `test_anonymous_cannot_submit` | Khớp |
| TC_SP_A02 | [API](../../../../tests/test_api.py) · `test_unknown_task_is_rejected_without_creating_a_response` | Khớp |
| TC_SP_A03 | [API](../../../../tests/test_api.py#L151) · `test_non_audio_file_rejected` | Khớp |
| TC_SP_B02 | [API](../../../../tests/test_api.py#L163) · `test_tc_sp_b02_one_byte_above_the_default_upload_limit` | Khớp |
| TC_SP_A04 | [Quản lý lượt](../../../../tests/test_metering.py#L202) · `test_a_submission_without_runs_left_is_refused_with_402` | Khớp |
| TC_SP_A12 | [API](../../../../tests/test_api.py) · `test_missing_audio_is_rejected_without_creating_a_response` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

# Test Case Report — Quản trị thực nghiệm

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Quản trị thực nghiệm |
| Phạm vi test | `/admin/usability` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Quản trị thực nghiệm. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/admin/usability/UsabilityTab.tsx) |
| Tổng số test case | 4 |
| Breakdown | Normal: 3 · Abnormal: 0 · Boundary: 1 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng quản trị viên QA và dữ liệu phiên thử đã được tạo bằng tài khoản mẫu. Không dùng dữ liệu người tham gia thật cho lượt tự kiểm.

---

## 2. Test Case Matrix

### 2.1. Quản trị thực nghiệm

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STUDY_N01 | FE | Normal | Đọc kết quả theo vòng | Có ít nhất một phiên thử ở vòng 2 | 1. Mở **Thực nghiệm**.<br>2. Xem **Kết quả theo vòng**. | Thấy vòng 2 trong phần tổng hợp | Cao |
| TC_STUDY_N02 | FE | Normal | Chọn vòng để kiểm công việc | QA có dữ liệu phiên mẫu ở hai vòng | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Đổi lựa chọn **Vòng**.<br>3. Kiểm tiêu đề **Từng việc**. | Tiêu đề và dữ liệu từng việc phản ánh vòng đang xem | Cao |
| TC_STUDY_N03 | FE | Normal | Tải CSV SUS | Có phiên thử và quyền quản trị | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Trong **Người tham gia**.<br>3. Bấm **CSV SUS**. | Trình duyệt nhận tệp CSV tương ứng. Có thể mở tệp để kiểm cột và dữ liệu mẫu | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STUDY_B01 | FE | Boundary | Chưa có người tham gia | Chọn môi trường QA có dữ liệu thực nghiệm trống | 1. Mở **Thực nghiệm**. | Hiện **Chưa có ai tham gia.** | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Quản trị thực nghiệm

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STUDY_N01 | FE | Normal | Đọc kết quả theo vòng | 1. Mở **Thực nghiệm**.<br>2. Xem **Kết quả theo vòng**. | Thấy vòng 2 trong phần tổng hợp | Cao |
| TC_STUDY_N02 | FE | Normal | Chọn vòng để kiểm công việc | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Đổi lựa chọn **Vòng**.<br>3. Kiểm tiêu đề **Từng việc**. | Tiêu đề và dữ liệu từng việc phản ánh vòng đang xem | Cao |
| TC_STUDY_N03 | FE | Normal | Tải CSV SUS | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Trong **Người tham gia**.<br>3. Bấm **CSV SUS**. | Trình duyệt nhận tệp CSV tương ứng. Có thể mở tệp để kiểm cột và dữ liệu mẫu | Cao |
| TC_STUDY_B01 | FE | Boundary | Chưa có người tham gia | 1. Mở **Thực nghiệm**. | Hiện **Chưa có ai tham gia.** | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/admin/usability/UsabilityTab.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Đọc kết quả theo vòng | Đọc kết quả theo vòng | TC_STUDY_N01 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |
| Chọn vòng để kiểm công việc | Chọn vòng để kiểm công việc | TC_STUDY_N02 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |
| Tải CSV SUS | Tải CSV SUS | TC_STUDY_N03 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |
| Chưa có người tham gia | Chưa có người tham gia | TC_STUDY_B01 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_STUDY_N01 | [E2E thực nghiệm](../../../../tests/e2e/test_usability_e2e.py#L64) · `test_the_administrator_reads_the_session` | Khớp |
| TC_STUDY_N02 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L44) · `test_tc_study_n02_and_n03_select_round_then_download_its_sus` | Khớp |
| TC_STUDY_N03 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L44) · `test_tc_study_n02_and_n03_select_round_then_download_its_sus` | Khớp |
| TC_STUDY_B01 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L32) · `test_tc_study_b01_empty_study_shows_that_nobody_has_joined` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

# Test Case Report — Quản trị thực nghiệm

**Author:** Codex · **Date:** 2026-12-23 · **Version:** 1.2 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 23/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Quản trị thực nghiệm |
| Phạm vi test | `/admin/usability` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Quản trị thực nghiệm. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `568de581`. [Nguồn triển khai](../../../../frontend/src/admin/usability/UsabilityTab.tsx) |
| Tổng số test case | 8 |
| Breakdown | Normal: 5 · Abnormal: 0 · Boundary: 3 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng quản trị viên QA và dữ liệu phiên thử đã được tạo bằng tài khoản mẫu. Không dùng dữ liệu người tham gia thật cho lượt tự kiểm.

---

## 2. Test Case Matrix

### 2.1. Quản trị thực nghiệm

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STUDY_N01 | FE | Normal | Đọc kết quả theo vòng | Có ít nhất một phiên thử ở vòng 2 | 1. Mở **Thực nghiệm**.<br>2. Xem **Kết quả theo vòng**. | Thấy hai vòng cạnh nhau, có nhãn **Đạt** hoặc **Chưa đạt** | Cao |
| TC_STUDY_N02 | FE | Normal | Chọn vòng để kiểm công việc | QA có dữ liệu phiên mẫu ở hai vòng | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Đổi lựa chọn **Vòng**.<br>3. Kiểm tiêu đề **Từng việc**. | Tiêu đề và dữ liệu từng việc phản ánh vòng đang xem | Cao |
| TC_STUDY_N03 | FE | Normal | Tải CSV SUS | Có phiên thử và quyền quản trị | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Trong **Người tham gia**.<br>3. Bấm **CSV SUS**. | Trình duyệt nhận tệp CSV tương ứng. Có thể mở tệp để kiểm cột và dữ liệu mẫu | Cao |
| TC_STUDY_N04 | FE | Normal | Tìm người tham gia | Có ít nhất hai phiên mẫu của hai người | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Nhập email của một người vào ô **Tìm theo tên hoặc email**. | Danh sách chỉ còn người đó. Tên gõ không dấu vẫn tìm được | Cao |
| TC_STUDY_N05 | FE | Normal | Xem góp ý của một người | Có một phiên mẫu góp ý ngắn và một phiên góp ý dài hơn 80 ký tự | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Đọc cột **Góp ý**.<br>3. Bấm **Xem thêm** ở góp ý dài. | Góp ý ngắn hiện đủ trong cột. Góp ý dài được rút gọn, bấm **Xem thêm** thì mở đủ tại chỗ, bấm **Thu gọn** thì gập lại | Trung bình |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STUDY_B01 | FE | Boundary | Chưa có người tham gia | Chọn môi trường QA có dữ liệu thực nghiệm trống | 1. Mở **Thực nghiệm**. | Hiện **Chưa có ai tham gia.** | Trung bình |
| TC_STUDY_B02 | FE | Boundary | Phiếu thứ 11 sang trang 2 | Có đúng 11 phiếu mẫu | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Bấm **Trang sau** dưới danh sách. | Trang 1 có 10 phiếu. Trang 2 có 1 phiếu, nút **Trang sau** bị khoá | Trung bình |
| TC_STUDY_B03 | FE | Boundary | Tìm không thấy ai | Có phiên mẫu | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Nhập `không có ai` vào ô **Tìm theo tên hoặc email**. | Hiện **Không tìm thấy ai.** | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Quản trị thực nghiệm

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_STUDY_N01 | FE | Normal | Đọc kết quả theo vòng | 1. Mở **Thực nghiệm**.<br>2. Xem **Kết quả theo vòng**. | Thấy hai vòng cạnh nhau, có nhãn **Đạt** hoặc **Chưa đạt** | Cao |
| TC_STUDY_N02 | FE | Normal | Chọn vòng để kiểm công việc | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Đổi lựa chọn **Vòng**.<br>3. Kiểm tiêu đề **Từng việc**. | Tiêu đề và dữ liệu từng việc phản ánh vòng đang xem | Cao |
| TC_STUDY_N03 | FE | Normal | Tải CSV SUS | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Trong **Người tham gia**.<br>3. Bấm **CSV SUS**. | Trình duyệt nhận tệp CSV tương ứng. Có thể mở tệp để kiểm cột và dữ liệu mẫu | Cao |
| TC_STUDY_N04 | FE | Normal | Tìm người tham gia | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Nhập email của một người vào ô **Tìm theo tên hoặc email**. | Danh sách chỉ còn người đó. Tên gõ không dấu vẫn tìm được | Cao |
| TC_STUDY_N05 | FE | Normal | Xem góp ý của một người | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Đọc cột **Góp ý**.<br>3. Bấm **Xem thêm** ở góp ý dài. | Góp ý ngắn hiện đủ trong cột. Góp ý dài được rút gọn, bấm **Xem thêm** thì mở đủ tại chỗ, bấm **Thu gọn** thì gập lại | Trung bình |
| TC_STUDY_B01 | FE | Boundary | Chưa có người tham gia | 1. Mở **Thực nghiệm**. | Hiện **Chưa có ai tham gia.** | Trung bình |
| TC_STUDY_B02 | FE | Boundary | Phiếu thứ 11 sang trang 2 | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Bấm **Trang sau** dưới danh sách. | Trang 1 có 10 phiếu. Trang 2 có 1 phiếu, nút **Trang sau** bị khoá | Trung bình |
| TC_STUDY_B03 | FE | Boundary | Tìm không thấy ai | 1. Mở màn hình tại `/admin/usability` trên QA.<br>2. Nhập `không có ai` vào ô **Tìm theo tên hoặc email**. | Hiện **Không tìm thấy ai.** | Trung bình |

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
| Tìm người tham gia | Tìm người tham gia | TC_STUDY_N04 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |
| Xem góp ý của một người | Xem góp ý của một người | TC_STUDY_N05 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |
| Phiếu thứ 11 sang trang 2 | Phiếu thứ 11 sang trang 2 | TC_STUDY_B02 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |
| Tìm không thấy ai | Tìm không thấy ai | TC_STUDY_B03 | [SCRUM-209: Kịch bản thực nghiệm](../../../evidence/tc2-7-user-study/KICH_BAN_THUC_NGHIEM.md) — bổ sung theo quy trình thực nghiệm; SRS chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_STUDY_N01 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L62) · `test_tc_study_n01_every_round_stands_beside_the_others` | Khớp |
| TC_STUDY_N02 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L120) · `test_tc_study_n02_and_n03_select_round_then_download_its_people` | Khớp |
| TC_STUDY_N03 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L120) · `test_tc_study_n02_and_n03_select_round_then_download_its_people` | Khớp |
| TC_STUDY_N04 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L73) · `test_tc_study_n04_and_b03_a_person_is_found_by_email_or_the_list_says_nobody` | Khớp |
| TC_STUDY_N05 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L88) · `test_tc_study_n05_a_comment_is_read_in_its_row` | Khớp |
| TC_STUDY_B01 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L108) · `test_tc_study_b01_empty_study_shows_that_nobody_has_joined` | Khớp |
| TC_STUDY_B02 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L98) · `test_tc_study_b02_the_eleventh_form_is_on_the_second_page` | Khớp |
| TC_STUDY_B03 | [Playwright](../../../../tests/e2e/test_usability_e2e.py#L73) · `test_tc_study_n04_and_b03_a_person_is_found_by_email_or_the_list_says_nobody` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.2 · **Last Updated:** 2026-12-23 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 23/12/2026; self-test thủ công theo nhu cầu

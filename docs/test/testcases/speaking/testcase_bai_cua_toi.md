# Test Case Report — Bài của tôi — Lịch sử nộp

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Bài của tôi — Lịch sử nộp |
| Phạm vi test | `/my-responses` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Bài của tôi — Lịch sử nộp. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/student/results/MyResponses.tsx) |
| Tổng số test case | 10 |
| Breakdown | Normal: 7 · Abnormal: 1 · Boundary: 2 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Chuẩn bị một học viên mới chưa nộp bài và một học viên có ít nhất 11 bài đánh giá ở hai ngày khác nhau. Ghi trước tên đề và ngày của hai bài để đối chiếu.

---

## 2. Test Case Matrix

### 2.1. Bài của tôi — Lịch sử nộp

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_HISTORY_N01 | FE | Normal | Bài mới xuất hiện trong lịch sử | A vừa nộp bài cho đề thử QA | 1. Mở **Kết quả** → **Bài của tôi**, tìm đề vừa nộp. | Thấy bài đúng đề và thông tin nộp | Cao |
| TC_HISTORY_N02 | FE | Normal | Bắt đầu nộp bài từ lịch sử rỗng | A chưa từng nộp bài | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Bấm **Nộp bài đầu tiên**. | Mở màn chọn đề Nộp bài | Cao |
| TC_HISTORY_N03 | FE | Normal | Đi học trước từ lịch sử rỗng | A chưa từng nộp bài | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Bấm **Học theo lộ trình trước**. | Mở màn Lộ trình học | Cao |
| TC_HISTORY_N04 | FE | Normal | Mở đúng bài từ danh sách | A có hai bài đánh giá với tên đề khác nhau | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Bấm bài thứ hai rồi đối chiếu tên đề hoặc mã trên URL với bài đã chọn. | Mở báo cáo đúng bài đã chọn | Cao |
| TC_HISTORY_N05 | FE | Normal | Gom bài theo ngày | A có hai bài cùng một ngày và một bài ngày khác | 1. Mở danh sách và đọc tiêu đề nhóm ngày. | Hai bài cùng ngày ở chung nhóm, nhóm còn lại có bài của ngày khác | Cao |
| TC_HISTORY_N06 | FE | Normal | Lọc lịch sử theo khoảng có bài | A có bài trong và ngoài khoảng ngày đã biết | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Chọn khoảng ngày cần kiểm trong bộ lọc. | Chỉ còn bài thuộc khoảng đã chọn | Cao |
| TC_HISTORY_N07 | FE | Normal | Mỗi học viên chỉ thấy bài của mình | A và B là hai tài khoản QA; chỉ B có bài với đề thử | 1. Đăng nhập bằng A.<br>2. Mở **Bài của tôi**. | Danh sách của A không chứa bài thử của B | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_HISTORY_A01 | FE | Abnormal | Khoảng không có bài và quay về toàn bộ | A đã có bài nhưng không nộp trong ngày thử | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Lọc đúng ngày không có bài.<br>3. Bấm **Xem tất cả**. | Hiện **Không có bài nào trong khoảng này** rồi khôi phục danh sách toàn bộ | Trung bình |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_HISTORY_B01 | FE | Boundary | Lịch sử của tài khoản mới | A chưa từng nộp bài | 1. Mở **Bài của tôi**. | Hiện **Bạn chưa nộp bài nói nào** và nút **Nộp bài đầu tiên** | Trung bình |
| TC_HISTORY_B02 | FE | Boundary | Mười một bài được chia trang | A có đúng 11 bài đánh giá, chọn xem toàn bộ | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Đếm dòng trang đầu.<br>3. Bấm sang trang kế tiếp. | Trang đầu 10 bài, trang hai 1 bài khác | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Bài của tôi — Lịch sử nộp

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_HISTORY_N01 | FE | Normal | Bài mới xuất hiện trong lịch sử | 1. Mở **Kết quả** → **Bài của tôi**, tìm đề vừa nộp. | Thấy bài đúng đề và thông tin nộp | Cao |
| TC_HISTORY_B01 | FE | Boundary | Lịch sử của tài khoản mới | 1. Mở **Bài của tôi**. | Hiện **Bạn chưa nộp bài nói nào** và nút **Nộp bài đầu tiên** | Trung bình |
| TC_HISTORY_N02 | FE | Normal | Bắt đầu nộp bài từ lịch sử rỗng | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Bấm **Nộp bài đầu tiên**. | Mở màn chọn đề Nộp bài | Cao |
| TC_HISTORY_N03 | FE | Normal | Đi học trước từ lịch sử rỗng | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Bấm **Học theo lộ trình trước**. | Mở màn Lộ trình học | Cao |
| TC_HISTORY_N04 | FE | Normal | Mở đúng bài từ danh sách | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Bấm bài thứ hai rồi đối chiếu tên đề hoặc mã trên URL với bài đã chọn. | Mở báo cáo đúng bài đã chọn | Cao |
| TC_HISTORY_N05 | FE | Normal | Gom bài theo ngày | 1. Mở danh sách và đọc tiêu đề nhóm ngày. | Hai bài cùng ngày ở chung nhóm, nhóm còn lại có bài của ngày khác | Cao |
| TC_HISTORY_B02 | FE | Boundary | Mười một bài được chia trang | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Đếm dòng trang đầu.<br>3. Bấm sang trang kế tiếp. | Trang đầu 10 bài, trang hai 1 bài khác | Trung bình |
| TC_HISTORY_N06 | FE | Normal | Lọc lịch sử theo khoảng có bài | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Chọn khoảng ngày cần kiểm trong bộ lọc. | Chỉ còn bài thuộc khoảng đã chọn | Cao |
| TC_HISTORY_A01 | FE | Abnormal | Khoảng không có bài và quay về toàn bộ | 1. Mở màn hình tại `/my-responses` trên QA.<br>2. Lọc đúng ngày không có bài.<br>3. Bấm **Xem tất cả**. | Hiện **Không có bài nào trong khoảng này** rồi khôi phục danh sách toàn bộ | Trung bình |
| TC_HISTORY_N07 | FE | Normal | Mỗi học viên chỉ thấy bài của mình | 1. Đăng nhập bằng A.<br>2. Mở **Bài của tôi**. | Danh sách của A không chứa bài thử của B | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/student/results/MyResponses.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Bài mới xuất hiện trong lịch sử | Bài mới xuất hiện trong lịch sử | TC_HISTORY_N01 | [AC-04.1](../../../srs/SRS.md#L373) — AC liên quan |
| Lịch sử của tài khoản mới | Lịch sử của tài khoản mới | TC_HISTORY_B01 | [FR-04](../../../srs/SRS.md#L366), [UC-01](../../../srs/SRS.md#L1986) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Bắt đầu nộp bài từ lịch sử rỗng | Bắt đầu nộp bài từ lịch sử rỗng | TC_HISTORY_N02 | [FR-04](../../../srs/SRS.md#L366), [UC-01](../../../srs/SRS.md#L1986) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đi học trước từ lịch sử rỗng | Đi học trước từ lịch sử rỗng | TC_HISTORY_N03 | [FR-04](../../../srs/SRS.md#L366), [UC-01](../../../srs/SRS.md#L1986) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mở đúng bài từ danh sách | Mở đúng bài từ danh sách | TC_HISTORY_N04 | [FR-27](../../../srs/SRS.md#L696) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Gom bài theo ngày | Gom bài theo ngày | TC_HISTORY_N05 | [FR-04](../../../srs/SRS.md#L366), [UC-01](../../../srs/SRS.md#L1986) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mười một bài được chia trang | Mười một bài được chia trang | TC_HISTORY_B02 | [FR-04](../../../srs/SRS.md#L366), [UC-01](../../../srs/SRS.md#L1986) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Lọc lịch sử theo khoảng có bài | Lọc lịch sử theo khoảng có bài | TC_HISTORY_N06 | [FR-04](../../../srs/SRS.md#L366), [UC-01](../../../srs/SRS.md#L1986) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Khoảng không có bài và quay về toàn bộ | Khoảng không có bài và quay về toàn bộ | TC_HISTORY_A01 | [FR-04](../../../srs/SRS.md#L366), [UC-01](../../../srs/SRS.md#L1986) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Mỗi học viên chỉ thấy bài của mình | Mỗi học viên chỉ thấy bài của mình | TC_HISTORY_N07 | [AC-04.1](../../../srs/SRS.md#L373) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_HISTORY_N01 | [Playwright](../../../../tests/e2e/test_ui_e2e.py#L704) · `test_my_responses_lists_assessments_without_a_kind_filter` | Khớp |
| TC_HISTORY_B01 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L145) · `test_tc_history_b01_a_new_learner_sees_the_empty_history` | Khớp |
| TC_HISTORY_N02 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L159) · `test_empty_history_links_open_the_right_page` | Khớp |
| TC_HISTORY_N03 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L159) · `test_empty_history_links_open_the_right_page` | Khớp |
| TC_HISTORY_N04 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L166) · `test_tc_history_n04_a_history_row_opens_its_own_report` | Khớp |
| TC_HISTORY_N05 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L178) · `test_tc_history_n05_history_groups_the_submissions_by_day` | Khớp |
| TC_HISTORY_B02 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L192) · `test_tc_history_b02_an_eleventh_submission_goes_to_the_next_page` | Khớp |
| TC_HISTORY_N06 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L122) · `test_responses_come_ten_a_page_and_filter_by_day` | Khớp |
| TC_HISTORY_A01 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L205) · `test_tc_history_a01_empty_date_filter_can_be_cleared` | Khớp |
| TC_HISTORY_N07 | [Playwright](../../../../tests/e2e/test_scrum212_lists_e2e.py#L217) · `test_tc_history_n07_history_shows_only_the_signed_in_learners_rows` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

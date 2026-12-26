# Test Case Report — Đề đánh giá — Ngân hàng đề

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Đề đánh giá — Ngân hàng đề |
| Phạm vi test | `/teach/tasks` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Giảng viên quản lý đề theo band, nội dung, từ khóa và trạng thái sử dụng. Dữ liệu thay đổi ở đây là đề QA trong ngân hàng đề. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/teacher/tasks/TaskBank.tsx) |
| Tổng số test case | 10 |
| Breakdown | Normal: 7 · Abnormal: 1 · Boundary: 2 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng giảng viên QA có quyền sửa ngân hàng đề. Chỉ thêm hoặc sửa đề QA có tiền tố QA-2026. Cần hai band có đề, một đề đang dùng, một đề đã tắt và trên 25 đề cùng band cho ca phân trang.

---

## 2. Test Case Matrix

### 2.1. Đề đánh giá — Ngân hàng đề

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_TASK_N01 | FE | Normal | Đổi tab band | Có đề riêng trong A2 và B1 | 1. Đăng nhập giảng viên và mở **Đề đánh giá**.<br>2. Chọn tab **A2**, ghi nhận tên một đề hiển thị.<br>3. Chọn tab **B1** và kiểm tab đang chọn cùng danh sách đề. | Tab được chọn đổi đúng và danh sách hiển thị đề của band tương ứng | Cao |
| TC_TASK_N02 | FE | Normal | Tìm theo nội dung | Có đề QA-2026-City tại band đã chọn | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Nhập `QA-2026-City` vào ô tìm. | Thấy đề có cụm vừa nhập | Cao |
| TC_TASK_N03 | FE | Normal | Tìm theo từ khóa | Một đề cùng band có từ khóa `commute`, tên đề không chứa từ này | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Nhập `commute` vào ô tìm. | Đề vẫn xuất hiện theo từ khóa | Cao |
| TC_TASK_N04 | FE | Normal | Xem đề đã tắt | Có ít nhất một đề QA đã tắt trong band hiện tại | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Chọn **Đã tắt**.<br>3. Chọn **Đang dùng**. | Đề đã tắt xuất hiện ở lựa chọn đầu và biến mất ở lựa chọn sau | Cao |
| TC_TASK_N05 | FE | Normal | Tạo đề mới | Chọn band A2, dùng nội dung `QA-2026: Tell me about your morning.` | 1. Mở **Đề đánh giá**, chọn tab **A2** và bấm **Thêm đề**.<br>2. Nhập `QA-2026: Tell me about your morning.` ở ô **Đề bài**.<br>3. Nhập `morning, routine` ở ô **Từ khóa tiếng Anh**.<br>4. Bấm **Lưu đề** và tìm đề vừa tạo trong bảng. | Có thông báo **Đã thêm đề.** và đề xuất hiện ở band A2 | Cao |
| TC_TASK_N06 | FE | Normal | Sửa nội dung đề thử | Có đề QA đang dùng | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Bấm **Sửa**.<br>3. Đổi thêm hậu tố `revised`.<br>4. Bấm **Lưu đề**. | Hiện **Đã lưu đề.** và nội dung mới xuất hiện trong bảng | Cao |
| TC_TASK_N07 | FE | Normal | Tắt rồi bật lại đề | Có đề thử đang dùng | 1. Ở bộ lọc **Đang dùng**, tìm đúng đề QA.<br>2. Bấm **Tắt** tại dòng của đề.<br>3. Đổi bộ lọc sang **Đã tắt** rồi tìm lại đúng đề.<br>4. Bấm **Bật**, chuyển về **Đang dùng** và kiểm đề đã trở lại. | Có thông báo tương ứng; sau bật lại, đề trở về danh sách **Đang dùng** | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_TASK_A01 | FE | Abnormal | Tìm cụm không khớp đề | Đang ở band có đề | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Nhập `QA-KHONG-CO-7245`. | Hiện **Không có đề nào khớp tìm kiếm** | Trung bình |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_TASK_B01 | FE | Boundary | Đề 9 ký tự không lưu | Giảng viên QA có quyền thêm đề | 1. Mở **Đề đánh giá** và bấm **Thêm đề**.<br>2. Nhập `123456789` vào **Đề bài**.<br>3. Bấm **Lưu đề**. | Hiện **Đề bài cần ít nhất 10 ký tự.** Form còn mở và không thêm dòng mới. | Trung bình |
| TC_TASK_B02 | FE | Boundary | Đổi tìm kiếm từ trang hai | Band hiện tại có 26 đề; biết cụm khớp với một đề | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Sang trang thứ hai.<br>3. Nhập cụm tìm. | Quay về trang đầu của kết quả tìm và thấy đề khớp | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Đề đánh giá — Ngân hàng đề

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_TASK_N01 | FE | Normal | Đổi tab band | 1. Đăng nhập giảng viên và mở **Đề đánh giá**.<br>2. Chọn tab **A2**, ghi nhận tên một đề hiển thị.<br>3. Chọn tab **B1** và kiểm tab đang chọn cùng danh sách đề. | Tab được chọn đổi đúng và danh sách hiển thị đề của band tương ứng | Cao |
| TC_TASK_N02 | FE | Normal | Tìm theo nội dung | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Nhập `QA-2026-City` vào ô tìm. | Thấy đề có cụm vừa nhập | Cao |
| TC_TASK_N03 | FE | Normal | Tìm theo từ khóa | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Nhập `commute` vào ô tìm. | Đề vẫn xuất hiện theo từ khóa | Cao |
| TC_TASK_A01 | FE | Abnormal | Tìm cụm không khớp đề | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Nhập `QA-KHONG-CO-7245`. | Hiện **Không có đề nào khớp tìm kiếm** | Trung bình |
| TC_TASK_N04 | FE | Normal | Xem đề đã tắt | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Chọn **Đã tắt**.<br>3. Chọn **Đang dùng**. | Đề đã tắt xuất hiện ở lựa chọn đầu và biến mất ở lựa chọn sau | Cao |
| TC_TASK_N05 | FE | Normal | Tạo đề mới | 1. Mở **Đề đánh giá**, chọn tab **A2** và bấm **Thêm đề**.<br>2. Nhập `QA-2026: Tell me about your morning.` ở ô **Đề bài**.<br>3. Nhập `morning, routine` ở ô **Từ khóa tiếng Anh**.<br>4. Bấm **Lưu đề** và tìm đề vừa tạo trong bảng. | Có thông báo **Đã thêm đề.** và đề xuất hiện ở band A2 | Cao |
| TC_TASK_B01 | FE | Boundary | Đề 9 ký tự không lưu | 1. Mở **Đề đánh giá** và bấm **Thêm đề**.<br>2. Nhập `123456789` vào **Đề bài**.<br>3. Bấm **Lưu đề**. | Hiện **Đề bài cần ít nhất 10 ký tự.** Form còn mở và không thêm dòng mới. | Trung bình |
| TC_TASK_N06 | FE | Normal | Sửa nội dung đề thử | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Bấm **Sửa**.<br>3. Đổi thêm hậu tố `revised`.<br>4. Bấm **Lưu đề**. | Hiện **Đã lưu đề.** và nội dung mới xuất hiện trong bảng | Cao |
| TC_TASK_N07 | FE | Normal | Tắt rồi bật lại đề | 1. Ở bộ lọc **Đang dùng**, tìm đúng đề QA.<br>2. Bấm **Tắt** tại dòng của đề.<br>3. Đổi bộ lọc sang **Đã tắt** rồi tìm lại đúng đề.<br>4. Bấm **Bật**, chuyển về **Đang dùng** và kiểm đề đã trở lại. | Có thông báo tương ứng; sau bật lại, đề trở về danh sách **Đang dùng** | Cao |
| TC_TASK_B02 | FE | Boundary | Đổi tìm kiếm từ trang hai | 1. Mở màn hình tại `/teach/tasks` trên QA.<br>2. Sang trang thứ hai.<br>3. Nhập cụm tìm. | Quay về trang đầu của kết quả tìm và thấy đề khớp | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/teacher/tasks/TaskBank.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Đổi tab band | Đổi tab band | TC_TASK_N01 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tìm theo nội dung | Tìm theo nội dung | TC_TASK_N02 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tìm theo từ khóa | Tìm theo từ khóa | TC_TASK_N03 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tìm cụm không khớp đề | Tìm cụm không khớp đề | TC_TASK_A01 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Xem đề đã tắt | Xem đề đã tắt | TC_TASK_N04 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tạo đề mới | Tạo đề mới | TC_TASK_N05 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đề 9 ký tự không lưu | Đề 9 ký tự không lưu | TC_TASK_B01 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Sửa nội dung đề thử | Sửa nội dung đề thử | TC_TASK_N06 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Tắt rồi bật lại đề | Tắt rồi bật lại đề | TC_TASK_N07 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đổi tìm kiếm từ trang hai | Đổi tìm kiếm từ trang hai | TC_TASK_B02 | [UC-29](../../../srs/SRS.md#L2485) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_TASK_N01 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L118) · `test_tc_task_n01_switching_band_changes_the_prompts` | Khớp |
| TC_TASK_N02 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L136) · `test_task_bank_search_finds_the_prompt` | Khớp |
| TC_TASK_N03 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L136) · `test_task_bank_search_finds_the_prompt` | Khớp |
| TC_TASK_A01 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L151) · `test_tc_task_a01_unknown_search_shows_an_empty_bank` | Khớp |
| TC_TASK_N04 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L158) · `test_tc_task_n04_state_filter_finds_only_the_retired_prompt` | Khớp |
| TC_TASK_N05 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L174) · `test_tc_task_n05_saving_a_new_prompt_shows_it_in_the_selected_band` | Khớp |
| TC_TASK_B01 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L191) · `test_tc_task_b01_a_nine_character_prompt_stays_in_the_form` | Khớp |
| TC_TASK_N06 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L211) · `test_tc_task_n06_editing_the_prompt_updates_the_bank` | Khớp |
| TC_TASK_N07 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L228) · `test_tc_task_n07_turning_a_prompt_off_and_on_changes_its_status` | Khớp |
| TC_TASK_B02 | [Playwright](../../../../tests/e2e/test_teacher_e2e.py#L247) · `test_tc_task_b02_search_from_page_two_returns_to_the_first_page` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

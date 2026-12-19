# Test Case Report — Quản trị Đơn hàng

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Quản trị Đơn hàng |
| Phạm vi test | `/admin/orders` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Quản trị Đơn hàng. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. [Nguồn triển khai](../../../../frontend/src/admin/orders/OrdersTab.tsx) |
| Tổng số test case | 7 |
| Breakdown | Normal: 5 · Abnormal: 1 · Boundary: 1 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Dùng môi trường QA. Dùng quản trị viên QA và đơn mẫu. Ca phân trang cần 23 đơn của một nhóm người mua thử; không khởi tạo giao dịch tiền thật.

---

## 2. Test Case Matrix

### 2.1. Quản trị Đơn hàng

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_ORDERS_N01 | FE | Normal | Xem tóm tắt doanh thu | QA có đơn mẫu | 1. Mở **Đơn hàng**. | Thấy thẻ **Doanh thu**, bốn số liệu tóm tắt và danh sách đơn | Cao |
| TC_ORDERS_N02 | FE | Normal | Tìm bằng mã đơn | Biết mã của một đơn thử | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Nhập mã đơn bằng chữ thường. | Hiện đúng đơn tương ứng | Cao |
| TC_ORDERS_N03 | FE | Normal | Tìm theo người mua | Có đơn của hai người mua khác nhau | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Nhập tên hoặc định danh người mua QA đã biết. | Kết quả còn đơn của người mua khớp truy vấn | Cao |
| TC_ORDERS_N04 | FE | Normal | Giới hạn đơn theo hôm nay | Có đơn của hôm nay và ngày trước | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Chọn **Hôm nay**. | Bộ lọc được chọn và danh sách chỉ hiện đơn trong ngày | Cao |
| TC_ORDERS_N05 | FE | Normal | Mở thông tin cổng ghi nhận | Đơn thử đã có sự kiện thanh toán | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Bấm mã đơn để mở phần chi tiết. | Hiện mục tin từ cổng thanh toán của đúng đơn | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_ORDERS_A01 | FE | Abnormal | Không tìm thấy và bỏ lọc | Đã có đơn mẫu | 1. Đăng nhập quản trị và mở **Đơn hàng**.<br>2. Nhập `không-có-đơn-này` vào ô **Tìm theo mã đơn hoặc người mua**.<br>3. Kiểm thông báo trạng thái rỗng.<br>4. Bấm **Bỏ lọc**, kiểm ô tìm và danh sách đơn. | Báo **Không có đơn nào khớp.** rồi làm trống ô tìm và hiện lại đơn | Trung bình |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_ORDERS_B01 | FE | Boundary | Phân trang 23 đơn | Môi trường có đúng 23 đơn khớp truy vấn thử | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Tìm nhóm đơn.<br>3. Kiểm trang đầu.<br>4. Bấm **Trang sau**. | Trang đầu 20 đơn, trang sau 3 đơn và không còn trang kế tiếp | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Quản trị Đơn hàng

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_ORDERS_N01 | FE | Normal | Xem tóm tắt doanh thu | 1. Mở **Đơn hàng**. | Thấy thẻ **Doanh thu**, bốn số liệu tóm tắt và danh sách đơn | Cao |
| TC_ORDERS_N02 | FE | Normal | Tìm bằng mã đơn | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Nhập mã đơn bằng chữ thường. | Hiện đúng đơn tương ứng | Cao |
| TC_ORDERS_N03 | FE | Normal | Tìm theo người mua | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Nhập tên hoặc định danh người mua QA đã biết. | Kết quả còn đơn của người mua khớp truy vấn | Cao |
| TC_ORDERS_A01 | FE | Abnormal | Không tìm thấy và bỏ lọc | 1. Đăng nhập quản trị và mở **Đơn hàng**.<br>2. Nhập `không-có-đơn-này` vào ô **Tìm theo mã đơn hoặc người mua**.<br>3. Kiểm thông báo trạng thái rỗng.<br>4. Bấm **Bỏ lọc**, kiểm ô tìm và danh sách đơn. | Báo **Không có đơn nào khớp.** rồi làm trống ô tìm và hiện lại đơn | Trung bình |
| TC_ORDERS_B01 | FE | Boundary | Phân trang 23 đơn | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Tìm nhóm đơn.<br>3. Kiểm trang đầu.<br>4. Bấm **Trang sau**. | Trang đầu 20 đơn, trang sau 3 đơn và không còn trang kế tiếp | Trung bình |
| TC_ORDERS_N04 | FE | Normal | Giới hạn đơn theo hôm nay | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Chọn **Hôm nay**. | Bộ lọc được chọn và danh sách chỉ hiện đơn trong ngày | Cao |
| TC_ORDERS_N05 | FE | Normal | Mở thông tin cổng ghi nhận | 1. Mở màn hình tại `/admin/orders` trên QA.<br>2. Bấm mã đơn để mở phần chi tiết. | Hiện mục tin từ cổng thanh toán của đúng đơn | Cao |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

[Nguồn triển khai](../../../../frontend/src/admin/orders/OrdersTab.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Xem tóm tắt doanh thu | Xem tóm tắt doanh thu | TC_ORDERS_N01 | [AC-102.4](../../../srs/SRS.md#L1779), [UC-41](../../../srs/SRS.md#L2787) — AC liên quan |
| Tìm bằng mã đơn | Tìm bằng mã đơn | TC_ORDERS_N02 | [AC-102.7](../../../srs/SRS.md#L1780) — AC liên quan |
| Tìm theo người mua | Tìm theo người mua | TC_ORDERS_N03 | [AC-102.7](../../../srs/SRS.md#L1780) — AC liên quan |
| Không tìm thấy và bỏ lọc | Không tìm thấy và bỏ lọc | TC_ORDERS_A01 | [AC-102.7](../../../srs/SRS.md#L1780) — AC liên quan |
| Phân trang 23 đơn | Phân trang 23 đơn | TC_ORDERS_B01 | [AC-102.7](../../../srs/SRS.md#L1780) — AC liên quan |
| Giới hạn đơn theo hôm nay | Giới hạn đơn theo hôm nay | TC_ORDERS_N04 | [AC-102.7](../../../srs/SRS.md#L1780) — AC liên quan |
| Mở thông tin cổng ghi nhận | Mở thông tin cổng ghi nhận | TC_ORDERS_N05 | [AC-102.4](../../../srs/SRS.md#L1779), [UC-41](../../../srs/SRS.md#L2787) — AC liên quan |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_ORDERS_N01 | [E2E đơn hàng](../../../../tests/e2e/test_admin_e2e.py#L962) · `test_orders_filter_search_and_page` | Khớp |
| TC_ORDERS_N02 | [E2E đơn hàng](../../../../tests/e2e/test_admin_e2e.py#L962) · `test_orders_filter_search_and_page` | Khớp |
| TC_ORDERS_N03 | [E2E đơn hàng](../../../../tests/e2e/test_admin_e2e.py#L962) · `test_orders_filter_search_and_page` | Khớp |
| TC_ORDERS_A01 | [E2E đơn hàng](../../../../tests/e2e/test_admin_e2e.py#L962) · `test_orders_filter_search_and_page` | Khớp |
| TC_ORDERS_B01 | [E2E đơn hàng](../../../../tests/e2e/test_admin_e2e.py#L962) · `test_orders_filter_search_and_page` | Khớp |
| TC_ORDERS_N04 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L1032) · `test_todays_order_filter_and_the_selected_payment_timeline` | Khớp |
| TC_ORDERS_N05 | [Playwright](../../../../tests/e2e/test_admin_e2e.py#L1032) · `test_todays_order_filter_and_the_selected_payment_timeline` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

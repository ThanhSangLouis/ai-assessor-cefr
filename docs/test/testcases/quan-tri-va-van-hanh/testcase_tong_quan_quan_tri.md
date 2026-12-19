# Test Case Report — Tổng quan quản trị

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Tổng quan quản trị |
| Phạm vi test | `/admin và menu quản trị` · Giao diện QA |
| Phạm vi ảnh hưởng (PVAH) | Tổng quan quản trị. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 2 |
| Breakdown | Normal: 1 · Abnormal: 0 · Boundary: 1 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm các màn quản trị, cấu hình mà luồng học viên đọc lại, kiểm tra sẵn sàng, báo cáo uptime và thời gian phản hồi. Cảnh báo sự cố chỉ dùng GitHub CLI giả lập trong test.

Tạo một quản trị viên Q, một học viên A và một giảng viên G. Dùng môi trường QA có dữ liệu mẫu. Kiểm hiệu năng trên `live_server` với 20 người dùng đồng thời và 10 lượt mỗi đường dẫn. Dùng đồng hồ cố định cho ca uptime.

Tham chiếu [D115](../../plans/TEST_PLAN_D115.md) và [kế hoạch tổng](../../TEST_PLAN.md).

---

## 2. Test Case Matrix

### 2.1. Tổng quan quản trị

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_N01 | FE | Normal | Tổng quan tải các khối số liệu | Q đã đăng nhập; máy chủ thử có dữ liệu tài khoản, AI và đơn hàng | 1. Mở `/admin`.<br>2. Đợi các khối tải xong. | Hiện bốn ô số liệu và các khối tài khoản, AI, đơn hàng; mỗi khối tải không báo lỗi | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_B01 | FE | Boundary | Màn quản trị dùng được ở chiều rộng 375 px | Q có phiên hợp lệ, viewport 375 × 812 px | 1. Mở các vùng quản trị.<br>2. Mở menu rồi sang vùng đơn hàng. | Không cuộn ngang cả trang, điều khiển không tràn khung và menu mở đúng vùng | Trung bình |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

### 4.1. Tổng quan quản trị

Lấy điều kiện và dữ liệu theo mã ca ở mục 2. Các ca trong bảng này dùng cùng mã với Test Case Matrix.

| TC ID | Scope | Category | Test Case Name | Steps | Expected UI Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_N01 | FE | Normal | Tổng quan tải các khối số liệu | 1. Mở `/admin`.<br>2. Đợi các khối tải xong. | Hiện bốn ô số liệu và các khối tài khoản, AI, đơn hàng; mỗi khối tải không báo lỗi | Cao |
| TC_OP_B01 | FE | Boundary | Màn quản trị dùng được ở chiều rộng 375 px | 1. Mở các vùng quản trị.<br>2. Mở menu rồi sang vùng đơn hàng. | Không cuộn ngang cả trang, điều khiển không tràn khung và menu mở đúng vùng | Trung bình |

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Admin** [Điểm vào giao diện quản trị](../../../../frontend/src/admin/main.tsx)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Tổng quan tải các khối số liệu | Admin | TC_OP_N01 | [FR-52](../../../srs/SRS.md#L1036), [FR-36](../../../srs/SRS.md#L837), [UC-33](../../../srs/SRS.md#L2580) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Màn quản trị dùng được ở chiều rộng 375 px | Admin | TC_OP_B01 | [NFR-15](../../../srs/SRS.md#L2881) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_OP_N01 | [E2E](../../../../tests/e2e/test_admin_e2e.py#L1013) `test_overview_shows_figures_and_area_cards` | Khớp |
| TC_OP_B01 | [E2E](../../../../tests/e2e/test_admin_e2e.py#L1028) `test_the_admin_screen_fits_a_phone` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

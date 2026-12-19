# Test Case Report — Đo thời gian phản hồi

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Đo thời gian phản hồi |
| Phạm vi test | `NFR-02 · trang công khai và API học viên` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Đo thời gian phản hồi. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 2 |
| Breakdown | Normal: 0 · Abnormal: 0 · Boundary: 2 · Edge: 0 |

### Dữ liệu cần chuẩn bị

Kiểm các màn quản trị, cấu hình mà luồng học viên đọc lại, kiểm tra sẵn sàng, báo cáo uptime và thời gian phản hồi. Cảnh báo sự cố chỉ dùng GitHub CLI giả lập trong test.

Tạo một quản trị viên Q, một học viên A và một giảng viên G. Dùng môi trường QA có dữ liệu mẫu. Kiểm hiệu năng trên `live_server` với 20 người dùng đồng thời và 10 lượt mỗi đường dẫn. Dùng đồng hồ cố định cho ca uptime.

Tham chiếu [D115](../../plans/TEST_PLAN_D115.md) và [kế hoạch tổng](../../TEST_PLAN.md).

---

## 2. Test Case Matrix

### 2.1. Đo thời gian phản hồi

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_B03 | BE | Boundary | Độ trễ trang công khai trên 20 người dùng | Máy chủ thử đã làm nóng `/healthz` và `/login` | 1. Chạy 20 người dùng đồng thời, mỗi người gọi mỗi đường dẫn 10 lần; tính P95 trên mẫu đã đo. | 400 phản hồi HTTP 200 và P95 của mẫu gộp ≤ 300 ms | Cao |
| TC_OP_B04 | BE | Boundary | Độ trễ API học viên khi có phiên | Dùng phiên học viên hợp lệ; làm nóng `/api/v1/me` và `/api/v1/me/classes` | 1. Chạy 20 người dùng đồng thời, mỗi người gọi mỗi đường dẫn 10 lần với phiên thử; tính P95. | 400 phản hồi HTTP 200 và P95 của mẫu gộp ≤ 300 ms | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

Các tình huống lỗi và giá trị biên được mô tả ở mục 2.

---

## 6. Traceability Matrix

- **Perf** [Kịch bản đo NFR-02](../../../../tests/e2e/test_nonfunctional_latency.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Độ trễ trang công khai trên 20 người dùng | Perf | TC_OP_B03 | [NFR-02](../../../srs/SRS.md#L2868) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Độ trễ API học viên khi có phiên | Perf | TC_OP_B04 | [NFR-02](../../../srs/SRS.md#L2868) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_OP_B03 | [NFR-02](../../../../tests/e2e/test_nonfunctional_latency.py#L69) `test_the_p95_of_public_pages_stays_under_300_ms_with_20_users` | Khớp |
| TC_OP_B04 | [NFR-02](../../../../tests/e2e/test_nonfunctional_latency.py#L74) `test_the_p95_of_a_signed_in_student_api_stays_under_300_ms_with_20_users` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

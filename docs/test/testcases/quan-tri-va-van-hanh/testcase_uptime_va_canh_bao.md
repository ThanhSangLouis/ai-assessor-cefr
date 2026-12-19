# Test Case Report — Uptime và cảnh báo

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Uptime và cảnh báo |
| Phạm vi test | `Workflow giám sát · tác vụ nền` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Uptime và cảnh báo. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 4 |
| Breakdown | Normal: 2 · Abnormal: 0 · Boundary: 1 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm các màn quản trị, cấu hình mà luồng học viên đọc lại, kiểm tra sẵn sàng, báo cáo uptime và thời gian phản hồi. Cảnh báo sự cố chỉ dùng GitHub CLI giả lập trong test.

Tạo một quản trị viên Q, một học viên A và một giảng viên G. Dùng môi trường QA có dữ liệu mẫu. Kiểm hiệu năng trên `live_server` với 20 người dùng đồng thời và 10 lượt mỗi đường dẫn. Dùng đồng hồ cố định cho ca uptime.

Tham chiếu [D115](../../plans/TEST_PLAN_D115.md) và [kế hoạch tổng](../../TEST_PLAN.md).

---

## 2. Test Case Matrix

### 2.1. Uptime và cảnh báo

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_N04 | BE | Normal | Uptime lấy số lần kiểm tra hoàn tất | Tạo 5 bản ghi: 2 success, 1 failure, 1 cancelled và 1 đang chạy | 1. Tính uptime cho toàn bộ 5 bản ghi. | Mẫu số 3, số thành công 2; uptime bằng 2/3 và lưu một lượt thất bại | Trung bình |
| TC_OP_N05 | BE | Normal | Đóng cảnh báo khi hệ thống phục hồi | CLI giả có issue mở từ 07:00; thời điểm thử 09:00 | 1. Xử lý một lần đo `up`. | Issue mở được đóng và ghi thời gian gián đoạn 2 giờ | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_B02 | BE | Boundary | Kỳ không có dữ liệu không đưa ra uptime | Chỉ có bản ghi vào 27–28/11; lọc từ 01/12 | 1. Tính uptime với mốc bắt đầu 01/12. | Không có số uptime cho kỳ này | Trung bình |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_OP_E01 | BE | Edge | Hai lần lỗi liên tiếp dùng một cảnh báo | Không có issue mở trong CLI giả lập; hai lần đo liên tiếp trả `down` | 1. Xử lý lượt đầu, sau đó mô phỏng issue vừa mở khi xử lý lượt thứ hai. | Lượt đầu tạo một issue có liên kết run; lượt hai không tạo bản trùng | Cao |

---

## 3. API Test Cases

Phạm vi này chưa có ca HTTP chạy trực tiếp.

---

## 4. UI Test Cases

Phạm vi này kiểm API hoặc logic kỹ thuật; xem mục 2 và 3 để thực hiện.

---

## 5. Edge Cases & Special Scenarios

| TC ID | Scenario | Description | Expected Behavior | Priority |
| :--- | :--- | :--- | :--- | :--- |
| TC_OP_E01 | Hai lần lỗi liên tiếp dùng một cảnh báo | Không có issue mở trong CLI giả lập; hai lần đo liên tiếp trả `down` | Lượt đầu tạo một issue có liên kết run; lượt hai không tạo bản trùng | Cao |

---

## 6. Traceability Matrix

- **Uptime** [Kết quả uptime](../../../../tools/uptime_report.py)
- **Alert** [Xử lý cảnh báo sự cố](../../../../tools/uptime_alert.py)
- **Workflow** [Workflow kiểm tra uptime](../../../../.github/workflows/uptime.yml)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Uptime lấy số lần kiểm tra hoàn tất | Uptime | TC_OP_N04 | [NFR-11](../../../srs/SRS.md#L2877) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Kỳ không có dữ liệu không đưa ra uptime | Uptime | TC_OP_B02 | [NFR-11](../../../srs/SRS.md#L2877) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Hai lần lỗi liên tiếp dùng một cảnh báo | Alert, Workflow | TC_OP_E01 | [NFR-12](../../../srs/SRS.md#L2878) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |
| Đóng cảnh báo khi hệ thống phục hồi | Alert, Workflow | TC_OP_N05 | [NFR-12](../../../srs/SRS.md#L2878) — chi tiết hóa yêu cầu/luồng; chưa có AC riêng |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_OP_N04 | [Uptime](../../../../tests/test_uptime_report.py#L34) `test_uptime_counts_finished_checks_only` | Khớp |
| TC_OP_B02 | [Uptime](../../../../tests/test_uptime_report.py#L48) `test_since_drops_older_runs_and_empty_period_has_no_uptime` | Khớp |
| TC_OP_E01 | [Cảnh báo](../../../../tests/test_uptime_alert_unit.py#L61) `test_a_first_failure_opens_a_labelled_issue_linking_the_run`, `test_a_second_failure_does_not_open_another_issue` | Khớp |
| TC_OP_N05 | [Cảnh báo](../../../../tests/test_uptime_alert_unit.py#L76) `test_recovery_closes_the_oldest_open_alert_with_the_downtime` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

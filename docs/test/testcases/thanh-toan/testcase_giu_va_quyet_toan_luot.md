# Test Case Report — Giữ và quyết toán lượt

**Author:** Codex · **Date:** 2026-12-18 · **Version:** 1.1 · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

[Mục lục theo màn hình](../README.md) · [Hướng dẫn self-test](../../SELF_TEST.md) · [Ca giao diện](#4-ui-test-cases) · [Ca API](#3-api-test-cases)

---

## 1. Tổng quan (Overview)

| Thông tin | Chi tiết |
| :--- | :--- |
| Task / Feature | TC2.5 — Giữ và quyết toán lượt |
| Phạm vi test | `Sổ lượt · sau khi nộp và xử lý bài` · API/Postman hoặc môi trường kiểm thử kỹ thuật |
| Phạm vi ảnh hưởng (PVAH) | Giữ và quyết toán lượt. Ca cấp giao diện, API hoặc xử lý nền được xác định theo Scope ở mục 2. |
| Nguồn code | `wt-dev` trên nền `f68a01e5`. Xem vị trí triển khai trong mục 6. |
| Tổng số test case | 6 |
| Breakdown | Normal: 2 · Abnormal: 2 · Boundary: 1 · Edge: 1 |

### Dữ liệu cần chuẩn bị

Kiểm giữ và quyết toán lượt, tạo đơn và ghi nhận thanh toán. Các tình huống payOS dùng transport giả và fixture trong repo. Giá, gói và số dư trong ca là dữ liệu thử.

Tạo tài khoản A với sổ lượt riêng mỗi ca. Nhóm sổ dùng đơn vị nguyên của fixture: 1.000 tương ứng một lượt. Nhóm thanh toán dùng gói 10 lượt của `tests/test_d095_payos.py`, số dư đầu 0 và cổng payOS giả.

Tham chiếu [D049](../../plans/TEST_PLAN_D049.md), [D095](../../plans/TEST_PLAN_D095.md), [D098](../../plans/TEST_PLAN_D098.md) và [D099](../../plans/TEST_PLAN_D099.md).

---

## 2. Test Case Matrix

### 2.1. Giữ và quyết toán lượt

**Scope** FE là giao diện, BE là API hoặc xử lý máy chủ, Cross là ca đi qua nhiều lớp. Kiểm tra cột **Precondition** trước khi làm theo **Test Steps**.

#### Normal Cases (Luồng chính)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_N01 | BE | Normal | Dùng lượt miễn phí trước lượt mua | A còn 3 lượt miễn phí và 5 lượt mua | 1. Giữ 4 lượt cho bài r1.<br>2. Đọc sổ. | Giữ 3 lượt miễn phí và 1 lượt mua; còn 4 lượt mua | Cao |
| TC_BL_N02 | BE | Normal | Quyết toán số lượt đã dùng | A còn 3 lượt miễn phí và 5 lượt mua; đã giữ 5 lượt cho r1 | 1. Trả kết quả với mức dùng 2 lượt rồi đối chiếu số dư. | Thu 2 lượt, hoàn 3 lượt giữ dư; ví mua trở về 5 và miễn phí còn 1 | Cao |

#### Abnormal Cases (Luồng lỗi)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_A01 | BE | Abnormal | Giữ quá số dư bị từ chối | A còn 3 lượt miễn phí và 0,5 lượt mua | 1. Yêu cầu giữ 5 lượt cho r1.<br>2. Đọc lại số dư và giao dịch. | Không tạo giao dịch; số dư vẫn 3 lượt miễn phí và 0,5 lượt mua | Cao |
| TC_BL_A02 | BE | Abnormal | Không có kết quả thì hoàn lượt giữ | Giữ 1 trong 3 lượt miễn phí cho r1 | 1. Quyết toán r1 với kết quả xử lý thất bại. | Giao dịch chuyển sang đã giải phóng, thu 0 và khôi phục 3 lượt miễn phí | Cao |

#### Boundary Cases (Giá trị biên)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_B01 | BE | Boundary | Nhiều yêu cầu không làm âm số dư | A có tổng 5 lượt; chuẩn bị 12 khóa bài khác nhau | 1. Gửi đồng thời 12 yêu cầu giữ, mỗi yêu cầu 1 lượt. | Tối đa 5 lần giữ thành công, số dư không âm | Cao |

#### Edge Cases (Tình huống đặc biệt)

| TC ID | Scope | Category | Test Case Name | Precondition | Test Steps | Expected Result | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC_BL_E01 | BE | Edge | Giữ cùng một mã bài chỉ một lần | A còn 3 lượt miễn phí | 1. Gửi hai yêu cầu giữ cùng khóa r1, mỗi yêu cầu 1 lượt. | Cùng mã giao dịch; số dư còn 2 lượt miễn phí | Cao |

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
| TC_BL_E01 | Giữ cùng một mã bài chỉ một lần | A còn 3 lượt miễn phí | Cùng mã giao dịch; số dư còn 2 lượt miễn phí | Cao |

---

## 6. Traceability Matrix

- **Ledger** [Sổ lượt](../../../../src/aicefr/storage/metering_repository.py)
- **Meter** [API lượt](../../../../src/aicefr/services/core/metering/metering_api.py)

| Behavior / Rule | Code Reference | Test Case IDs | SRS / AC liên quan |
| :--- | :--- | :--- | :--- |
| Dùng lượt miễn phí trước lượt mua | Ledger | TC_BL_N01 | [AC-85.2](../../../srs/SRS.md#L1549) — SRS dẫn tên test |
| Giữ quá số dư bị từ chối | Ledger | TC_BL_A01 | [AC-85.3](../../../srs/SRS.md#L1550) — SRS dẫn tên test |
| Quyết toán số lượt đã dùng | Ledger, Meter | TC_BL_N02 | [AC-85.5](../../../srs/SRS.md#L1552) — SRS dẫn tên test |
| Không có kết quả thì hoàn lượt giữ | Ledger | TC_BL_A02 | [AC-85.6](../../../srs/SRS.md#L1553) — AC liên quan |
| Giữ cùng một mã bài chỉ một lần | Ledger | TC_BL_E01 | [AC-85.4](../../../srs/SRS.md#L1551) — SRS dẫn tên test |
| Nhiều yêu cầu không làm âm số dư | Ledger | TC_BL_B01 | [AC-85.7](../../../srs/SRS.md#L1554) — SRS dẫn tên test |

### Đối chiếu với test tự động

Mức đối chiếu dựa trên mã test hiện có. Kết quả thực thi ghi riêng ở mục 7.

| TC ID | Test hiện có | Đối chiếu |
| :--- | :--- | :--- |
| TC_BL_N01 | [Sổ lượt](../../../../tests/test_metering.py#L43) `test_free_runs_are_used_before_the_wallet` | Khớp |
| TC_BL_A01 | [Sổ lượt](../../../../tests/test_metering.py#L50) `test_a_hold_beyond_free_and_wallet_is_refused_and_takes_nothing` | Khớp |
| TC_BL_N02 | [Sổ lượt](../../../../tests/test_metering.py#L66) `test_a_result_charges_what_was_used_and_returns_the_rest` | Khớp |
| TC_BL_A02 | [Sổ lượt](../../../../tests/test_metering.py#L75) `test_no_result_releases_everything` | Khớp |
| TC_BL_E01 | [Sổ lượt](../../../../tests/test_metering.py#L59) `test_holding_the_same_key_twice_takes_once` | Khớp |
| TC_BL_B01 | [Sổ lượt](../../../../tests/test_metering.py#L105) `test_concurrent_holds_never_overdraw` | Khớp |

---

## 7. Execution Tracking

| TC ID | Lượt | Test Result | ID bug | Test Date | Tester | Device/Browser | Comment |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Các ca trong file | 1 | Chưa chạy | — | — | — | — | Ghi OK / NG / NA và kết quả thực tế sau khi tự kiểm. Các lượt sau ghi thêm dòng theo từng mã. |

**Document Version:** 1.1 · **Last Updated:** 2026-12-18 · **Author:** Codex · **Status:** Đã đối chiếu và chạy bộ tự động cục bộ ngày 18/12/2026; self-test thủ công theo nhu cầu

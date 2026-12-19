# TC2.5 — Kiểm thử phần mềm

**Nguồn tiêu chí:** rubric PDF tại `docs/evidence/Rubric_Do_An_Mon_Hoc_CNPM_sinhvien.docx.pdf`.
**Trạng thái:** cập nhật 12/12/2026 (SCRUM-210, PR [#230](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/230)). Có kế hoạch tổng, test case theo tính năng kèm ca lỗi, mã test chạy trong CI, độ phủ, danh sách defect. Chờ GVHD xác nhận.

## Kiểm tra lại ngày 19/12/2026 (SCRUM-230)

Bộ 198 testcase được liên kết tới SRS trong 41 file. Có 36 ca liên kết AC trực tiếp, 71 ca liên quan AC, 87 ca truy vết FR/UC/NFR chưa có AC riêng và 4 ca theo giao thức thực nghiệm SCRUM-209. Cả 198 ca có ánh xạ test tự động. Lượt chạy cục bộ ngày 19/12 trên `a9d1190f` gồm danh sách pytest TC2.5 và bốn nhóm truy vết, kết quả **270 passed** trong 463,97 giây.

Lượt [CI đầu tiên](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50431396991) đã hoàn thành coverage **93,07% (15.631/16.794 dòng)**, toàn bộ sáu nhóm MongoDB/Redis, unit, Chromium và frontend đều đạt. Hai ca Firefox thất bại do kiểm thử điều hướng khi module React còn tải và thao tác phát audio trước khi player ổn định. Bản sửa `a92980d8` đồng bộ thao tác tải trang và sử dụng nút phát/tạm dừng trên giao diện. Hai ca chạy lại cục bộ Firefox đều đạt (2 passed). [PR #263](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/263) và [CI đầy đủ trên bản sửa](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50432397712) ghi nhận lần kiểm mới.

Lượt [CI #806](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171) trên `f206aaddff7eb92f2364f527e1c3b405b469225e` hoàn tất **21/21 job success**, sau khi bổ sung audio sink cho Firefox ở [PR #264](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/264). Tổng **3,937 passed, 0 failed, 188 skipped** theo lượt chạy, tỷ lệ pass 100%. Coverage **93,07% (15.631/16.794 dòng)**; package cốt lõi thấp nhất audio 72,29%. [Ảnh giao diện CI](ci-2026-12-19-summary.svg), [trích log dạng SVG](test-ci-806.svg), [log gốc trích xuất](ci-2026-12-19-excerpts.txt), [bảng coverage và test](coverage-ci-806-summary.json).

| Job | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| [Unit](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380212) | 993 | 0 | 25 |
| [Tích hợp 1/6](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380440) | 380 | 0 | 27 |
| [Tích hợp 2/6](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380407) | 344 | 0 | 28 |
| [Tích hợp 3/6](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380313) | 366 | 0 | 25 |
| [Tích hợp 4/6](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380257) | 383 | 0 | 26 |
| [Tích hợp 5/6](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380458) | 381 | 0 | 29 |
| [Tích hợp 6/6](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380337) | 366 | 0 | 26 |
| [Chromium 1/2](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380288) | 88 | 0 | 0 |
| [Chromium 2/2](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380358) | 110 | 0 | 0 |
| [Firefox 1/2](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380231) | 86 | 0 | 1 |
| [Firefox 2/2](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380471) | 108 | 0 | 1 |
| [Vitest](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171/job/155612380353) | 332 | 0 | 0 |
| **Tổng lượt chạy** | **3,937** | **0** | **188** |

## Hồ sơ cần có

Test plan, test case, test code, kết quả chạy, coverage, defect log và trạng thái sửa.

[Bộ 198 testcase theo màn hình và luồng](../../test/testcases/README.md) (41 file chi tiết) đã đối chiếu khớp **198/198 (100%)** với **158 hàm test** (`174` pytest items trong [pytest-tc25.txt](../../test/testcases/pytest-tc25.txt)); chạy cục bộ ngày 18/12/2026 trên MongoDB 7 và Playwright Chromium đạt **174 passed**, cùng **95 passed** cho các test truy vết. [Log nguyên văn từ lượt chạy Antigravity ngày 18/12](tc25-local-run-2026-12-18.txt).

## Độ phủ mô-đun cốt lõi (CI #783, 15/12/2026)

Phạm vi cốt lõi của hệ thống đánh giá nói được chọn theo luồng SRS: tiếp nhận và xử lý âm thanh, nhận dạng, trích đặc trưng, chấm điểm và quy band, sinh báo cáo và điều phối đánh giá. Số liệu lấy từ artifact [bao-cao-do-phu của CI #783](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875#artifacts) (`coverage.xml`, coverage.py 7.18.0). Tính theo số dòng thực thi trên số dòng có thể thực thi.

| Package | Dòng đã phủ | Tổng dòng | Độ phủ |
| --- | ---: | ---: | ---: |
| `audio` | 120 | 166 | 72,29% |
| `qc` | 103 | 105 | 98,10% |
| `asr` | 244 | 278 | 87,77% |
| `features` | 108 | 110 | 98,18% |
| `scoring` | 577 | 626 | 92,17% |
| `report` | 360 | 368 | 97,83% |
| `services/core/assessment` | 1.686 | 1.792 | 94,08% |
| `pipeline.py` | 137 | 149 | 91,95% |
| `services/speech/worker.py` | 129 | 141 | 91,49% |
| Toàn phạm vi Python của artifact | 15.627 | 16.787 | 93,09% |

Cả bảy package và hai tệp điều phối trực tiếp trong phạm vi đánh giá đều đạt 70%. Bốn phân hệ core còn lại (billing, identity, learning, metering) đạt từ 89,75% đến 93,41%. Bản đo thuộc cây mã phát hành `cdddb442` (trùng tree của `f68a01e5`). Bộ test mới trên worktree cần đo lại coverage qua CI chính thức.

## Kết quả CI #783 — đối chiếu toàn bộ ma trận

| Job kiểm thử | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Python unit | 985 | 0 | 25 |
| Tích hợp MongoDB/Redis phần 1/6 | 377 | 0 | 27 |
| Tích hợp MongoDB/Redis phần 2/6 | 340 | 0 | 28 |
| Tích hợp MongoDB/Redis phần 3/6 | 365 | 0 | 25 |
| Tích hợp MongoDB/Redis phần 4/6 | 379 | 0 | 26 |
| Tích hợp MongoDB/Redis phần 5/6 | 378 | 0 | 29 |
| Tích hợp MongoDB/Redis phần 6/6 | 364 | 0 | 26 |
| Chromium phần 1/2 | 53 | 0 | 0 |
| Chromium phần 2/2 | 79 | 0 | 0 |
| Firefox phần 1/2 | 51 | 0 | 1 |
| Firefox phần 2/2 | 77 | 0 | 1 |
| Frontend Vitest | 325 | 0 | 0 |
| Tổng lượt chạy | 3.773 | 0 | 188 |

Nguồn [log đầy đủ GitHub Actions #783](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875), đọc qua API GitHub ngày 19/12. Cả 21/21 job thành công. Tỷ lệ pass = passed / (passed + failed) = 100%; 188 skipped báo riêng. Tổng là lượt chạy theo job và môi trường, bao gồm unit chạy lại trong ma trận tích hợp và cùng hành vi E2E chạy ở hai trình duyệt. Tầng phi chức năng NFR-02 thuộc suite kiểm thử máy chủ thực, được liên kết trong TS-09.

### Ảnh minh chứng CI ngày 15/12

Ảnh do Thắng chụp từ giao diện GitHub Actions và gửi ngày 19/12/2026; cắt vùng thừa và khoanh đỏ dòng kết quả. Các ảnh giữ nguyên số liệu log của từng job trong lượt #783.

| Minh chứng | Ảnh | Nguồn |
| --- | --- | --- |
| Coverage tổng 93% trên giao diện (artifact XML: 93,09%) | [Coverage SVG](coverage-ci-783.svg) | [Job hợp nhất coverage](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875/job/152626465213) |
| Unit: 985 passed, 25 skipped | [Unit SVG](unit-ci-783.svg) | [Job unit](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875/job/152621618352) |
| Tích hợp/API phần 1/6: 377 passed, 27 skipped (coverage riêng phần 1 là 76%) | [Integration SVG](integration-ci-783.svg) | [Job MongoDB/Redis phần 1](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875/job/152621618572) |
| E2E và phi chức năng Chromium phần 2/2: 79 passed | [E2E SVG](e2e-ci-783.svg) | [Job Playwright](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875/job/152621618424) |

## Minh chứng hiện có

| Mã | Minh chứng | Nội dung |
| --- | --- | --- |
| TS-01 | [Kế hoạch kiểm thử tổng](../../test/TEST_PLAN.md) | Mục tiêu, phạm vi, 7 tầng, môi trường, tiêu chí vào/ra, rủi ro |
| TS-02 | [Cấu trúc hồ sơ kiểm thử](../../test/README.md) | 31 kế hoạch theo đợt trong `docs/test/plans/`, cùng bộ testcase theo màn hình trong `docs/test/testcases/` |
| TS-03 | Mã test `tests/` (124 tệp, 15 tệp E2E) | 1.901 test: 428 unit, 407 tích hợp có marker, khoảng 1.000 test API qua `TestClient`, 61 E2E Playwright |
| TS-04 | Kết quả CI `main` `2dfa4fc`, 26/11/2026 ([run 45749465088](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/45749465088)) | 1.802 passed, 49 skipped (E2E, runner không có trình duyệt). Trên MongoDB 7 + Redis 7 thật: 1.814 passed, 37 skipped |
| TS-05 | Độ phủ | **93,09%** (15.627/16.787 dòng) tại CI #783, xem bảng package phía trên. Mốc 26/11 là 91,07%. |
| TS-06 | [Danh sách defect](../../test/DEFECTS.md) | DF-31/32 đã phát hành; 0 lỗi mức Cao đang mở theo thang dự án. DF-33 mức Trung bình đã sửa cục bộ, chờ PR; hai giới hạn mô hình được ghi trong mục 2. |
| TS-08 | Bốn tầng theo marker (`tests/conftest.py` dừng lượt chạy khi một test thiếu tầng hoặc có hai tầng) | Đếm bằng `pytest --collect-only -m <tầng>` ngày 12/12: unit **1.019**, integration **1.071** (gồm API qua `TestClient`), e2e **115** (Playwright, máy chủ thật), phi chức năng **3** |
| TS-09 | [Tầng phi chức năng](../../../tests/e2e/test_nonfunctional_latency.py) (NFR-02) | 20 người dùng đồng thời trên máy chủ uvicorn thật, P95 ≤ 300 ms và mọi request trả 200. Trên máy 12/12: P95 23 ms (trang công khai), 28 ms (API học viên). Chạy trong job E2E của CI |
| TS-10 | [Danh mục nợ kỹ thuật](../../plan/NO_KY_THUAT.md) | Giới hạn của tầng phi chức năng (CSDL gần trống, chưa chạy locust 5 phút) ghi ở TD-08 |
| TS-07 | Test cho bản lưu API và đo uptime | `tests/test_openapi_export.py`, `tests/test_uptime_report.py` (28/11) |

## Còn thiếu / giới hạn

- Chưa có WER chuẩn hay kiểm định CEFR trên người học Việt Nam. Độ chính xác mô hình báo ở chương thực nghiệm, không phải ở đây.
- E2E chạy trên CI từ SCRUM-201 (Chromium cài trong job), chia 2 runner từ SCRUM-210. Hai test phụ thuộc thứ tự chạy trong module lộ ra khi chia và đã sửa (`test_the_list_filters_sorts_and_downloads`, `test_a_visitor_signs_up_and_a_forgotten_password_names_whom_to_ask`).
- Tầng phi chức năng mới đo thời gian phản hồi; chưa có test tải dài và test trên CSDL 1.000 bài như SRS ghi (TD-08).

## Lịch sử (W3, 10/2026)

| Evidence | Phạm vi | Trạng thái |
| --- | --- | --- |
| [W3 Test Plan](../../sdd/features/w3-local-integration/04-test-plan.md) | W3-TEST-001–008 map W3-AC-001–005 | Tests phải đối chiếu final source |
| [W3 Review](../../sdd/features/w3-local-integration/reviews/review-01.md) | Defect findings/corrections và test quality | Codex actual diff review |
| [W3 Evidence Manifest](../../sdd/features/w3-local-integration/evidence/evidence-manifest.md) | Regression/coverage/browser/persistence output | Số liệu dùng đúng revision trong từng report |
| [Real ASR/VAD smoke](../../sdd/features/w3-local-integration/evidence/real-speech-smoke.md) | Hai audio local, actual engine/features | WAV PASS; MP3 codec warnings được ghi; WER/accuracy NOT_MEASURED |

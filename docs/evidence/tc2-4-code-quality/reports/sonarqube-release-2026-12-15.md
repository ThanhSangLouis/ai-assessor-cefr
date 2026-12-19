# TC2.4 — Báo cáo SonarQube bản phát hành 15/12/2026

Lượt phân tích cục bộ hoàn tất ngày 15/12/2026 bằng **SonarQube Community Build 26.12.0.136340** và **SonarScanner CLI 8.5.0.16571**. Mã được quét lấy từ commit phát hành [`cdddb442`](https://github.com/ThanhSangLouis/ai-assessor-cefr/commit/cdddb4421d2be08cb152e01c7d335fbbe495fd24), có cùng cây mã với đầu nhánh `dev` `f68a01e5` dùng cho PR [#256](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/256).

## Phạm vi

- Quét snapshot toàn dự án từ gốc repo, gồm Python trong `src/aicefr`, React/TypeScript trong `frontend`, JavaScript và CSS tĩnh, script, công cụ phát triển, mã benchmark, cấu hình triển khai, Dockerfile và workflow CI mà analyzer hỗ trợ. Thư mục `tests` và các tệp kiểm thử frontend được phân loại là mã kiểm thử.
- Loại khỏi lượt phân tích `docs/`, bundle sinh trong `src/aicefr/api/static/app/`, tệp khai báo API sinh tự động `frontend/src/api/schema.d.ts`, thư mục `node_modules`, `dist` và file cấu hình riêng cho lượt quét.
- SonarScanner lập chỉ mục **1.121 tệp**. Kết quả tổng hợp của SonarQube ghi **446 tệp mã nguồn**, **81.650 dòng mã** và tỷ lệ dòng trùng **0,1 %** theo cách đo của SonarQube.
- Lượt này không nhập báo cáo coverage và bỏ qua phân tích phụ thuộc. Scanner báo cảnh báo khi tô sáng vị trí trên một số dòng CSS, sau đó vẫn gửi báo cáo thành công. Kết quả quét secret trong lịch sử Git dùng [Gitleaks](../README.md#đối-chiếu-bản-phát-hành-ngày-15122026).

## Kết quả theo mức độ của rubric

SonarQube đã xử lý báo cáo thành công. Các số dưới đây lấy từ chỉ số và danh sách issue còn mở theo mức độ gốc của rule (`BLOCKER`, `CRITICAL`, `MAJOR`, `MINOR`, `INFO`) để đối chiếu với cách gọi trong rubric.

| Mức độ | Số issue |
| --- | ---: |
| Blocker | 5 |
| Critical | 13 |
| Major | 46 |
| Minor | 8 |
| Info | 0 |
| **Tổng** | **72** |

Mục TC2.4 đặt mục tiêu mức 5 là **0 Blocker/Critical**. Bản phát hành này có **18 issue** ở hai mức đó. Trong số 18 issue, 5 được SonarQube xếp vào khả năng bảo trì, 5 vào lỗi độ tin cậy và 8 vào lỗi bảo mật. Tám cảnh báo bảo mật nằm trong script QA hoặc công cụ smoke test. Quality Gate mặc định của lượt quét trả về `OK`. Chỉ số rubric vẫn tính theo tổng 18 issue trên toàn phạm vi đã quét.

## Danh sách Blocker và Critical

Vị trí dưới đây theo commit phát hành. Đây là kết quả ban đầu của công cụ, chưa có quyết định xác nhận, đóng hoặc sửa từng issue.

| Mức độ | Rule | Vị trí |
| --- | --- | --- |
| Blocker | `python:S3516` | `src/aicefr/accounts_cli.py:104` |
| Blocker | `python:S3516` | `src/aicefr/maintenance_cli.py:70` |
| Blocker | `python:S3516` | `tools/compare_asr.py:48` |
| Blocker | `python:S3516` | `tools/refusal_benchmark.py:177` |
| Blocker | `python:S3516` | `tools/repeatability_bench.py:122` |
| Critical | `css:S4657` | `src/aicefr/api/static/report_stage.css:122` |
| Critical | `docker:S7030` | `Dockerfile:75` |
| Critical | `python:S4830` | `tools/compose_smoke.py:144` |
| Critical | `python:S5443` | `scripts/qa/w3_app_browser.py:486` |
| Critical | `python:S5443` | `tools/audit_adventure_display.py:12` |
| Critical | `python:S5443` | `tools/check_adventure_browser.py:20` |
| Critical | `python:S5443` | `tools/check_adventure_worlds.py:18` |
| Critical | `python:S5443` | `tools/check_forest_day_night.py:14` |
| Critical | `python:S5443` | `tools/check_student_navigation.py:10` |
| Critical | `python:S5527` | `tools/compose_smoke.py:142` |
| Critical | `typescript:S2871` | `frontend/src/teacher/queue/Calendar.tsx:28` |
| Critical | `typescript:S2871` | `frontend/src/teacher/queue/Calendar.tsx:158` |
| Critical | `typescript:S2871` | `frontend/src/teacher/queue/rules.ts:116` |

## Cách sử dụng trong báo cáo tổng

> Nhóm chạy SonarQube Community Build trên bản phát hành ngày 15/12/2026 tại commit `cdddb442`. Lượt phân tích gồm mã backend, frontend, script hỗ trợ và cấu hình mà công cụ hỗ trợ, với mã kiểm thử được phân loại riêng. SonarQube ghi nhận 5 issue Blocker và 13 issue Critical còn mở. Các issue này là điểm cần xử lý khi đối chiếu mục tiêu 0 Blocker/Critical của TC2.4.

CodeQL được đưa vào CI ngày 02/11 ([D087, PR #113](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/113)) và gỡ ngày 13/12 ([SCRUM-218, PR #242](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/242)). Luật bảo mật `S` của Ruff bắt đầu chạy từ 14/12 ([SCRUM-222](https://github.com/ThanhSangLouis/ai-assessor-cefr/commit/6c240743)). Lượt SonarQube ngày 15/12 là phép đo trên ảnh chụp bản phát hành. Số liệu kiểm tra trước đó vẫn có giá trị trong phạm vi công cụ và thời điểm của từng lượt.

## Quét lại bản sửa cục bộ ngày 15/12/2026

Sau khi sửa các vị trí trong bảng, nhóm kiểm tra toàn dự án lần nữa bằng cùng phiên bản SonarQube, quality profile và phạm vi quét. Bản sửa nằm trong worktree `wt-dev`, dựa trên `f68a01e5`, chưa có commit hay PR. SonarQube hiển thị revision nền `cdddb442` và phiên bản phân tích `cdddb442-working-tree` cho bản sửa.

| Chỉ số | Bản phát hành `cdddb442` | Bản sửa cục bộ |
| --- | ---: | ---: |
| Blocker còn mở | 5 | **0** |
| Critical còn mở | 13 | **0** |
| Major / Minor | 46 / 8 | 45 / 8 |
| Tổng issue còn mở | 72 | 53 |
| Số tệp được lập chỉ mục | 1.121 | 1.122 |

Các thay đổi gồm gom đường kết thúc của CLI, khai báo thứ tự sắp xếp chuỗi, bỏ thuộc tính CSS bị ghi đè, khởi động container bằng lệnh dạng exec, tạo thư mục tạm riêng cho QA và dùng tệp CA để kiểm tra HTTPS. Lượt quét lại giữ nguyên các rule và không dùng ngoại lệ SonarQube để ẩn issue.

Kiểm chứng bản sửa: Ruff và kiểm tra định dạng đạt, 43 kiểm thử Python đạt, kiểm kiểu và lint frontend đạt, 10 kiểm thử hàng đợi đạt, build Vite thành công và Dockerfile qua `docker build --check`. Kiểm tra HTTPS cục bộ xác nhận client chấp nhận CA được chỉ định và vẫn từ chối CA không được tin cậy hoặc tên máy chủ sai.

**Hình. SonarQube sau khi sửa cục bộ.** Khung đỏ đánh dấu hai dòng Blocker và Critical, đều có 0 issue còn mở.

![Giao diện SonarQube sau khi sửa: 0 Blocker và 0 Critical được khoanh đỏ](sonarqube-2026-12-15-after.svg)

Khi đưa vào báo cáo, ghi rõ số **0 Blocker/Critical** là kết quả của bản sửa cục bộ. Sau khi có PR và commit chính thức, chạy lại trên commit đó để chốt minh chứng phát hành.

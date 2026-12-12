# TC2.6 — CI/CD và vận hành

**Nguồn tiêu chí:** rubric PDF tại `docs/evidence/Rubric_Do_An_Mon_Hoc_CNPM_sinhvien.docx.pdf`.
**Trạng thái:** cập nhật 12/12/2026 (SCRUM-210, PR [#230](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/230)). Số liệu lấy từ GitHub API và log pipeline cùng ngày. Chờ GVHD xác nhận.

## Hồ sơ cần có

Cấu hình pipeline, lịch sử run/deploy, build artifact, hướng dẫn vận hành và link môi trường nếu có.

## Đối chiếu metric mức 5

| Metric (ngưỡng mức 5) | Số đo | Nguồn |
| --- | --- | --- |
| Số chặng pipeline (≥ 6) | Build (dựng ảnh, Vite) → lint/phân tích tĩnh (ruff, ESLint, tsc, jscpd, CodeQL) → test (unit, tích hợp 6 phần, E2E 2 phần, phi chức năng) → quét bảo mật/phụ thuộc (gitleaks, Trivy, CodeQL) → đóng gói Docker + compose → triển khai tự động lên EC2 | [ci.yml](../../../.github/workflows/ci.yml), [deploy.yml](../../../.github/workflows/deploy.yml), [codeql.yml](../../../.github/workflows/codeql.yml) |
| Thời gian từ commit đến khi lên môi trường chạy (≤ 15 phút) | CI đầy đủ của PR phát hành **6 phút 43 giây** ([run 48967267600](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/48967267600), 12/12); trước SCRUM-210 là 21–22 phút ([run 48947564303](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/48947564303)). `Deploy EC2` 4 phút 53 giây – 5 phút 13 giây (5 lần gần nhất). Cộng lại khoảng **12 phút**, chưa tính thời gian chờ người duyệt PR | Log pipeline |
| Tỉ lệ build xanh (≥ 90 %) | 710 lần chạy CI từ 26/09 đến 12/12: 436 xanh, 109 đỏ, 165 huỷ → **80,0 %** trên các lần chạy xong. Riêng `dev` và `production`: 62 xanh, 3 đỏ → **95,4 %**. Phần đỏ chủ yếu ở nhánh tính năng đang làm | `gh run list --workflow ci.yml --limit 1000`, 12/12 |
| Số lần triển khai tự động (≥ 10) | **71** lần `Deploy EC2` thành công từ 29/10 đến 07/12 | `gh run list --workflow deploy.yml` |
| Secret qua cơ chế nền tảng | Khoá SSH, host key, địa chỉ máy chủ ở GitHub Environment `production`; `.env` chỉ nằm trên máy chủ, `deploy.sh` không chép | [TRIEN_KHAI_EC2.md](../../plan/TRIEN_KHAI_EC2.md) mục 4–6 |
| Đánh phiên bản và rollback | Mỗi lần deploy xanh gắn tag `release-YYYYMMDD-HHMM-<sha>`; Run workflow với `version` = tag cũ để deploy lại bản đó, vẫn sao lưu trước | [deploy.yml](../../../.github/workflows/deploy.yml), [TRIEN_KHAI_EC2.md](../../plan/TRIEN_KHAI_EC2.md) mục 8 |
| Giám sát sau triển khai: health check, log tập trung, cảnh báo | `deploy.sh` chờ `/healthz` sau mỗi lần deploy; `uptime.yml` gọi `/healthz` và trang chủ mỗi 30 phút. Log mọi container qua Grafana Alloy về Loki (giữ 15 ngày), xem trong Grafana; job CI `Log tap trung (Loki, Alloy)` chứng minh log tới được Loki. Prometheus + Grafana cho số đo. Cảnh báo: issue nhãn `uptime` tự mở khi trang không phản hồi (GitHub gửi email), tự đóng kèm thời gian gián đoạn | [docker-compose.observability.yml](../../../docker-compose.observability.yml), [uptime.yml](../../../.github/workflows/uptime.yml), [tools/uptime_alert.py](../../../tools/uptime_alert.py) |

## Minh chứng khác

| Mã | Minh chứng | Nội dung |
| --- | --- | --- |
| OP-05 | Lần chạy CI đầy đủ, 12/12/2026 | [run 48967267600](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/48967267600): 19 job xanh; độ phủ ghép từ 6 phần **92,89 %** (15.121/16.278 dòng), artifact `bao-cao-do-phu` |
| OP-06 | Môi trường đang chạy | https://speakup.fit |
| OP-08 | Giám sát trên production, 12/12/2026 | Bật từ lần deploy [run 48977140977](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/48977140977), tag đầu tiên `release-20261212-1306-2b3fc75`. [Dashboard vận hành](grafana-dashboard-2026-12-12.jpg): số yêu cầu HTTP theo mã trạng thái và độ trễ p95 theo route. [Log tập trung](grafana-loki-log-theo-dich-vu-2026-12-12.jpg): số dòng log mỗi 5 phút của 11 container (caddy, gateway, core, web, speech, mongo, redis, prometheus, grafana, loki, alloy) trong Loki. Các ô về việc chấm trống vì chưa có bài nộp sau lần khởi động Prometheus |
| OP-07 | Hướng dẫn vận hành | [TRIEN_KHAI_EC2.md](../../plan/TRIEN_KHAI_EC2.md), [TRIEN_KHAI_CHO_AI.md](../../plan/TRIEN_KHAI_CHO_AI.md), [CHAY_TREN_LOCALHOST.md](../../plan/CHAY_TREN_LOCALHOST.md) |

## Còn thiếu / giới hạn

- Tỉ lệ build xanh tính trên mọi nhánh là 80,0 %, dưới ngưỡng 90 %; chỉ nhánh tích hợp và phát hành đạt.
- Grafana chỉ mở qua đường hầm SSH (`127.0.0.1:3000` trên máy chủ), không có địa chỉ công khai.
- Cảnh báo của Prometheus chưa gửi đi đâu, xem [NO_KY_THUAT.md](../../plan/NO_KY_THUAT.md) TD-06. Production chạy một máy EC2, không có bản dự phòng (TD-07).
- Tag `release-...` có từ lần deploy 12/12/2026 (`release-20261212-1306-2b3fc75`); chưa chạy thử rollback trên production.

## Lịch sử (W3, 10/2026)

| Artifact | Phạm vi | Trạng thái |
| --- | --- | --- |
| [Local run guide](../archive/local-run-w3.md) | Setup/CLI, external data/model, loopback, restart/shutdown | W3 local demonstration |
| [W3 Evidence](../../sdd/features/w3-local-integration/evidence/evidence-manifest.md) | Actual local tests/build/browser/smoke gắn revision | Local verification |

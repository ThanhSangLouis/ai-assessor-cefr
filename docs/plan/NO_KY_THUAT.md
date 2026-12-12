# Danh mục nợ kỹ thuật

Cập nhật 12/12/2026 (SCRUM-210). Mỗi dòng là một chỗ biết là chưa tốt, có lý do còn giữ và kế hoạch xử lý. Lỗi chức năng nằm ở [DEFECTS.md](../test/DEFECTS.md), không lặp lại ở đây, trừ khi lỗi đó đã quá hạn sửa.

Mức: **Cao** ảnh hưởng an toàn hoặc khả năng phát hành; **Trung bình** làm chậm hoặc làm khó việc sửa sau này; **Thấp** chỉ là chỗ chưa gọn.

| Mã | Mức | Nợ | Vì sao còn giữ | Kế hoạch xử lý | Người phụ trách, hạn |
| --- | --- | --- | --- | --- | --- |
| TD-01 | Trung bình | Ba cảnh báo CodeQL còn mở là dương tính giả: `pages.py` `_moved` (chuyển hướng 301 tới đường dẫn cố định `/responses/...`), `recorder.js` gán URL `blob:` của bản ghi âm do chính người dùng tạo, `auth/google.py` `_mac` (HMAC-SHA256 ký cookie, CodeQL đọc nhầm là băm mật khẩu) | Mã đúng; sửa để vừa lòng bộ quét sẽ làm mã khó đọc hơn | Đóng từng cảnh báo trên tab Security với lý do "False positive" và dẫn chứng ở đây | Sang, trước 19/12/2026 |
| TD-02 | Trung bình | Không có kiểm kiểu tĩnh (mypy/pyright). Hợp đồng giữa các module dựa vào Pydantic và review | Bật mypy trên toàn repo ra hàng trăm lỗi cũ, không sửa kịp trong kỳ | Bật mypy cho `src/aicefr/contracts` và `src/aicefr/scoring` trước, chế độ không chặn, rồi mở rộng dần | Nhóm, sau kỳ đồ án |
| TD-03 | Cao | Tầng tích hợp (MongoDB, Redis, S3 thật) chỉ chạy ở PR vào `production` (SCRUM-201), nên lỗi tích hợp lộ lúc phát hành | Đổi lấy CI nhanh ở mọi PR vào `dev` | Người mở PR có đổi logic chạy tầng tích hợp trên máy ([TEST_PLAN.md](../test/TEST_PLAN.md) mục 5). Từ SCRUM-210 tầng này chia 4 phần song song; nếu thời gian đủ ngắn thì chạy lại ở mọi PR | Sang, xét lại sau khi có số đo SCRUM-210 |
| TD-04 | Trung bình | Ảnh Docker dựng ngay trên máy chủ, không có registry. Quay lại bản cũ (tag `release-...`) phải dựng lại ảnh, mất vài phút | Một máy, không có chi phí registry | Đẩy ảnh lên GitHub Container Registry gắn tag theo commit, máy chủ chỉ kéo ảnh | Nhóm, sau kỳ đồ án |
| TD-05 | Trung bình | Quay lại bản cũ chỉ đổi mã: migration MongoDB không chạy ngược | Mỗi migration viết theo một chiều | Migration mới phải đọc được dữ liệu của bản trước (mở rộng, không đổi tên ngay); dữ liệu hỏng thì khôi phục từ bản sao lưu job deploy tạo | Nhóm, áp dụng từ nay |
| TD-06 | Trung bình | Cảnh báo của Prometheus (`deploy/observability/alerts.yml`) chỉ hiện trên trang Alerts, chưa gửi đi đâu. Cảnh báo tới người là issue `uptime` khi `/healthz` hoặc trang chủ không trả lời | Thêm Alertmanager cần nơi nhận (email, Slack) và khoá | Nối Grafana Alerting tới email nhóm khi có SMTP | Nhóm, sau kỳ đồ án |
| TD-07 | Trung bình | Production chạy một máy EC2 (2 vCPU, 8 GB), không có bản dự phòng; cổng 22 mở vì runner GitHub không có IP cố định | Chi phí | Chuyển deploy sang AWS SSM với OIDC để đóng cổng 22 | Nhóm, sau kỳ đồ án |
| TD-08 | Thấp | Test hiệu năng NFR-02 (`tests/e2e/test_nonfunctional_latency.py`) chạy với CSDL gần như trống, 20 người dùng trong vài giây; SRS ghi 1.000 bài nộp và 5 phút locust | Nạp 1.000 bài trong CI làm job dài thêm | Thêm bước nạp dữ liệu mẫu và chạy locust 5 phút trên máy trước khi phát hành lớn | Nhóm, trước bảo vệ |
| TD-09 | Trung bình | Hai lỗi mở đã quá hạn 06/12/2026: DF-O1 (ngưỡng nhận diện ngôn ngữ) và DF-O2 (trùng `operation_id` ở `/billing/notify/{gateway}`) | Ưu tiên các lỗi Cao và phát hành 08/12 | DF-O2: tách hai route có `operation_id` riêng. DF-O1: chọn lại ngưỡng trên tập dev | Nhóm, trước 19/12/2026 |
| TD-10 | Trung bình | Trước 08/12/2026 phần lớn PR được tự merge, không có lượt duyệt: 25 trên 203 PR đã merge có review (GitHub API, 12/12/2026) | Quy tắc duyệt bắt buộc mới có từ 08/12 | Branch protection của `dev` và `production` bắt 1 lượt duyệt; từ 08/12 có 13 trên 14 PR được duyệt | Nhóm, áp dụng từ 08/12/2026 |

## Cách cập nhật

Thêm dòng khi chấp nhận một chỗ chưa tốt để kịp việc khác; xoá dòng trong cùng PR trả nợ đó.

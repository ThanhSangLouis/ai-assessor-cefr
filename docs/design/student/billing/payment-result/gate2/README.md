# SCRUM-174 · Gate 2 đã duyệt · Chuẩn bị Gate 3

Chủ dự án duyệt cả bộ ảnh Gate 2 r06 ngày 07/12/2026 và yêu cầu dọn bản thừa để chuẩn bị Gate 3. [Bốn bảng r06 và hồ sơ review](r06/README.md) là chuẩn Gate 2. [Ảnh Gate 1](../gate1/paid-desktop-light-r04.png) là chuẩn cảnh paid desktop sáng. [HTML Gate 3 r07 và kết quả đối chiếu](../gate3/README.md) đã có.

## Inventory

| ID | Điều kiện / dữ liệu | Hành động |
| --- | --- | --- |
| PR01 / PR02 | Đã trả tiền, mua lẻ, đã cộng / đang cộng | Luyện nói, biên nhận, về ví |
| PR03 / PR04 | Đã trả tiền, gói tháng, đã cộng / đang cộng | Cùng đích PR01, hiển thị bài |
| PR05 | Pending, có mã đơn | Về ví |
| PR06 / PR07 / PR08 | Huỷ / thất bại / hết hạn, số tiền và mã đơn | Đặt lại gói từ ví |
| PR09 | Rời cổng thanh toán | Đặt lại gói từ ví |
| PR10 | Chưa xác nhận với cổng | Về ví |
| PR11 | Callback không hợp lệ hoặc không tìm thấy đơn | Về ví |
| PR12 | Cổng báo sai số tiền | Về ví |
| PR13 | Paid ở cổng thử | Giữ đích PR01, hiện nhãn không có tiền thật |
| PR14 | Paid, phiên đã hết | Hiện shell khách. Mở biên nhận đi qua đăng nhập và kiểm quyền |
| PR15 | Paid, mã dài và thời điểm thanh toán trống | Cho phép mã xuống dòng, hiển thị dấu — cho thời điểm |

## Chuẩn bị Gate 3

- Giữ contract của billing_result.html và billing_api.py. Đọc state, kind, credited, runs, amount_vnd, gateway, order_id, settled_at, test và account từ server. Dùng vnd và vn_time. Dùng fixture khi làm mockup.
- Giữ đích /practice, /credits, /billing/orders/{order_id}/receipt và /payment-terms. Shell khách vẫn xem kết quả khi hết phiên. Biên nhận yêu cầu đăng nhập và quyền người mua hoặc admin. Nhắc chính sách D102 và email hỗ trợ theo cấu hình trang điều khoản.
- Dùng common, font và icon nguồn. Tách minh họa khỏi nội dung, nút và dữ liệu. Cho mở đủ 15 ID qua bộ chọn cảnh hoặc tham số URL. Gateway không hỗ trợ trả 404 ngoài template.
- Kiểm đủ sáng/tối ở 390 và 1440 px. Rà mã dài, ngày trống, sandbox, keyboard/focus, vùng chạm, tương phản và các đích link. Kiểm quyền và luồng thật ở bước tích hợp. Trình Gate 3 riêng để duyệt.

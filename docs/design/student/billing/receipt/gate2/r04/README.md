# SCRUM-175 · Gate 2 · R04 đã duyệt

[Phạm vi phê duyệt ngày 08/12/2026](../review.md).

Biên nhận của sinh viên tại `/billing/orders/{order_id}/receipt`. R04 mở rộng bộ R03 dựa trên [ảnh đại diện đã duyệt ở Gate 1](../../gate1/receipt-paid-desktop-light-r04.png). Chỉ chỉnh chữ bên bán thành SpeakUp ở bản sao nằm trên bảng desktop sáng. Ảnh Gate 1 vẫn giữ nguyên.

| Khung từng cảnh | Sáng | Tối |
| --- | --- | --- |
| Desktop 1440 × 758 | [Bảng ảnh](receipt-desktop-light-r04.png) | [Bảng ảnh](receipt-desktop-dark-r04.png) |
| Mobile 390 × 1092, toàn trang | [Bảng ảnh](receipt-mobile-light-r04.png) | [Bảng ảnh](receipt-mobile-dark-r04.png) |

[Bản tham chiếu in · đơn thật và sandbox](receipt-print-reference-r04.png). Đây là thiết kế tĩnh của vùng chứng từ, không phải PDF hoặc bản chụp trình in.

## Inventory

| ID | Điều kiện | Ảnh / hành động |
| --- | --- | --- |
| BR01 | Người mua đăng nhập, đơn lẻ đã thanh toán, cổng thật | Bốn bảng. In/lưu PDF, về ví, hỗ trợ |
| BR02 | Paid, cổng thử | Bốn bảng. Cảnh báo trước tổng tiền, phân biệt cổng thử. Giữ cảnh báo trên bản in |
| BR03a / BR03b | Gói tháng Plus / nâng cấp Pro | Bốn bảng. Giá, tên và số lượt dùng fixture /credits. Trang chỉ xác nhận thanh toán, hiển thị cùng biên nhận dù có hay chưa có `credited` |
| BR04 | Mã đơn dài, thiếu thời điểm trả, mã giao dịch và cấu hình email | Bốn bảng. Mã xuống dòng, dữ liệu thiếu hiện —, hướng dẫn liên hệ quản trị viên |
| BR05 | Chưa đăng nhập / sai quyền / không có đơn paid | Route trả 303 tới đăng nhập kèm `next`, 403 hoặc 404. Không render template biên nhận. Dùng trang đăng nhập và phản hồi hiện hành, không tạo UI biên nhận giả cho các HTTP status này |
| BR06 | Admin hoặc người mua là giảng viên | Ngoài phạm vi ảnh sinh viên. Giữ kiểm quyền theo buyer ID hoặc admin. Khi triển khai ca admin cần lấy tên buyer thay vì tên người xem |
| BR07a / BR07b | Dạng in thật / thử | Một bảng in, nền trắng, giữ định danh đơn, nhãn trạng thái, số tiền, ghi chú VAT và sandbox. Shell, hỗ trợ và nút in nằm ngoài giấy |

## Tự review

- Mở xem cả bốn bảng. Đối chiếu ảnh Gate 1, cụm tổng tiền vẫn là trọng tâm, nút in là hành động cam chính, hỗ trợ nằm ngoài chứng từ. Mobile xếp hỗ trợ dưới biên nhận, lấy đầu và chân từ /credits. Thu gọn minh họa trong thẻ hỗ trợ, hòa viền minh họa desktop vào nền và dùng nền nâu trầm cho bản tối.
- Kiểm BR04 ở 390 px. Tách mã dài thành hai dòng để tránh nhãn đã thanh toán, dùng dấu — cho giờ trả và mã giao dịch. Giữ ghi chú VAT dưới dữ liệu. Mở riêng ảnh dạng in và vùng tên bên bán sau khi sửa lỗi chữ.
- Bảng r04 dựng từ SVG tĩnh bằng Edge và ghép ảnh bằng System.Drawing. Nguồn minh họa là ảnh gốc của Gate 1 và shell /credits. Bản R03 được lưu ngoài repo. Không có HTML trong gói này.

## Contract cho bước sau

Dùng [mapping và nguồn server của Gate 1](../../gate1/review.md#dữ-liệu-và-hành-vi-khi-tích-hợp). Giá và lượt lấy từ đơn đã lưu, không tính lại theo bảng giá hiện tại. Link hỗ trợ trên ảnh là nhánh có cấu hình; route biên nhận hiện chưa truyền email hỗ trợ. Khi tích hợp dùng cấu hình từ server như trang điều khoản, giữ dự phòng quản trị viên. Không cấp URL in có quyền khác route biên nhận. Chưa kiểm hộp thoại in, PDF, ngắt trang, keyboard/focus, điều hướng và dữ liệu thật. [Bản HTML Gate 3 R01 và kết quả kiểm](../../gate3/README.md) đã có.


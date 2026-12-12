# SCRUM-174 · Gate 3 r07 · Kết quả thanh toán

Chủ dự án đã duyệt r07 và yêu cầu chuyển sang màn biên nhận SCRUM-175.

Nền và dải sáng trải hết vùng nội dung, được vẽ bằng gradient và đường cong trong [CSS nền](payment-result-background.css). Nhân vật, huy hiệu, xu và phong bì là ảnh crop hiển thị riêng bằng thẻ `img`. [Ảnh kiểm tra desktop 1920 px khi chặn mọi ảnh minh họa](screenshots/css-only-wide-r06.png). [Bộ ảnh Gate 2 r06 đã duyệt](../gate2/r06/README.md) là ảnh tham chiếu.

## Mở bản xem thử

Từ thư mục gốc repo, chạy `node docs/design/student/billing/payment-result/gate3/preview.mjs`.

- [PR01 sáng](http://127.0.0.1:9175/?scene=PR01&theme=light&review=hide) và [PR06 tối](http://127.0.0.1:9175/?scene=PR06&theme=dark&review=hide)
- [Bộ chọn PR01–PR15 và giao diện sáng/tối](http://127.0.0.1:9175/?review=open)
- [Inventory và hành động theo cảnh](../gate2/README.md#inventory)

## Đối chiếu HTML r07 với ảnh Gate 2 r06

| Khung | Trung bình | Thấp nhất | 15 cảnh Chrome |
| --- | ---: | ---: | --- |
| Desktop 1440 × 758 sáng | 93,92% | 92,49% | [Xem ảnh](screenshots/all-desktop-light-r07.png) |
| Desktop 1440 × 758 tối | 92,67% | 91,68% | [Xem ảnh](screenshots/all-desktop-dark-r07.png) |
| Mobile 390 × 844 sáng | 91,95% | 90,89% | [Xem ảnh](screenshots/all-mobile-light-r07.png) |
| Mobile 390 × 844 tối | 91,30% | 90,21% | [Xem ảnh](screenshots/all-mobile-dark-r07.png) |

60/60 cặp vượt 90% theo thước đo RGB chuẩn hóa `100 × (1 − sai số tuyệt đối trung bình của mỗi kênh RGB / 255)`, đo trên toàn khung tại kích thước chuẩn bằng Chrome 158. [Kết quả từng cảnh](screenshots/visual-check-r07.json). Các dải nền, độ đậm icon và hiệu ứng trên thẻ vẫn có khác biệt khi nhìn cạnh r06. [Đối chiếu PR01 desktop sáng](screenshots/compare-PR01-desktop-light-r07.jpg) và [PR06 mobile tối](screenshots/compare-PR06-mobile-dark-r07.jpg) đặt r06 bên trái và HTML bên phải.

Playwright kiểm 120 tổ hợp kích thước, theme và cảnh với 0 lỗi trong bộ kiểm. Các trường hợp kiểm gồm điều hướng, bàn phím, mã đơn dài, màn hết phiên, tràn khung và vùng chạm CTA. Khi ẩn ảnh minh họa và chặn đường dẫn tới board r06, tiêu đề và dữ liệu giao dịch vẫn hiện, nút biên nhận vẫn dẫn đúng đường dẫn. Quyền người mua và thanh toán thật thuộc bước tích hợp.

## Minh họa WebP độ phân giải cao

Nhân vật, huy hiệu, xu và phong bì trên màn thanh toán thành công được xuất WebP trong suốt với gấp đôi số pixel theo mỗi chiều. Ở desktop 1920 px, ảnh nhân vật 752 × 934 px được hiển thị khoảng 457 × 568 px. [Ảnh so sánh WebP trên trình duyệt](screenshots/webp-before-after-r07.webp) đặt bản cũ ở hàng trên và bản rõ nét ở hàng dưới.

Desktop dùng ImageGen tích hợp để làm lại nét từ các crop hiện có. Brief từng ảnh yêu cầu giữ dáng giơ tay, tai nghe, laptop, mèo và đạo cụ của nhân vật, giữ dấu tích trắng và viền cam của huy hiệu, giữ hai chồng xu có sao, giữ phong bì có thẻ tai nghe và lá xanh. Cả bốn prompt yêu cầu viền sắc, nền trong suốt và giữ bố cục của ảnh tham chiếu. Mobile xuất lại từ nguồn độ phân giải cao riêng theo từng theme để giữ đúng tư thế và vị trí theo Gate 2.
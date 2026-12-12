# SCRUM-175 · Gate 3 R01 · Biên nhận thanh toán

Bản HTML dùng [bộ Gate 2 R04 đã duyệt](../gate2/r04/README.md). Nền và thành phần giao diện dựng bằng HTML/CSS. Ba ảnh WebP được crop từ nguồn Gate 1 cho minh họa chứng từ, nhân vật desktop và chân dung mobile.

## Mở bản xem thử

Từ gốc repo, chạy `node docs/design/student/billing/receipt/gate3/preview.mjs`.

- [Mở biên nhận BR01](http://127.0.0.1:9176/?scene=BR01&review=hide)
- [Chọn cảnh và giao diện sáng/tối](http://127.0.0.1:9176/?review=open)
- [Xem BR02 sandbox giao diện tối](http://127.0.0.1:9176/?scene=BR02&theme=dark&review=hide)

## Đối chiếu

| Khung | Sáng | Tối |
| --- | --- | --- |
| Desktop 1440 × 758 | [5 cảnh](screenshots/all-desktop-light.webp) | [5 cảnh](screenshots/all-desktop-dark.webp) |
| Mobile 390 × 1092 | [5 cảnh](screenshots/all-mobile-light.webp) | [5 cảnh](screenshots/all-mobile-dark.webp) |

20/20 khung vượt 90% theo phép đo `100 × (1 − sai số tuyệt đối trung bình mỗi kênh RGB / 255)` trên toàn khung. [Điểm từng cảnh](screenshots/review-r01.json). Còn sai biệt về đường cong nền, icon và mép minh họa.

Playwright kiểm 60 tổ hợp cảnh, kích thước và theme, từ 320 đến 1920 px. Đã kiểm bàn phím gọi lệnh in, liên kết về ví và điều khoản, mã dài, dữ liệu thiếu và cảnh báo sandbox.

Chrome xuất biên nhận BR01, BR02 và BR04 thành một trang A4 mỗi cảnh. Đã mở ảnh render từ PDF để rà chữ, ngắt trang, vùng chứng từ và cảnh báo sandbox. [Đơn thật](screenshots/printed-BR01-1.png) · [Sandbox](screenshots/printed-BR02-1.png) · [Mã dài và dữ liệu thiếu](screenshots/printed-BR04-1.png).

## Phạm vi tích hợp

Bản HTML dùng dữ liệu mẫu, gồm địa chỉ email thử. Route thật vẫn áp dụng hợp đồng ở [Gate 1](../gate1/review.md#dữ-liệu-và-hành-vi-khi-tích-hợp). Kiểm quyền 303/403/404 và dữ liệu từ server thực hiện khi tích hợp route.

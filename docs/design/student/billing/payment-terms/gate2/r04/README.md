# SCRUM-176 · Gate 2 · r04 đã duyệt

Trang công khai `GET /payment-terms`. [Ảnh Gate 1 r02](../../gate1/payment-terms-desktop-light-r02.png) là chuẩn và được đặt nguyên ảnh tại PT01 desktop sáng. R04 dùng cùng cấu trúc ba điều chính, ba tình huống bù lượt, hướng dẫn liên hệ và bảy mục cần biết ở mọi cảnh.

| Khung | Sáng | Tối |
| --- | --- | --- |
| Desktop 1440 px | [Bảng ảnh](payment-terms-desktop-light-r04.png) | [Bảng ảnh](payment-terms-desktop-dark-r04.png) |
| Mobile 390 px | [Bảng ảnh](payment-terms-mobile-light-r04.png) | [Bảng ảnh](payment-terms-mobile-dark-r04.png) |

Mỗi bảng có tám cảnh. Ảnh từng cảnh chụp toàn nội dung điều khoản, ngoài khung là mã để đối chiếu. Bản khách minh họa hết phần điều khoản; footer công khai nằm ngoài ảnh. Mobile giảng viên/quản trị minh họa drawer đang đóng.

| ID | Điều kiện | Nội dung và hành động |
| --- | --- | --- |
| PT01 | Sinh viên, có email hỗ trợ | Sidebar có Lượt của tôi, dải email, quay về ví |
| PT02 | Sinh viên, email cấu hình trống | Gửi mã đơn cho quản trị viên, không có link email |
| PT03A / PT03B | Khách, có email / email trống | Header công khai với đăng nhập và đổi theme, dải liên hệ theo cấu hình. Link về ví giữ quyền của route đích |
| PT03C / PT03D | Giảng viên / quản trị viên | Shell staff, không có tabbar sinh viên. Dùng hai nhánh email giống PT01/PT02 |
| PT04 | Sinh viên, `metered()` tắt | Ẩn mục ví trong sidebar. Trang công khai giữ nội dung và đường về theo template |
| PT05 | Email dài | Thiết kế wrap ở dấu phân cách, không cắt nội dung hoặc thu nhỏ chữ; khi triển khai giữ địa chỉ mailto nguyên chuỗi |

## Tự review

- Sửa khoảng lề desktop theo common /credits cho các cảnh mới. Giữ cấu trúc một cột ở mobile và độ nổi của cảnh báo không hoàn tiền trên cả hai theme. Dải hỗ trợ đứng ngay sau ba trường hợp bù lượt.
- R03 dùng một ảnh khách để suy ra các tổ hợp còn lại và tài liệu trỏ tên tệp r02 không tồn tại. R04 dựng trực tiếp từng tổ hợp và có liên kết đúng. Trong bản thử email dài bị ngắt giữa từ, đã sửa để xuống dòng tại dấu phân cách. Cảnh khách có/thiếu email dùng cùng header và chỉ đổi dải liên hệ. Kiểm logo khách tối, tabbar không xuất hiện ở cảnh khách/staff, và sidebar PT04 mất đúng mục ví.
- Dựng PNG ngoài repo bằng Pillow, font Poppins từ repo, SVG sprite và crop shell /credits. Không có HTML. Đã đối chiếu bố cục bốn bảng và mở vùng chữ dài ở 390 px. Ảnh tĩnh chưa kiểm click, bàn phím, focus, cuộn hoặc đổi theme thực.

## Khi dựng

Giữ D102 về không hoàn tiền, bù bằng lượt và gửi mã đơn. `support_email` và `pending_minutes` lấy từ route. Ảnh không dùng email cá nhân; PT05 dùng miền .example. Phần đoạn đọc thêm trong ảnh minh họa mức mặc định D107 (1 lượt), runtime phụ thuộc `passage_runs`. Template hiện còn câu “Mỗi đoạn đọc AI cũng 1 lượt”; khi tích hợp cần đồng bộ với D107 về một đoạn đã gồm trong lượt chấm. Dữ kiện gói tháng theo D114, không thay đổi nghiệp vụ. Loading, form, retry và draft không áp dụng cho trang chỉ đọc.

Chủ dự án duyệt cả bộ Gate 2 r04 ngày 08/12/2026 với phản hồi “oke duyệt đó”. Phạm vi là tám cảnh trên bốn bảng ảnh desktop/mobile sáng/tối. [Gate 3 R01 đã duyệt](../../gate3/README.md).


# SCRUM-176 · Gate 2 · Điều khoản mua lượt

[Bộ ảnh r04 hiện hành và tự review](r04/README.md) đã được duyệt ngày 08/12/2026. Nội dung bên dưới ghi lại bản trước.

**Bản lịch sử · r03**

Gate 1 r02 là chuẩn cho thứ tự, bố cục và điểm nhấn. Chủ dự án loại bộ Gate 2 r01 vì các biến thể lệch hướng đã duyệt. Bản dựng lại dùng chữ Poppins của dự án, token `/credits` và cùng một bộ quy tắc xếp nội dung sáng/tối. Thanh điều hướng sinh viên lấy trực tiếp từ ảnh common của gói `/credits`. [Ảnh và lời duyệt Gate 1](../gate1/gate1-review-r02.md)

| Cảnh | Vai trò và điều kiện | Hình ảnh |
| --- | --- | --- |
| PT01 | Sinh viên có email · desktop sáng | [Gate 1 r02 đã duyệt](../gate1/payment-terms-desktop-light-r02.png) · 1440 × 1200 |
| PT01 | Sinh viên có email · desktop tối | [Desktop tối](student-desktop-dark-r03.png) · 1440 × 1185 |
| PT01 | Sinh viên có email · mobile sáng | [Mobile sáng](student-mobile-light-r03.png) · 390 × 1559 |
| PT01 | Sinh viên có email · mobile tối | [Mobile tối](student-mobile-dark-r03.png) · 390 × 1559 |
| PT03-B | Khách thiếu email · desktop sáng | [Desktop khách](guest-desktop-light-no-email-r03.png) · 1440 × 1214 |

PT02 dùng khung sinh viên PT01 và đoạn liên hệ PT03-B. PT03-A dùng khung công khai PT03-B và email PT01. Các biến thể mobile hoặc tối của khách dùng cách xuống dòng của PT01 và header công khai của `base.html`. PT03-C dùng điều hướng giảng viên/quản trị từ `base.html`, kết hợp dải hỗ trợ theo cấu hình. PT04 dùng PT01/PT02 với mục ví trong điều hướng ẩn nếu `metered()` tắt. PT05 dùng dải hỗ trợ mobile với email dài xuống dòng, cần kiểm khi có HTML. Những cảnh này dùng chung thành phần, không có PNG riêng. Tất cả cảnh mở ở route `GET /payment-terms`. Ảnh chỉ minh họa. Loading, lỗi form, kết quả mua và retry là N/A vì trang chỉ đọc.

## Đối chiếu và tự review

- **Sai lệch ở r01.** Ảnh sinh từng biến thể làm khung điều hướng và tỷ lệ chữ thay đổi giữa sáng và tối. r02 dựng trực tiếp bằng cùng thông số cho mỗi viewport. Hai ảnh mobile có cùng chiều cao, vị trí card, nhịp hàng và vị trí thanh tab. Header, tabbar và sidebar ở các ảnh sinh viên được so khớp theo pixel với phần khung tương ứng trong ảnh `/credits`.
- **Thứ tự đọc.** Giữ liên kết về ví, tên trang, ba điều chính, ba trường hợp xử lý, dải gửi mã đơn và bảy dòng “Cần biết”. Nền đào đánh dấu “Không hoàn tiền”, nền xanh nhạt nhóm hướng dẫn gửi mã đơn. Mobile xếp ba điều thành hàng dọc và giữ cỡ chữ nội dung 15 px. Sau khi mở ảnh, sửa baseline dấu tiếng Việt, xuống dòng tiêu đề sự cố sau dấu phẩy và tách câu “Quá hạn thì đặt lại.” khỏi mốc 15 phút.
- **Nội dung.** D102 nói rõ không hoàn tiền và bù bằng lượt. Khi có cấu hình, email minh họa xuất hiện dưới dạng liên kết. Bản khách thiếu cấu hình ghi gửi mã đơn cho quản trị viên, đúng nhánh hiện hành và khác hướng dẫn gửi email của D102. D106 là “1 bài nói = 1 lượt”, còn đoạn đọc đã gồm và mức mặc định đoạn đọc thêm theo D107. Giá runtime vẫn theo `passage_runs`. Các mốc 15 phút, 30 phút, 30 ngày và 3 ngày xuất hiện đúng ngữ cảnh.
- **Kiểm ảnh.** Đã mở các PNG ở độ rộng tự nhiên, kiểm đủ tiêu đề, hàng điều khoản và thanh điều hướng. Đã kiểm chiều rộng dòng theo font, kích thước ảnh và thứ tự nội dung. Ảnh không kiểm được focus, trình đọc màn hình, mở email, điều hướng, đổi theme hay breakpoint runtime.

## Nguồn và bản loại

Bốn ảnh r02 được dựng trực tiếp bằng công cụ vẽ PNG ngoài repo, dùng font và sprite dự án. Icon quay lại và phong bì được vẽ theo cùng kích thước nét. Không có HTML trong gói Gate 2.

Năm tệp r01 đã rời cây thiết kế sau khi xác minh bản sao theo byte và SHA-256. Manifest nằm tại `../design-cleanup-backups/SCRUM-176-gate2/r01-rejected/manifest.json` tính từ gốc repo. Hai tệp Gate 1 tiếp tục là hồ sơ đã duyệt.


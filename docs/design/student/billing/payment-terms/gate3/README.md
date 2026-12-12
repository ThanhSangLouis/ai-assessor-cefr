# SCRUM-176 · Điều khoản mua lượt · Gate 3 R01

Chủ dự án duyệt Gate 3 R01 ngày 10/12/2026 với phản hồi “duyệt”. Phạm vi gồm tám cảnh HTML trên desktop và mobile, giao diện sáng và tối.

HTML và CSS dựng nền, thẻ, danh sách và khung điều hướng dùng chung. Chữ dùng font Poppins cục bộ, biểu tượng dùng SVG. Ảnh Gate 2 chỉ dùng để đối chiếu khi kiểm thử. [Gate 2 R04 đã duyệt](../gate2/r04/README.md).

## Mở bản xem thử

Chạy từ gốc repo bằng Node.js 24.

```powershell
node docs/design/student/billing/payment-terms/gate3/preview.mjs
```

[Mở HTML · PT01 sáng](http://127.0.0.1:9177/payment-terms?scene=PT01&theme=light&review=hide) · [Mở panel chọn cảnh](http://127.0.0.1:9177/payment-terms?review=open) · [Mã nguồn HTML](index.html)

URL nhận `scene`, `theme=light|dark` và `review=hide|open`. Đổi cảnh hoặc giao diện cập nhật URL để mở lại đúng bản xem. `/credits` và `/login` mở trang mô phỏng cục bộ. Email dùng liên kết `mailto:` với đầy đủ địa chỉ.

| Cảnh | Kiểm tra |
| --- | --- |
| PT01 | Sinh viên thấy mục Lượt của tôi, có email hỗ trợ |
| PT02 | Sinh viên thấy hướng dẫn gửi mã đơn cho quản trị viên |
| PT03A | Khách thấy header công khai, đăng nhập, đổi giao diện và email |
| PT03B | Khách thấy header công khai và hướng dẫn liên hệ quản trị viên |
| PT03C | Giảng viên thấy menu giảng dạy và email |
| PT03D | Quản trị viên thấy menu quản trị và hướng dẫn liên hệ |
| PT04 | Tắt tính lượt ẩn mục Lượt của tôi trên sidebar, giữ liên kết về ví |
| PT05 | Email dài xuống dòng trên mobile, giữ nguyên địa chỉ trong liên kết |

## Kiểm thử ngày 10/12/2026

- Chrome qua Playwright kiểm 96 tổ hợp gồm tám cảnh, hai giao diện và sáu chiều rộng 320, 390, 768, 1024, 1440, 1920 px.
- Đã kiểm ba điều cần nhớ, ba trường hợp xử lý sự cố, bảy điều cần biết, vai trò và nguồn icon. Đã kiểm liên kết ví, trang đăng nhập mô phỏng, đổi giao diện, giữ lựa chọn khi tải lại, mở menu và đóng bằng Escape, focus trả lại nút menu, email dài và viền focus. Không ghi nhận tràn ngang, lỗi JavaScript hoặc lỗi tải tài nguyên.
- Cả 32 cặp ảnh đạt 92,18–97,62% theo độ tương đồng RGB. So sánh ở 390 và 1440 px, dùng viewport cao bằng từng khung Gate 2 để giữ đúng vị trí header và thanh điều hướng cố định. Điểm là 100 × (1 − trung bình sai lệch tuyệt đối từng kênh RGB / 255). Khác biệt dễ thấy nhất là cách xuống dòng trên mobile, một số nét SVG và khoảng cách sidebar trong ảnh PT01 desktop sáng. [Số đo từng cảnh](screenshots/review-r01.json).
- Dữ liệu email, lượt đọc AI và thời hạn link dùng fixture. Kiểm thử đăng nhập thật và cấu hình từ máy chủ nằm ngoài bản xem thử.

[Ảnh desktop sáng](screenshots/all-desktop-light.webp) · [Ảnh desktop tối](screenshots/all-desktop-dark.webp) · [Ảnh mobile sáng](screenshots/all-mobile-light.webp) · [Ảnh mobile tối](screenshots/all-mobile-dark.webp)

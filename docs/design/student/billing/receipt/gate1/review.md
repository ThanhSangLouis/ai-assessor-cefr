# SCRUM-175 · Gate 1 · Biên nhận thanh toán

Màn đại diện dành cho sinh viên xem đơn của mình tại `/billing/orders/{order_id}/receipt`. Chủ dự án **đã duyệt Gate 1 cho [R04 · desktop sáng 1440 × 758](receipt-paid-desktop-light-r04.png)** ngày 06/12/2026 và yêu cầu làm tiếp Gate 2. Phạm vi duyệt là ảnh R04 với sidebar sinh viên theo common. Hai ảnh lịch sử R02/R03 và ghi chú R03 đã được sao lưu, đối chiếu SHA-256 rồi chuyển ra khỏi repo.

## Tự review R04

| Phát hiện | Sửa và kiểm lại |
| --- | --- |
| Ảnh nguồn trải toàn chiều ngang, thiếu sidebar sinh viên. | Ghép sidebar 256 px từ ảnh chuẩn `/credits`, giữ logo, thứ tự mục, mục **Lượt của tôi** đang chọn và khối tài khoản ở chân sidebar. |
| Bản thử 1440 × 900 còn dải trống 142 px ở đáy sau khi nội dung thu về chiều rộng 1184 px. | Chọn khung 1440 × 758 để giữ tỷ lệ ảnh nguồn và tránh dải trống. Đọc lại ở 1×, tiêu đề, nút in, mã đơn, số tiền, bảng giao dịch và link hỗ trợ đều hiển thị trọn. |

Ảnh mới ghép lại phần nội dung từ [bản logo SpeakUp](SpeakUp_02_Bien_nhan_thanh_toan.png) với sidebar chuẩn. Nội dung và minh họa giữ theo ảnh nguồn, gồm lỗi chữ “SpockUp” ở ô bên bán đã ghi trong phần đối chiếu. Đã mở PNG R04 để kiểm trực quan sau khi kết xuất bằng Edge/Chromium ở 1×. SHA-256 `ac8869ec1999d7ee5a97bdcfcc6f42fc25ad6e4f6dfb85f25dacacd5344fb6b7`. Nhật ký dưới đây ghi các quyết định đã thực hiện ở R02. Contract server và inventory tiếp tục áp dụng khi triển khai.

## Bố cục và thứ tự đọc

- Giữ sidebar 256 px, logo và mục **Lượt của tôi** đang chọn. Tiêu đề 38 px và lề nội dung 32 px theo ảnh `/credits`. Dùng Poppins cho nội dung, Roboto cho sidebar và chữ đơn cách cho mã, cùng nền xanh xám, thẻ bo góc và palette của `/credits`.
- Thẻ trắng 760 px dành cho biên nhận. Đọc từ mã đơn và nhãn **Đã thanh toán** đến tổng tiền, bảng chi tiết, đối soát giao dịch và ghi chú về giá trị biên nhận. Tên gói nằm trong bảng. Số lượt và tiền canh phải, nhãn thời gian phân biệt đặt đơn với thanh toán.
- **In hoặc lưu PDF** là nút cam duy nhất, cao 44 px. Đường quay về `/credits` nằm trước tiêu đề. Cột hỗ trợ rộng 336 px, tách khỏi nội dung biên nhận để người xem tìm cách xử lý sự cố và giữ vùng in tập trung vào chứng từ.
- D102 được thể hiện bằng thông tin không hoàn tiền, bù lượt theo điều khoản khi có sự cố và hướng dẫn gửi mã đơn qua email. Link điều khoản dẫn tới `/payment-terms`, nơi đã có các trường hợp bù lượt cụ thể.

## Tự review và chỉnh sửa

| Tiêu chí | Phát hiện ở R01 | Sửa và kiểm lại ở R02 |
| --- | --- | --- |
| Bố cục, tỷ lệ, khoảng trắng | Thẻ chính rộng 780 px và còn nhiều khoảng trống dưới ghi chú. Cột hỗ trợ hẹp hơn. | Chia 760 / 24 / 336 px, rút 28 px chiều cao thẻ chính. Mở lại PNG, thấy hai cột vẫn cùng trục trên, footer chứng từ và thân thẻ tách biệt rõ. |
| Typography, thứ tự đọc | Tên gói lặp cạnh tổng tiền và trong bảng. | Giữ một tên gói trong bảng và đặt tổng tiền 38 px trong dải riêng. Mở lại ảnh, các dấu tiếng Việt, mã, nhãn cột và ngày giờ đều đọc được, các nhóm không đè lên nhau. |
| Màu, trọng tâm và hành động chính | Dải tổng tiền màu đào và hai nút cam cùng hút mắt. | Dùng nền xanh xám nhạt cho tổng tiền. Giữ cam đậm cho nút in và liên kết hỗ trợ nhỏ. Nhãn xanh có cả dấu kiểm lẫn chữ. Tính tương phản từ token, chữ trắng trên nền nút đạt 4,54:1 và chữ phụ trên nền thẻ đạt 6,36:1. |
| Dễ dùng, common và khả thi | Nút email ngang cả cột khiến hành động hỗ trợ trông ngang cấp với in. | Đặt hướng dẫn gửi mã ngay trên liên kết email, đưa điều khoản xuống dưới đường phân cách. Đối chiếu ảnh chuẩn và CSS common, kiểm lại sidebar, điều hướng active, nhịp lề và phân cấp thẻ. Template có sẵn bảng, metadata, nhãn đã trả, nút in và đường quay về. |

**R01 bị loại.** R02 là bản đã trình Gate 1, sau đó được thay bằng R03. Đã mở và đối chiếu trực quan R01 và R02 với ảnh `/credits`. PNG R02 được kết xuất từ bản vẽ tĩnh bằng Edge/Chromium ở 1×. Bản vẽ dùng SVG logo từ `common-chrome.js`, biểu tượng từ `icons.svg`, webfont và palette từ repo.

**Brief bản vẽ** · Desktop sáng 1440 × 900, sidebar sinh viên theo `/credits`, biên nhận paid một gói lẻ, bố cục thẻ chứng từ và cột hỗ trợ D102. Dùng fixture lặp lại được, giữ chức năng in hiện hành và tránh dùng dữ liệu cá nhân thật.

## Dữ liệu và hành vi khi tích hợp

| Trên ảnh | Nguồn server và lưu ý |
| --- | --- |
| Mã đơn, trạng thái | `order.order_id`, `order.status`/`order.status_name`. Route chỉ trả biên nhận cho `paid`. Trạng thái `credited` là thông tin riêng của đơn. |
| Ngày đặt, ngày thanh toán | `order.created_at`, `order.settled_at` qua bộ lọc `vn_time` theo giờ Việt Nam. |
| Gói, số lượt, tiền | `order.plan_name`, `order.runs`, `order.amount_vnd` qua bộ lọc `vnd`. Ảnh dùng fixture `DL261202C3F4A5`, gói 10 lượt, 19.000 đ từ thiết kế `/credits`. |
| Cổng/phương thức, mã giao dịch | `order.gateway_title`, `order.reference`, cờ `test`. Ảnh gọi đúng tên trường là **Cổng thanh toán** và minh họa payOS. `order_view` trả tên cổng theo cấu hình triển khai hiện tại, chưa có trường phương thức riêng hoặc cổng lịch sử theo từng đơn. Mã giao dịch và giờ thanh toán là fixture. |
| Bên mua, bên bán | Tên bên mua phải lấy từ server. Template hiện dùng `account.display_name`, đúng khi sinh viên xem đơn của mình. Khi admin xem đơn người khác, giá trị đó là tên admin. Cần lấy tên theo `buyer_id` cho ca admin. Ảnh dùng tên giả **Học viên mẫu**. Bên bán **SpeakUp** theo template. |
| In hoặc lưu PDF, quay về | Giữ `data-print` gọi `window.print()` và đường quay về `/credits`. Giữ vùng in riêng theo `pay_stage.css`. |
| Hỗ trợ, điều khoản | Link email trên ảnh cần `get_settings().support_email`/`AICEFR_SUPPORT_EMAIL` từ server. Route hiện chưa cấp trường này cho template biên nhận. `/payment-terms` đã dùng cấu hình đó và hướng người mua tới quản trị viên nếu thiếu email. Ảnh minh họa trường hợp đã cấu hình email. |

## Inventory và giới hạn Gate 1

| ID | Điều kiện và hành vi hiện tại | Ảnh, đối tượng và giao diện | HTML |
| --- | --- | --- | --- |
| BR01 | Sinh viên là người mua, `paid`, cổng live. Xem biên nhận, quay về hoặc mở hộp thoại in. Hỗ trợ theo cấu hình như ghi ở trên. | R02, desktop sáng 1440 px. | Chưa làm |
| BR02 | `paid`, cổng thử. Template gắn nhãn thử và ghi chú về giá trị thanh toán. | Chưa làm, cùng vai trò và bố cục dự kiến. | Chưa làm |
| BR03 | `paid`, lượt chưa cộng hoặc đã cộng. Route trả biên nhận trong cả hai trường hợp. Nguồn fixture R02 có `credited: false`. | R02 chỉ thể hiện thanh toán. Chưa khảo sát biến thể theo ví, gói tháng và nâng cấp. | Chưa làm |
| BR04 | `paid`, mã giao dịch hoặc ngày thiếu hiển thị gạch ngang. Tên hoặc mã dài có khả năng xuống dòng. | Chưa làm dữ liệu biên, chưa kiểm nội dung dài hoặc thiếu email hỗ trợ. | Chưa làm |
| BR05 | Đơn không tồn tại hoặc chưa `paid` trả 404. Đơn `paid` của người khác trả 403 cho người xem không phải admin. Chưa đăng nhập chuyển 303 tới login, giữ route ở `next`. | Chưa làm các phản hồi route, không có biên nhận cho 303/403/404. | Chưa làm |
| BR06 | Admin có quyền xem đơn đã thanh toán. Cần đối chiếu danh tính bên mua. Route kiểm người mua theo ID, nên ca người mua là giảng viên cũng có thể vào. | Hai vai trò nằm ngoài ảnh sinh viên. | Chưa làm |

Ảnh tĩnh chỉ xác nhận bố cục và copy ở desktop sáng. Mobile, theme tối, bản in/PDF thực, điều khiển bàn phím, focus, trình đọc màn hình, chuyển trang, email, tải/lỗi mạng và render dữ liệu server chưa kiểm. Bố cục có thể dùng lại phần tử và asset hiện hành. Việc đối chiếu contract ở trên là đọc mã nguồn, chưa chạy app.

## Nguồn và mốc làm việc

- [Ảnh chuẩn /credits](../../../credits/screenshots/ready-desktop-light.png), [token /credits](../../../credits/credits-mockup.css), [handoff /credits](../../../credits/implementation-handoff.md), [fixture /credits](../../../credits/credits-mockup.js).
- [Common imports](../../../../shared/common-imports.css), [common shell](../../../../shared/common-shell.css), [common chrome](../../../../shared/common-chrome.js), [CSS app](../../../../../../src/aicefr/api/static/style.css).
- [Template hiện tại](../../../../../../src/aicefr/api/templates/billing_receipt.html), [route biên nhận](../../../../../../src/aicefr/services/core/billing/billing_api.py#L488), [D102](../../../../../sources/research-preparation/21_week1_decision_log.md#L123).
- Baseline Git `aa112fea16e7f59728336061e0a4b150d065a104`. Hồ sơ hiện nằm trong repo chính trên nhánh `ui/thang/SCRUM-174` theo chỉ dẫn của chủ dự án. Quy trình được đọc từ [UI_DESIGN_RULE.md](../../../../../plan/UI_DESIGN_RULE.md).
- Nhật ký AI đã ghi ở dòng 31, sheet Thắng, trong workbook W12 đang sử dụng tại checkout gốc.
- PNG R02 · SHA-256 `93c1f6c7e55f62b6010a0a99f431bb74220cc2539d89c40f4952bc6e693c9b37`.

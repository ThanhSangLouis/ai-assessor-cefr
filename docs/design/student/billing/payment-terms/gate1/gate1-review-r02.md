# SCRUM-176 · Gate 1 · Điều khoản mua lượt

**Revision r02 · 06/12/2026 · Đã duyệt Gate 1**

[Ảnh desktop sáng 1440 × 1200 px](payment-terms-desktop-light-r02.png) · SHA-256 `8853509b47d95ffc7f969e37df32f83df07f3342b823097a58cd834d8b9e5b61`

Chủ dự án duyệt r02 ngày 06/12/2026 và yêu cầu dọn tệp thừa trước khi tiếp tục Gate 2.

## Bối cảnh và kiểm tra phạm vi

Sinh viên đang đọc `/payment-terms` từ khu vực Lượt của tôi. Mốc đọc source là `aa112fea16e7f59728336061e0a4b150d065a104`. Checkout hiện mở ở `ui/thang/SCRUM-174`, cùng HEAD với nhánh `ui/thang/SCRUM-176`. Ảnh và hồ sơ nằm trong checkout hiện tại.

- Chuẩn hình ảnh là [desktop sáng của /credits](../../../credits/screenshots/ready-desktop-light.png), [CSS token của /credits](../../../credits/credits-mockup.css) và [handoff /credits](../../../credits/implementation-handoff.md).
- Khung và component tham chiếu `common-imports.css`, `common-shell.css`, `common-chrome.js`, `base.html`, `style.css` và `pay_stage.css`. Ảnh dùng ngôn ngữ thị giác của shell chung. Khi dựng có thể dùng lại site nav, font Poppins/Roboto, sprite, thẻ, danh sách và liên kết đang có. Icon minh họa trong ảnh có thể ánh xạ sang các symbol cùng nghĩa như `lock`, `file-check`, `refresh`, `check` và `shield`.
- Email `hotro@speakup.fit` lấy từ fixture `tests/test_d099_payment_safety.py`. 15 phút là `PENDING_MINUTES` do route truyền vào. “Học viên mẫu” là tên minh họa từ `/credits`.

| ID | Điều kiện và vai trò | Nội dung và hành động | Ảnh và kết quả | HTML |
| --- | --- | --- | --- | --- |
| PT01 | Sinh viên, có cấu hình email | Ba điều chính, ba tình huống xử lý, bảy mục cần biết. Email mở trình gửi thư qua `mailto:`. Liên kết quay về `/credits`. | r02, desktop sáng 1440 px, đã xem đủ trang | CHƯA LÀM |
| PT02 | Sinh viên, email cấu hình rỗng | Cùng nội dung, hướng dẫn gửi mã đơn cho quản trị viên theo template. Về `/credits`. | CHƯA LÀM | CHƯA LÀM |
| PT03 | Khách hoặc vai trò khác, route công khai dùng `optional_account` | Cùng điều khoản, shell theo vai trò. Nhánh liên hệ theo cấu hình. `/credits` có kiểm tra truy cập riêng. | CHƯA LÀM | CHƯA LÀM |

Loading, kết quả giao dịch, validation, pending form, retry và draft là N/A cho trang đọc tĩnh. PT01 được chọn cho Gate 1. Theme tối, mobile, hai nhánh ngoài màn đại diện và hành vi tương tác đều CHƯA KIỂM.

## Tự review và chốt ảnh

Thứ tự đọc từ lối quay về và tên trang xuống ba điều tóm tắt, các tình huống được cộng/trả lượt, rồi các điều kiện chi tiết. Ba cột tóm tắt mượn nhịp ngang của ví /credits. Hai phần dài xếp một cột và dùng đường phân cách mảnh để sinh viên dò từng mục. Ô màu đào đánh dấu điều khoản không hoàn tiền. Dải xanh nhạt đặt hướng dẫn liên hệ ngay sau các trường hợp cần hỗ trợ. Nhãn “Lượt mua lẻ không hết hạn” phân biệt rõ với thời hạn gói tháng ở dưới.

| Quan sát ở r01 | Sửa ở r02 | Kiểm lại PNG cuối |
| --- | --- | --- |
| Ba ô đầu có cùng mức nhấn, khó lướt tới quy định không hoàn tiền. | Dùng nền đào riêng cho ô không hoàn tiền và giữ tiêu đề đậm. | Ba điều cùng hàng, cảnh báo nổi rõ nhờ cả nền lẫn nhãn chữ. |
| Tile cam lặp ở mọi dòng, tranh sự chú ý với thao tác liên hệ. | Dùng icon nét xanh đậm cho danh sách “Cần biết” và giữ nền mint cho email. | Nhìn ra điểm liên hệ và đọc lần lượt các dòng theo vạch phân cách. |
| Đoạn gói tháng trải dài gần sát mép phải. | Giãn đoạn thành ba dòng, ngắt tại ranh giới câu. | Đọc được thời hạn, chu kỳ, gia hạn và câu “Không tự trừ tiền.” |
| r01 xuất 1398 × 1125 px. | Xuất lại r02 về đúng khổ 1440 px, giữ tỷ lệ. | Mở lại PNG 1440 × 1200, đủ đầu và cuối trang, lề và nét chữ đọc được ở 100%. Shell minh họa hẹp hơn khoảng 13 px so với mẫu 256 px. |

r01 bị loại. Đã xem PNG cuối và đối chiếu phân cấp chữ, khoảng trắng, thứ tự đọc, màu, các mục điều khoản và khả năng dùng component hiện có. Màu và kích thước trong PNG dùng để duyệt hướng. Giá trị CSS chuẩn lấy từ source.

## Đối chiếu nội dung

- **D102.** Bản hiện tại khớp phần không hoàn tiền và bù bằng lượt khi thiếu lượt sau 30 phút hoặc trả trùng. Khi có cấu hình, template tạo liên kết email hỗ trợ. Khi cấu hình rỗng, template rơi vào câu “cho quản trị viên”, khác với chỉ dẫn gửi email của D102. Ảnh thể hiện nhánh có cấu hình bằng fixture.
- **D106 và D107.** Tiêu đề “1 bài nói = 1 lượt” khớp D106 mục 5 và thể hiện lượt chấm. D106 ban đầu để đoạn đọc AI miễn phí. D107 thay phần này và quy định một đoạn đọc AI đã gồm trong lượt chấm, đoạn đọc thêm mặc định tính 1 lượt. Template hiện ghi “Mỗi đoạn đọc AI cũng 1 lượt”, bỏ trường hợp đã gồm. Ảnh diễn đạt theo D107 và mức mặc định. Code dùng giá cấu hình `passage_runs` cho trường hợp tính thêm, nên con số trên ảnh chưa xác nhận một cấu hình runtime cụ thể.
- **Route hiện hành.** `pages.py:272` render template với `here="credits"`, tài khoản tùy chọn, thời hạn link và email hỗ trợ từ nguồn hiện có. Ảnh chuyển liên kết “Về Lượt của tôi” lên trên tiêu đề để sinh viên tìm thấy ngay. Các nhóm nội dung giữ đủ theo template.

## Giới hạn và nguồn sinh ảnh

Ảnh tĩnh dùng để duyệt hiển thị. Điều hướng, `mailto:`, focus, trình đọc màn hình, độ tương phản theo CSS thật, responsive và cấu hình máy chủ chưa được kiểm bằng runtime.

Dùng công cụ imagegen tích hợp. r01 có ID `exec-63dbe35c-23bf-4701-a0dd-0852b12e19e0`, r02 có ID `exec-66741d3e-2bb3-44f2-889c-18dc9f98305a`. Ảnh trình Gate 1 được xuất lại theo tỷ lệ từ ảnh r02.

### Prompt r01

```text
Use case: ui-mockup. Generate a high fidelity flat screenshot of the SpeakUp student page "Điều khoản mua lượt", as one complete desktop light page. Input image is approved /credits style and common shell reference only. Match its precise left sidebar visually, width 256 at 1440 wide, all the same navigation and logo and bottom sample account, Lượt của tôi selected. Content frame x=288 to 1408, title in Poppins 38 bold, body Poppins 15–16, large clear Vietnamese, #eef2fb canvas, navy #141d37, muted #4b5d78, white and #f7f9fe surfaces, #dce4f1 rules, 16px rounded corners, subtle shadows and orange #b83a0b on peach for icons/actions, soft mint for support. One editorial layout. Top discreet arrow-left text link "Về Lượt của tôi", large title "Điều khoản mua lượt", then a white 3-column summary strip with vertical hairlines and matching outline icon tiles. Their exact text:
"1 bài nói = 1 lượt"
"Đã gồm AI viết lại bài đó và một đoạn đọc AI. Đoạn đọc thêm tính 1 lượt."
"Lượt mua lẻ không hết hạn"
"Lượt mua nằm trong ví đến khi bạn dùng."
"Không hoàn tiền"
"Lượt đã mua không đổi lại thành tiền. Xem kỹ gói trước khi trả."
Next full-width card titled "Khi có sự cố, bạn được trả lượt", three rows with green checks and this exact copy:
"Bài không ra kết quả: lượt đã giữ được trả lại hết."
"Đã trả nhưng lượt chưa vào ví sau 30 phút: cộng đủ lượt của gói."
"Trả hai lần cho cùng một gói: lần trả thừa được cộng thành lượt."
At the foot of that card, inset mint contact row with mail outline icon and the exact text "Gửi mã đơn trên biên nhận tới hotro@speakup.fit." Underline the email part.
Next full-width card titled "Cần biết", seven orderly icon list rows, verbum:
"Trả bằng chuyển khoản VietQR qua payOS. SpeakUp không giữ số thẻ hay số tài khoản của bạn."
"Link thanh toán mở trong 15 phút. Quá hạn thì đặt lại."
"Lượt miễn phí làm mới mỗi tháng. Bản ghi trong lộ trình miễn phí trong giới hạn mỗi ngày."
"Gói tháng dùng trong 30 ngày, mỗi lúc một gói. Bài dư khi hết hạn không cộng sang tháng sau. Hết bài thì mua thêm lượt lẻ. Gia hạn được trong 3 ngày cuối, gói mới chạy tiếp khi gói cũ hết. Không tự trừ tiền."
"Biên nhận xác nhận đã trả, không phải hoá đơn VAT."
"Lượt thuộc tài khoản đã mua, không chuyển nhượng, không đổi ra tiền."
"Thấy giao dịch lạ? Báo ngay để khoá và kiểm tra."
Keep all rows in order with ample spacing, 24px outer card padding and a clear footer margin. Use one continuous canvas about 1440 wide by 1160 tall, with legible typography at 100% zoom. Fit all content. No browser frame, no browser chrome, no artwork or extra words. Accuracy of all typography, punctuation and Vietnamese diacritics is critical.
```

### Prompt r02

```text
Use case: precise-object-edit, high fidelity desktop UI screenshot. Revise the first input image, which is the prior draft of the SpeakUp page "Điều khoản mua lượt". The second input, approved /credits, is solely a style reference for exact sidebar proportions, solid canvas color, icon scale, margins and typography. Preserve ALL exact Vietnamese text and every existing section and row of the FIRST input. Preserve reading order, left aligned orientation, muted navy professional Poppins and Roboto UI style, light blue gray page and rounded panel architecture. Set flat uniform #eef2fb background, no grain or vignette, same as approved /credits. Make the common sidebar 256/1440 of canvas width and align main panels at x=288 and right edge x=1408 at 1440px; same logo and labels and spacing as the second input; account stays pinned to bottom of screenshot. Keep a slight warm tint on the third summary cell with its no-refund headline in dark ink, keep the other two cells white. Slightly reduce icon tile size in the three summaries. Use a refresh outline icon within the first incident heading tile, plain green check marks for rows, and retain the pale mint email strip with an underlined email to aid scanning. In the Cần biết section make row icons simple muted navy outline icons without tinted tile backgrounds so they are secondary to the support action, with more room and line spacing for the four-sentence Gói tháng paragraph; give that paragraph about three lines, break after sentences where possible. Fit every row in the continuous screenshot with generous lower margin. Make sure to preserve the exact text "1 bài nói = 1 lượt", "Không hoàn tiền", "Lượt mua lẻ không hết hạn", "Gửi mã đơn trên biên nhận tới hotro@speakup.fit.", the original explanation with "30 phút", both "15 phút" and "30 ngày", "3 ngày cuối", and all the original supporting text without abbreviation or omission. Main title "Điều khoản mua lượt", subtitle absent. Keep the only back link "Về Lượt của tôi" above the title. Use a 1440-width base in desktop light, landscape about 1.2:1. Export a single complete screenshot, no device frame.
```



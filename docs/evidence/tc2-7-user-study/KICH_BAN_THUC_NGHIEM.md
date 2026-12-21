# Kịch bản thực nghiệm người dùng

**Trạng thái:** công cụ đã có trong hệ thống (SCRUM-209). Bản này theo kế hoạch ngày 14/12/2026 của Nguyên: 30 người, hai vòng, lịch 15–23/12. Bản 12/12 đã thay bản soạn ngày 28/11/2026 (buổi có người hướng dẫn ngồi cạnh, có nhóm giảng viên).

**Mục tiêu:** đo xem người học thật có **tự** làm được các việc chính trên SpeakUp không, mất bao lâu, vấp ở đâu, hài lòng tới mức nào (SUS); sửa theo phản hồi rồi đo lại.

**Đích theo rubric TC2.7 mức 5:** ≥ 10 người dùng mục tiêu thật (không chỉ bạn cùng lớp), tỷ lệ hoàn thành ≥ 90 %, SUS ≥ 80, ít nhất một vòng cải tiến có đo lại và so trước/sau.

## 1. Cách chạy: người tham gia tự làm, không ai ngồi cạnh

1. Nhóm gửi đường link `https://speakup.fit/usability?round=1` (vòng 2 đổi thành `round=2`), hoặc người tham gia bấm **Tham gia thử nghiệm** trên trang chủ (vòng 1). Vòng 1 bấm Bắt đầu thì mở trang Đăng ký; vòng 2 dành cho người đã có tài khoản nên mở trang Đăng nhập.
2. Người tham gia đọc trang giới thiệu, tích "Tôi đồng ý tham gia", bấm **Bắt đầu**. Cần tài khoản Google (Gmail): một người chỉ một tài khoản, không lập nhiều tài khoản email để làm lại.
3. Mỗi việc tự mở đúng trang của nó. Khung **Thực nghiệm** nêu mục tiêu và cách làm ngay trên màn hình. Bấm **Chỉ vị trí** để đánh dấu nút hoặc ô cần dùng. Khung có thể thu gọn, chuyển vị trí và mở lại. Nếu đi nhầm trang, bấm **Mở màn hình** để quay lại. Số bước trên khung tính cả phiếu cuối buổi.
4. Hệ thống tự nhận ra việc đã xong từ dữ liệu sản phẩm (bảng dưới) và chuyển sang việc kế. Sau mỗi việc, người tham gia có thể nhập góp ý rồi bấm **Gửi**, hoặc để trống và bấm **Làm tiếp**.
5. Kẹt thì bấm **Bỏ qua** (tính là "không hoàn thành").
6. Bấm **Mở phiếu** để trả lời 10 câu SUS ngay trong SpeakUp. Sau 5 câu đầu, bấm **Tiếp tục**. Có thể **Quay lại** để sửa câu trả lời hoặc thêm góp ý ở cuối phiếu. Bấm **Gửi đánh giá** và chờ thông báo **Đã gửi đánh giá**.
7. Người tham gia có thể bấm **Dừng** bất cứ lúc nào; những gì đã ghi vẫn giữ.

Chỉ sinh viên tham gia.

**Minh họa SCRUM-231** — [Chỉ vị trí trên điện thoại](img/SCRUM-231-signup.png) · [Nút ghi âm](img/SCRUM-231-microphone.png) · [Phiếu SUS](img/SCRUM-231-sus.png). Ảnh chụp trên máy local với trạng thái thử. Khi so sánh hai vòng, cần ghi rõ phiên bản hướng dẫn và tiêu chí hoàn thành S7 của từng vòng.

**Người tham gia: 30 sinh viên, hai nhóm khác nhau.**

| | Vòng 1 | Vòng 2 |
| --- | --- | --- |
| Ai làm | 15 người nhóm A | 15 người nhóm B, khác nhóm A |
| Mời bao nhiêu | 18 người, phòng có người bỏ ngang | 18 người |
| Link | `round=1` | `round=2` |
| Giao diện | Bản đang chạy trên production khi vòng 1 bắt đầu; ghi mã commit vào biên bản | Đúng bản của vòng 1, chỉ thêm các sửa ngày 20–21/12 |

Vòng 2 không dùng lại người của vòng 1: người đã vào lớp thì hệ thống bỏ qua S2, và S1 của họ là đăng nhập chứ không phải tạo tài khoản, nên không so được với vòng 1; người làm lần hai đã quen đường, kết quả tốt lên nhờ quen chứ không nhờ bản sửa.

Hai nhóm giống nhau về thành phần: xếp danh sách người đồng ý theo năm học và ngành, rồi chia xen kẽ A, B, A, B. Mỗi nhóm có **ít nhất một nửa là người ngoài lớp** (khoá dưới, khoa khác, trường khác, người đang ôn thi chứng chỉ tiếng Anh). Trang quản trị và CSV ghi tên và email tài khoản của người tham gia (để nối với danh sách mời); CSV đó không đưa lên Git. Danh sách đưa vào báo cáo dùng mã `P01`, `P02`… với các cột:

| Mã | Vòng | Năm học | Ngành, nơi học | Cùng lớp với nhóm? | Tự đánh giá tiếng Anh |
| --- | --- | --- | --- | --- | --- |
| P01 | 1 | Năm 3 | CNTT, HCMUTE | Không | B1 |

(Dòng trên là ví dụ.)

**Nhóm làm gì trong lúc chạy:** không ai chỉ cách bấm. Người tham gia hỏi "bấm ở đâu" thì trả lời "Bạn đọc khung ở góc màn hình nhé". Lỗi kỹ thuật (không thu được âm, trang lỗi) được giúp sửa nhưng ghi vào biên bản, tách riêng với lỗi do giao diện khó hiểu. Mỗi khung giờ không quá 6–7 người để máy chấm không nghẽn. Mỗi tối mở Quản trị → Thực nghiệm, ghi số người đã làm, số người bỏ ngang và sự cố hệ thống nếu có.

**Quan sát trực tiếp 2 người mỗi vòng** qua Google Meet: người tham gia chia sẻ màn hình, vừa làm vừa nói to điều mình đang nghĩ; người quan sát tắt mic, chỉ ghi chép, không nhắc; ghi hình nếu người tham gia đồng ý. Hai người này vẫn dùng link thực nghiệm nên số liệu của họ vẫn được tính.

**Chuẩn bị:** một lớp thực nghiệm đang bật mã vào lớp (Giảng viên → Lớp học → bật mã). Rồi nhập mã đó ở Quản trị → Thực nghiệm, ô "Mã lớp hiện cho người tham gia": khung việc hiện mã ở việc Vào lớp, người tham gia không phải tìm. Không cần tạo tài khoản trước: người mới tự đăng ký (việc S1). Khi bật thu phí, 3 lượt miễn phí chỉ mở sau khi xác minh email (D101), nên dặn người tham gia xác minh email ngay sau khi đăng ký; chưa xác minh thì S3 không nộp được. Người đã có tài khoản bấm Bắt đầu khi chưa đăng nhập thì S1 tính xong lúc họ đăng nhập; người đã đăng nhập sẵn thì S1 không tính. Người đã ở trong lớp thì S2 không tính.

**Tin nhắn gửi người tham gia** (Zalo, Messenger hoặc email; thay chỗ trong ngoặc vuông trước khi gửi):
- **Tin 1, lời mời** (gửi tối 14/12): nhóm làm đồ án SpeakUp, nhờ dùng thử khoảng 15–20 phút trên máy của mình, vào một khung giờ tự chọn (9h, 14h hoặc 20h) trong các ngày 15–19/12 hoặc 22–23/12; nhóm kiểm tra phần mềm, không kiểm tra người làm; người tham gia được gán mã ẩn danh, báo cáo không có tên hay email. Đồng ý thì nhắn lại "OK" kèm ngày và khung giờ, năm học, ngành và trường.
- **Tin 2, hướng dẫn** (gửi đúng khung giờ đã hẹn): link `https://speakup.fit/usability?round=[1 hoặc 2]` và mã lớp. Chuẩn bị: máy tính hoặc laptop với Chrome hoặc Edge, không dùng điện thoại; có micro và chỗ yên tĩnh; mở sẵn hộp thư email để bấm link xác minh sau khi tạo tài khoản; dành 20 phút liền, làm một mình. Cách làm: tích đồng ý, bấm Bắt đầu, làm theo khung ở góc màn hình; kẹt thì bấm Bỏ qua hoặc Dừng; cuối buổi có 10 câu hỏi ngắn và một ô góp ý, đọc kỹ từng câu. Không đóng tab giữa chừng; lỡ đóng thì mở lại đúng link trên cùng trình duyệt.
- **Tin 3, cảm ơn** (sau khi làm xong): muốn xoá dữ liệu thì báo email tài khoản đã dùng.

## 2. Các việc và cách hệ thống nhận ra đã xong

| Mã | Mục tiêu (khung việc hiển thị) | Xong khi | Thời gian chuẩn |
| --- | --- | --- | --- |
| S1 | Hãy tạo tài khoản SpeakUp bằng Google. | Tài khoản đăng nhập trên trình duyệt này được tạo hoặc liên kết Google **sau** lúc bắt đầu, hoặc người bắt đầu khi chưa đăng nhập đăng nhập vào tài khoản Google có sẵn (vòng 2, hoặc làm lại vòng 1). Chỉ tài khoản có Google mới được tham gia: tài khoản email và mật khẩu phải liên kết Google trước (khung việc có nút Liên kết Google) | 2 phút |
| S2 | Thầy cô gửi bạn mã lớp trong lời mời tham gia. Hãy vào lớp đó. | Nhật ký có `class.join` của tài khoản | 1 phút |
| S7 | Hãy học một bài trong lộ trình học của bạn. | Nộp lượt nói ở bước 3 hoặc một bước sau đó của bài học; bài có ít hơn 3 bước thì nộp ở bước cuối. Đạt hay chưa đạt đều tính | 5 phút |
| S3 | Hãy làm một bài nói để hệ thống đánh giá trình độ, rồi chờ xem điểm. | Có bài nộp mới **đã chấm xong** (có band) | 4 phút |

Thứ tự hiện là S1, S2, S7, S3; mã giữ nguyên để phiên cũ vẫn đọc được. S4 (đọc band), S5 (luyện lại lỗi) và S6 (xem tiến bộ) đã bỏ tháng 12/2026; phiên cũ đang dở ở các việc này được bỏ qua.

**Thời gian** của một việc tính từ lúc khung việc hiện nó tới lúc dữ liệu cho thấy đã xong. Quá 2 lần thời gian chuẩn thì tính "không hoàn thành", như khi người quan sát dừng lại.

Thời gian chuẩn là thời gian nhóm làm thử cộng khoảng 100 %. Chạy thử với 2 người và một tài khoản mới tinh trước vòng 1, chỉnh nếu lệch xa (sửa ở `src/aicefr/research/usability.py`).

## 3. Số liệu thu và nơi xem

Quản trị → **Thực nghiệm** (`/admin/usability`), lọc theo vòng:

| Chỉ số | Cách tính | Đích |
| --- | --- | --- |
| Tỷ lệ hoàn thành | Việc xong trong 2× thời gian chuẩn / số việc đã kết thúc | ≥ 90 % |
| Thời gian | Trung vị từng việc | So với thời gian chuẩn |
| SUS | Thang 0–100, công thức Brooke (1996) | ≥ 80 |

Với SUS, báo cả trung bình, trung vị và số phiếu. **Quy tắc loại phiếu** (chốt 15/12/2026, trước khi xem số liệu vòng 1): không loại phiếu vì điểm cao hay thấp. Hệ thống chỉ nhận phiếu đủ mười câu, mỗi câu 1–5, sau khi đã qua hết các việc, mỗi phiên một phiếu (`usability_api.submit_sus`). Chỉ loại:

- phiếu của buổi chạy thử và của tài khoản thử của nhóm;
- phiếu của người không đúng đối tượng: thành viên nhóm, người đã dùng SpeakUp trước buổi thử;
- phiếu thứ hai trở đi của cùng một tài khoản trong một vòng (giữ phiếu đầu).

Số phiếu bị loại và lý do ghi vào biên bản vòng.

Việc bị bỏ dở (người tham gia đóng trình duyệt giữa chừng) **không** được tính vào tỷ lệ; trang quản trị đếm riêng ở dòng "Việc đang làm dở (chưa tính)" để báo cáo nêu rõ.

Trang quản trị và CSV chỉ tính người **đã gửi phiếu**; người làm dở không hiện. Hai tệp CSV (nút trên trang): người tham gia (mỗi người một dòng: tên, email, kết quả và thời gian từng việc, 10 câu phiếu, điểm SUS, góp ý) và bài nộp (band của mô hình, band giảng viên, thời gian chấm).

## 4. Phiếu SUS

10 câu của Brooke (1996), viết lại bằng lời thường nhưng giữ thứ tự và chiều (câu lẻ khen, câu chẵn chê), mỗi câu 1 (không đồng ý) đến 5 (đồng ý):

1. Tôi muốn dùng SpeakUp thường xuyên.
2. SpeakUp rắc rối hơn mức cần thiết.
3. SpeakUp dễ dùng.
4. Tôi cần người khác chỉ mới dùng được.
5. Các phần của SpeakUp ăn khớp với nhau.
6. Có nhiều chỗ làm tôi bối rối vì không giống nhau.
7. Người mới sẽ biết dùng rất nhanh.
8. Dùng SpeakUp thấy rườm rà, vướng víu.
9. Tôi thấy tự tin khi dùng SpeakUp.
10. Tôi phải học nhiều thứ mới dùng được.

Sau 10 câu có một ô "Góp ý thêm (không bắt buộc)".

**Cách tính:** câu lẻ lấy điểm − 1, câu chẵn lấy 5 − điểm, cộng 10 câu rồi nhân 2,5.

Hai câu mở: "Điều gì khiến bạn khó chịu nhất?", "Bạn muốn sửa gì đầu tiên?".

## 5. Đồng thuận

Trang `/usability` hiển thị và người tham gia tích đồng ý trước khi bắt đầu (lưu thời điểm đồng ý cùng phiên):
- buổi này đánh giá phần mềm, không đánh giá người tham gia;
- ghi thời gian từng việc, việc bỏ qua, câu trả lời phiếu và góp ý, kèm tên và email tài khoản;
- bài nói được chấm và lưu như mọi bài khác, không dùng để huấn luyện mô hình;
- dừng được bất cứ lúc nào; muốn xoá dữ liệu thì báo nhóm (xoá tài khoản xoá luôn các phiên thực nghiệm).

## 6. Sau mỗi vòng: cải tiến

Mỗi vấn đề rút ra từ số liệu và góp ý ghi vào [`cai-tien.md`](cai-tien.md): vấn đề, mã người gặp, số người gặp, mức độ, thay đổi đã làm, PR, kết quả đo lại ở vòng sau. Phản hồi không sửa cũng ghi, kèm lý do. So trước/sau bằng bảng "Kết quả theo vòng" (vòng 1 cạnh vòng 2).

## 7. Lịch

Lịch chốt ngày 14/12/2026, theo báo cáo cuối kỳ.

| Ngày | Việc |
| --- | --- |
| Tối 14/12 | Mời khoảng 36 người, chia nhóm A và B; chốt bản giao diện; chạy thử 2 người, thử một tài khoản mới tinh |
| 15–19/12 | Vòng 1 với nhóm A (`round=1`) theo ngày giờ đã hẹn; nhắc người chưa làm; quan sát 2 người; tối 19/12 tổng hợp |
| 20–21/12 | Chọn 3–5 vấn đề, sửa và mở PR, ghi `cai-tien.md`; phát hành bản sửa ngày 21/12 |
| 22–23/12 | Vòng 2 với nhóm B (`round=2`); quan sát 2 người; tải 3 tệp CSV; biên bản, so trước/sau; xong trước mốc 24/12 |

Đích mỗi vòng: ít nhất 10 người làm xong, tự làm xong ≥ 90 %, SUS ≥ 80. Bản sửa phải lên production trong ngày 21/12; nếu chậm, vòng 2 dồn vào 23/12, nên nhóm B phải hẹn giờ chắc chắn.

**Biên bản mỗi vòng** (đưa vào Phụ lục H của báo cáo): thời gian, hình thức (tự làm từ xa), bản phần mềm đã phát hành, mã lớp; danh sách ẩn danh; bảng kết quả và ba tệp CSV lấy từ trang quản trị; ghi chép quan sát trực tiếp và góp ý, gom theo vấn đề; sự cố hệ thống trong vòng.

## 8. Rủi ro và việc cần chốt

| Rủi ro | Ảnh hưởng | Cách xử lý |
| --- | --- | --- |
| Phát hành chậm (PR cần CI xanh và 1 lượt duyệt) | Vòng 2 dồn vào 23/12, sát mốc 24/12 | Hẹn trước người duyệt cho tối 14/12 và ngày 21/12 |
| Tài khoản mới chưa có lượt, hoặc chưa xác minh email | S3 hỏng dù giao diện không có lỗi | Khi bật thu phí, 3 lượt miễn phí chỉ mở sau khi xác minh email: kiểm production có bật thu phí không, chạy thử bằng một tài khoản mới tinh, dặn xác minh email ngay sau khi đăng ký (Tin 2) |
| Máy chấm nghẽn khi nhiều người nộp cùng lúc | S3 quá giờ dù người dùng làm đúng (S3 chờ tới khi có band) | Chia khung giờ, mỗi khung không quá 6–7 người |
| Người đã nhận lời nhưng không làm | Không đủ 10 người mỗi vòng | Mời 18 người mỗi vòng, nhắc lúc 17h |
| Chỉ có 2 ngày để sửa (20–21/12) | SUS có thể tăng ít | Chỉ sửa chỗ nhỏ, ghi rõ thời gian sửa trong báo cáo |

Chủ dự án cần chốt (trong kế hoạch ngày 14/12 các mục này chưa đánh dấu đã chốt):
- Vòng 1 chạy giao diện nào: phát hành bản React (#248) kèm bản sửa lời, hay giữ giao diện cũ (55d6c89). Giữ giao diện cũ thì không phát hành bản React tới hết vòng 2; các sửa ngày 20–21/12 đi bằng nhánh `hotfix`.
- Có cộng lượt cho thành viên lớp thực nghiệm không, để người tình nguyện không phải tự trả lượt.
- Ai duyệt hai PR phát hành (tối 14/12 và ngày 21/12).

Đã chốt ngày 14/12: lịch theo báo cáo cuối kỳ (vòng 1 15–19/12, sửa 20–21/12, vòng 2 22–23/12). Đã chốt ngày 15/12: quy tắc loại phiếu SUS (mục 3).

# Kịch bản thực nghiệm người dùng

**Trạng thái:** công cụ đã có trong hệ thống (SCRUM-209), **chưa chạy với người thật**. Bản này thay bản soạn ngày 28/11/2026 (buổi có người hướng dẫn ngồi cạnh, có nhóm giảng viên).

**Mục tiêu:** đo xem người học thật có **tự** làm được các việc chính trên SpeakUp không, mất bao lâu, vấp ở đâu, hài lòng tới mức nào (SUS); sửa theo phản hồi rồi đo lại.

**Đích theo rubric TC2.7 mức 5:** ≥ 10 người dùng mục tiêu thật (không chỉ bạn cùng lớp), tỷ lệ hoàn thành ≥ 90 %, SUS ≥ 80, ít nhất một vòng cải tiến có đo lại và so trước/sau.

## 1. Cách chạy: người tham gia tự làm, không ai ngồi cạnh

1. Nhóm gửi đường link `https://speakup.fit/usability?round=1` (vòng 2 đổi thành `round=2`) kèm **mã lớp** của lớp thực nghiệm.
2. Người tham gia đọc trang giới thiệu, tích "Tôi đồng ý tham gia", bấm **Bắt đầu**.
3. Một khung nhỏ ở góc màn hình hiện **một việc mỗi lần**, chỉ ghi mục tiêu, không chỉ chỗ bấm. Khung đi theo sang mọi trang và thu nhỏ được thành nút "Việc 2/5".
4. Hệ thống tự nhận ra việc đã xong từ dữ liệu sản phẩm (bảng dưới) và chuyển sang việc kế. Sau mỗi việc, người tham gia có thể ghi một câu góp ý.
5. Kẹt thì bấm **Gợi ý** (việc tính là "có trợ giúp") hoặc **Bỏ qua** (tính là "không hoàn thành").
6. Xong hết thì điền **phiếu SUS** 10 câu và hai câu mở ngay trong khung.
7. Người tham gia có thể bấm **Dừng** bất cứ lúc nào; những gì đã ghi vẫn giữ.

Chỉ sinh viên tham gia. Lý do: rubric cần 10 người của nhóm người dùng mục tiêu; 2–3 giảng viên cho số liệu quá ít để kết luận. Band giảng viên duyệt trên bài của người tham gia vẫn được đọc để so với band của mô hình (mục 4).

**Chuẩn bị:** một lớp thực nghiệm đang bật mã vào lớp (Giảng viên → Lớp học → bật mã). Không cần tạo tài khoản trước: người mới tự đăng ký (việc S1). Người đã có tài khoản và đã ở trong lớp thì S1, S2 không tính.

## 2. Các việc và cách hệ thống nhận ra đã xong

| Mã | Mục tiêu (khung việc hiển thị) | Xong khi | Thời gian chuẩn |
| --- | --- | --- | --- |
| S1 | Hãy tạo tài khoản SpeakUp cho bạn. | Một tài khoản tạo **sau** lúc bắt đầu đăng nhập trên trình duyệt này | 2 phút |
| S2 | Thầy cô gửi bạn mã lớp trong lời mời tham gia. Hãy vào lớp đó. | Nhật ký có `class.join` của tài khoản | 1 phút |
| S3 | Hãy làm một bài nói để hệ thống đánh giá trình độ, rồi nộp bài. | Có bài nộp mới của tài khoản | 3 phút |
| S4 | Hãy xem kết quả bài vừa nộp. Bạn được band nào? | Người tham gia chọn đúng band của bài mới nhất (hoặc "Chưa thấy kết quả" khi bài còn đang chấm). Chọn sai tính một lỗi | 2 phút |
| S5 | Hãy luyện lại một lỗi mà hệ thống chỉ ra trong bài của bạn. | Mở trang luyện lỗi của bài (`/responses/{id}/drill`, `/retell`) hoặc một bài học/luyện tập (`/practice/lessons/…`, `/practice/passage`, `/practice/phrases`, `/practice/review`) | 3 phút |
| S6 | Hãy tìm xem từ đầu tới giờ bạn đã tiến bộ thế nào. | Mở `/my-progress` hoặc `/responses/{id}/progress` | 1 phút |

**Thời gian** của một việc tính từ lúc khung việc hiện nó tới lúc dữ liệu cho thấy đã xong. Quá 2 lần thời gian chuẩn thì tính "không hoàn thành", như khi người quan sát dừng lại.

Thời gian chuẩn là thời gian nhóm làm thử cộng khoảng 100 %. Chạy thử với 1 người trước vòng 1 và chỉnh nếu lệch xa (sửa ở `src/aicefr/research/usability.py`).

## 3. Số liệu thu và nơi xem

Quản trị → **Thực nghiệm** (`/admin/usability`), lọc theo vòng:

| Chỉ số | Cách tính | Đích |
| --- | --- | --- |
| Tỷ lệ tự hoàn thành | Việc xong không mở gợi ý, trong 2× thời gian chuẩn / số việc đã kết thúc | ≥ 90 % |
| Hoàn thành tính cả trợ giúp | Như trên, tính cả việc có mở gợi ý | So sánh |
| Thời gian | Trung vị từng việc | So với thời gian chuẩn |
| Lỗi | Số lần trả lời sai câu hỏi band, trung bình mỗi việc | Càng thấp càng tốt |
| SUS | Thang 0–100, công thức Brooke (1996) | ≥ 80 |

Việc bị bỏ dở (người tham gia đóng trình duyệt giữa chừng) **không** được tính vào tỷ lệ; trang quản trị đếm riêng ở dòng "Việc đang làm dở (chưa tính)" để báo cáo nêu rõ.

Ba tệp CSV cho báo cáo (nút trên trang): từng việc, phiếu SUS, bài nộp. Cột xem ở [`mau-ghi-chep.csv`](mau-ghi-chep.csv) và [`mau-sus.csv`](mau-sus.csv). Báo cáo và CSV chỉ có mã ẩn danh `P01`, `P02`…, không có tên hay email.

## 4. Mô hình chấm trên bài của người tham gia

Cùng trang, phần "Mô hình chấm trên bài của người tham gia":
- thời gian chấm mỗi bài (từ lúc nộp tới lúc có band), trung vị và lâu nhất;
- band mô hình so với band giảng viên sau khi duyệt: tỷ lệ trùng, tỷ lệ lệch tối đa 1 band.

Phần này là **dữ kiện bổ sung** cho báo cáo, không phải chỉ số TC2.7 và không thay đánh giá độ chính xác của mô hình (thuộc kế hoạch thu dữ liệu riêng, [KE_HOACH_KHAO_SAT.md](../../plan/KE_HOACH_KHAO_SAT.md)). Bài của người tham gia không dùng để huấn luyện mô hình.

## 5. Phiếu SUS

10 câu chuẩn (Brooke, 1996), bản tiếng Việt, mỗi câu 1 (rất không đồng ý) đến 5 (rất đồng ý):

1. Tôi nghĩ tôi sẽ muốn dùng hệ thống này thường xuyên.
2. Tôi thấy hệ thống phức tạp không cần thiết.
3. Tôi thấy hệ thống dễ dùng.
4. Tôi nghĩ tôi cần người kỹ thuật giúp mới dùng được hệ thống này.
5. Tôi thấy các chức năng của hệ thống được gắn kết tốt với nhau.
6. Tôi thấy hệ thống có quá nhiều chỗ không nhất quán.
7. Tôi nghĩ đa số mọi người sẽ học dùng hệ thống này rất nhanh.
8. Tôi thấy hệ thống rất rườm rà, khó dùng.
9. Tôi thấy tự tin khi dùng hệ thống.
10. Tôi phải học nhiều thứ trước khi dùng được hệ thống này.

**Cách tính:** câu lẻ lấy điểm − 1, câu chẵn lấy 5 − điểm, cộng 10 câu rồi nhân 2,5.

Hai câu mở: "Điều gì khiến bạn khó chịu nhất?", "Bạn muốn sửa gì đầu tiên?".

## 6. Đồng thuận

Trang `/usability` hiển thị và người tham gia tích đồng ý trước khi bắt đầu (lưu thời điểm đồng ý cùng phiên):
- buổi này đánh giá phần mềm, không đánh giá người tham gia;
- ghi thời gian từng việc, việc cần gợi ý hay bỏ qua, câu trả lời phiếu và góp ý, gắn với mã ẩn danh;
- bài nói được chấm và lưu như mọi bài khác, dùng để so với đánh giá của giảng viên, không dùng để huấn luyện mô hình;
- dừng được bất cứ lúc nào; muốn xoá dữ liệu thì báo nhóm (xoá tài khoản xoá luôn các phiên thực nghiệm).

## 7. Sau mỗi vòng: cải tiến

Mỗi vấn đề rút ra từ số liệu và góp ý ghi vào [`cai-tien.md`](cai-tien.md): vấn đề, mã người gặp, số người gặp, mức độ, thay đổi đã làm, PR, kết quả đo lại ở vòng sau. Phản hồi không sửa cũng ghi, kèm lý do. So trước/sau bằng bảng "Kết quả theo vòng" (vòng 1 cạnh vòng 2).

## 8. Lịch

| Ngày | Việc |
| --- | --- |
| 14/12 | Phát hành công cụ lên production; chạy thử với 1 người, chỉnh thời gian chuẩn và lời mục tiêu |
| 15–19/12 | Vòng 1, ≥ 10 người |
| 20–21/12 | Tổng hợp, sửa vấn đề ưu tiên, ghi `cai-tien.md` |
| 22–23/12 | Vòng 2 (đo lại), so trước/sau; xong trước mốc 24/12 |

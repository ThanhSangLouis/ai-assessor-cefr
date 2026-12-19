# Tự kiểm SpeakUp trên giao diện

Dành cho người kiểm thử thao tác trực tiếp. Có thể thực hiện phần giao diện bằng trình duyệt trên môi trường QA mà không cần đọc code, xem log máy chủ hay cài công cụ lập trình. Dùng tài khoản và dữ liệu thử vì việc nộp bài, gia nhập lớp hoặc lưu quyết định sẽ thay đổi dữ liệu.

## 1. Chuẩn bị

| Bạn cần | Dùng cho ca nào |
| --- | --- |
| Link môi trường QA và một tài khoản học viên đã đăng nhập được | Nộp bài, xem kết quả và kiểm lỗi hiển thị |
| Một tệp WAV tiếng Anh khoảng 35 giây mà bạn có quyền dùng; một micro nếu kiểm ghi âm | Tải lên, nghe lại và kiểm bản ghi quá ngắn |
| Mã lớp thử còn hiệu lực và một mã cũ của cùng lớp | Kiểm tham gia lớp. Nếu không có hai mã, đánh dấu **Chưa chạy — thiếu dữ liệu** |
| Một tài khoản giảng viên, một lớp thử có bài đang chờ duyệt; nếu kiểm quyền, dùng thêm tài khoản quản trị | Kiểm hàng đợi duyệt và màn quản trị |

## 2. Lượt tự kiểm trên giao diện

Làm mục học viên trước. Có thể dùng kết quả từ ca nộp bài để kiểm lại trang kết quả. Chỉ đánh dấu đạt nếu thấy đúng các dấu hiệu trong bảng.

| Mã ca | Thao tác | Kết quả cần nhìn thấy |
| --- | --- | --- |
| TC_LOGIN_A04 | Trên QA, nhập đúng email học viên và nhập sai mật khẩu một lần. Sau đó nhập lại đúng để tiếp tục các ca sau | Lần sai có thông báo email hoặc mật khẩu không đúng và không chuyển trang |
| TC_SIGNUP_A04 | Mở cửa sổ ẩn danh trên QA có bật đăng ký, nhập email thử và hai mật khẩu khác nhau, bấm **Tạo tài khoản** | Hiện **Hai lần nhập mật khẩu chưa khớp nhau.** |
| TC_SP_N01 | Đăng nhập, mở **Nộp bài**, chọn đề rồi bấm **Nói về đề này** | Đề đã chọn hiện phía trên vùng ghi âm |
| TC_SP_B01 | Chọn đề, bấm **Bắt đầu ghi âm**, nói khoảng 1–2 giây rồi bấm **Dừng ghi âm**. Thử bấm **Ghi lại** | Hiện **Bản ghi quá ngắn**, nút **Nộp bài và chấm** bị khóa. Bấm **Ghi lại** trở về trạng thái sẵn sàng ghi |
| TC_SP_N02 | Chọn tải tệp WAV. Kiểm tên và thời lượng trên phần nghe lại, sau đó bấm **Nộp bài và chấm** | Bản nghe lại đúng tệp. Khi hệ thống xử lý xong, mở kết quả của lần nộp vừa thực hiện |
| TC_SP_N06 | Dùng một bài QA đã chấm thành công. Mở **Kết quả**, vào bài đó rồi mở phần bản chép lời trong **Nghe lại** | Thấy điểm và band của bài, trình phát và bản chép lời. Không thấy khối chi tiết kỹ thuật dành cho giảng viên. Nếu bài vừa tải bị từ chối, dùng một bài mẫu đã hoàn tất |
| TC_SP_A13 | Khi đã đăng nhập, mở `/responses/NOPE-404/progress` | Hiện **Không tìm thấy bài này.** và không điều hướng sang kết quả |
| TC_AC_E01 | Trong **Lớp của tôi**, nhập mã cũ vào ô **Mã lớp giảng viên đưa** và gửi. Sau đó nhập mã hiện hành | Mã cũ bị từ chối. Với mã hiện hành, lớp thử xuất hiện trong danh sách lớp của bạn |
| TC_RV_N01 | Đăng nhập giảng viên có hai lớp thử. Mở **Hàng đợi duyệt** và lần lượt chọn từng lớp | Mỗi lần chỉ hiện bài chờ thuộc lớp đang chọn. Đổi lớp thì danh sách và số bài chờ đổi theo |
| TC_QUEUE_A01 | Trong **Hàng đợi duyệt**, chọn lớp thử chưa có bài chờ | Hiện **Hàng đợi trống** và thông báo lớp đó không có bài chờ |
| TC_HISTORY_N01 | Sau khi nộp thử, mở **Kết quả** → **Bài của tôi** và tìm đề vừa nộp | Thấy bản ghi của bài vừa nộp trong lịch sử |
| TC_TASK_A01 | Bằng tài khoản giảng viên QA, mở **Đề đánh giá** và tìm `QA-KHONG-CO-7245` ở band đang có đề | Hiện **Không có đề nào khớp tìm kiếm** |
| TC_STATS_N03 | Trong **Thống kê lớp**, chọn một trong hai lớp thử của giảng viên | Tiêu đề thống kê đổi sang lớp được chọn và URL ghi lớp đó |
| TC_PHRASE_B01 | Dùng học viên QA chưa có cụm nào, mở **Sổ cụm từ** | Hiện **Sổ còn trống** và liên kết **Bài đã nộp** |
| TC_OP_N01 | Đăng nhập quản trị viên, mở **Tổng quan** và chờ trang tải xong | Thấy bốn ô số liệu và các khu vực tài khoản, AI và đơn hàng; không có thông báo lỗi tải |

## 3. Kiểm thêm bằng Postman

Chỉ cần phần này khi muốn xác nhận mã HTTP và nội dung phản hồi. Các ca cần fixture mô hình, cổng thanh toán giả, cấu hình máy chủ hoặc đo tải nằm trong [bộ ca kỹ thuật](testcases/README.md).

1. Tạo biến `baseUrl` là URL QA hoặc local, không có dấu `/` cuối. Giữ cookie jar bật cho hostname đang kiểm.
2. Gửi `POST {{baseUrl}}/api/v1/auth/login`. Chọn **Body → raw → JSON**, dùng `{"email":"<email QA>","password":"<mật khẩu QA>"}`. Kỳ vọng 200. Gọi `GET {{baseUrl}}/api/v1/me` để xác nhận Postman gửi lại cookie và đang dùng đúng tài khoản.
3. Gọi `GET {{baseUrl}}/api/v1/tasks`, lấy `task_id` của đề có thật. Với ca nộp bài, chọn **Body → form-data**, đặt `task_id` kiểu **Text** và `audio` kiểu **File**. Để Postman tự tạo header multipart.
4. Chạy hai ca bị từ chối trước ca nộp thành công nếu dùng tài khoản mới. Ghi lại danh sách bài trước/sau để kiểm tra các request lỗi không tạo bài.

| Mã ca | Request | Kết quả cần kiểm |
| --- | --- | --- |
| TC_SP_A02 | POST `/api/v1/responses` với `task_id=DE-KHONG-TON-TAI` và tệp WAV hợp lệ | 422, `detail` là **đề bài không tồn tại**; không có bài mới |
| TC_SP_A12 | POST `/api/v1/responses` với `task_id` hợp lệ, bỏ trường `audio` | 422, một mục trong `detail` có `loc=["body","audio"]`; không có bài mới |
| TC_SP_N03 | POST `/api/v1/responses` với đủ mã đề và âm thanh | 202, `status=QUEUED`, có `response_id` |
| TC_SP_N05 | Gọi GET `/api/v1/responses/{response_id}/status` với mã vừa nhận, lặp lại khi trạng thái còn chờ rồi đọc báo cáo | 200; báo cáo thuộc đúng mã bài. Có thể bỏ lỡ trạng thái chuyển tiếp nếu máy chấm xử lý nhanh |
| TC_AC_N06, TC_AC_B01 | PATCH `/api/v1/me/profile` với mục tiêu 600 rồi thử 90 | Giá trị 600 được lưu và hiện trong API lộ trình; 90 trả 422. Khôi phục mục tiêu ban đầu sau lượt tự kiểm |

## 4. Ghi kết quả

Ghi **mã ca, URL môi trường, ngày, tài khoản thử theo bí danh, kết quả mong đợi và kết quả thực tế**. Với Postman, lưu method, URL, HTTP status và phần phản hồi cần đối chiếu. Với giao diện, chụp trạng thái cuối. Che mật khẩu, cookie và các thông tin xác thực trước khi lưu ảnh hoặc chia sẻ kết quả.

| Mã ca | URL QA | Ngày | Kết quả thực tế | Trạng thái | Ảnh hoặc ghi chú |
| --- | --- | --- | --- | --- | --- |
| Điền mã ở bảng trên | — | — | — | Đạt / Lỗi / Chưa chạy | Ghi điều kiện còn thiếu nếu chưa thể thực hiện |

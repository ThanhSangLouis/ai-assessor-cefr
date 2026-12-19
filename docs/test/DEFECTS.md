# Danh sách defect

Cập nhật 28/11/2026, đối chiếu `main` `2dfa4fc`. Bổ sung DF-26 đến DF-30 ngày 08/12/2026 (SCRUM-189). Rà lại ngày 13/12/2026 (SCRUM-220): DF-26 đến DF-30 đã lên `production` trong bản phát hành 08/12/2026 (D121, SCRUM-193); DF-O3 ghi theo D119. Ngày 14/12/2026 (SCRUM-222): DF-O1, DF-O2 sửa thành DF-31, DF-32; mục 2 ghi hai giới hạn của độ chính xác mô hình. Rà ngày 19/12/2026: DF-31 và DF-32 đã phát hành qua PR #256 ngày 15/12 (commit `cdddb442`); phát hiện DF-33 khi chạy bộ testcase tự động ngày 18/12.

**Nguồn:** dự án không dùng GitHub Issues. Lỗi được phát hiện qua review, test, rà bảo mật và thực nghiệm, rồi sửa trong commit hoặc PR. Danh sách dựng lại từ lịch sử `main`, mỗi dòng có commit hoặc PR để truy được. Lỗi phát sinh và được sửa ngay trong cùng một PR chưa merge không được tính.

**Mức độ:**
- **Cao:** lộ dữ liệu, sai quyền, mất tiền/lượt, dịch vụ ngừng.
- **Trung bình:** sai chức năng, có cách tránh.
- **Thấp:** hiển thị, tài liệu, công cụ.

**Trạng thái:** *Đã sửa* (đã có trên `main`, nay là `production`) · *Đã sửa trên `dev`, chờ phát hành* · *Đã sửa cục bộ, chờ PR* · *Mở*. Mức Cao được dùng làm nhóm sàng lọc lỗi Critical/Blocker trong rubric TC2.5 vì sổ lỗi dự án sử dụng ba mức Cao/Trung bình/Thấp.

## 1. Đã sửa

| Mã | Ngày | Mức | Mô tả lỗi | Cách sửa | Minh chứng | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| DF-01 | 04/11 | Cao | SEC-01: mã gửi qua email không gắn với địa chỉ nhận. Đổi email xong, mã cũ vẫn dùng được; Google có thể tự liên kết vào tài khoản chưa xác minh địa chỉ | Kiểm mã, hạn, số lần thử và email hiện tại trong một lệnh cập nhật có điều kiện; đổi email thì huỷ mọi mã cũ | `8da9ed1`, `0bd8447` (sửa thêm 2 tình huống tranh chấp sau review) | Đã sửa |
| DF-02 | 04/11 | Cao | SEC-02: tệp audio nén nhỏ nhưng giải mã ra rất lớn, có thể làm hết bộ nhớ máy chủ | Trần bộ nhớ PCM sau giải mã (`AICEFR_MAX_DECODED_BYTES`), kiểm từ header trước khi cấp phát; trả 413 / `AUDIO_TOO_LARGE` | `8da9ed1` | Đã sửa |
| DF-03 | 04/11 | Cao | SEC-03: bước xác thực lại khi đổi email/mật khẩu không dùng chung bộ đếm khoá với đăng nhập, nên thử mật khẩu không giới hạn được | Dùng chung bộ đếm và khoá; đang khoá thì trả 429 | `8da9ed1` | Đã sửa |
| DF-04 | 04/11 | Cao | SEC-04: tham số `next` sau đăng nhập cho chuyển hướng ra trang ngoài (`//`, gạch chéo ngược, ký tự điều khiển) | Phân giải theo origin hiện tại ở `login.js` và `auth/google.py`, chặn các dạng trên | `8da9ed1` | Đã sửa |
| DF-05 | 04/11 | Cao | SEC-05: luồng thông báo trực tiếp (SSE) vẫn chạy sau khi đăng xuất, khoá tài khoản hay đổi vai trò | Kiểm lại phiên mỗi 30 giây và trước mỗi sự kiện | `8da9ed1` | Đã sửa |
| DF-06 | 30/10 | Cao | Trang quản trị mở được với tài khoản không phải admin | Chặn theo vai trò; thêm test ma trận quyền trên mọi route | [#90](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/90) | Đã sửa |
| DF-07 | 29/10 | Cao | Một commit đồng bộ (`ff683cc`) ghi đè `main`, mất thay đổi | Khôi phục `main` về bản #79 (`378ba47`) | [#80](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/80) | Đã sửa |
| DF-08 | 29/10 | Cao | Còn sót số đo trên Speak & Improve trong tài liệu công khai (dữ liệu phi thương mại) | Gỡ số đo, chuyển tài liệu vận hành | [#73](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/73) | Đã sửa |
| DF-09 | 16/10 | Trung bình | Quản trị viên bấm hai lần tạo hai thay đổi trùng | Chặn thao tác trùng | `8b7770d` | Đã sửa |
| DF-10 | 07/11 | Trung bình | Khối band tràn ngang trên điện thoại; chữ cam dưới mức tương phản AA | Co khối dưới 640 px; đổi sang màu `--brand-strong` | [#134](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/134) | Đã sửa |
| DF-11 | 06/11 | Trung bình | Ảnh lộ trình, icon và favicon không được đóng gói vào bản build | Đưa vào gói build | [#131](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/131) | Đã sửa |
| DF-12 | 30/10 | Trung bình | Bật Whisper khi chưa cài nhóm `asr` thì lỗi khó hiểu; sai backend trên Mac Intel | Báo rõ lỗi; chọn đúng backend | [#89](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/89) | Đã sửa |
| DF-13 | 30/10 | Trung bình | Dịch vụ speech chạy không có Silero VAD | Bật Silero VAD | `8674b21` | Đã sửa |
| DF-14 | 27/10 | Trung bình | Sau khi chuyển sang MongoDB, thiếu `db_cli` và repository, kho cũ/mới không tương thích | Bổ sung `db_cli`, repository; tương thích hai kho | `95208e7` | Đã sửa |
| DF-15 | 16/10 | Trung bình | Bộ soạn bài lưu tự động cả bản nháp chưa hợp lệ; xem trước bài học cho ghi âm và sửa được | Hoãn tự lưu tới khi hợp lệ; xem trước chỉ đọc, tắt ghi âm | `ba0d703`, `05c6a61`, `470d14e`, `04382e1` | Đã sửa |
| DF-16 | 16/10 | Trung bình | Trang tiến độ và luyện tập gọi API đã đổi | Khớp với API hiện hành | `0827b37`, `faa1d8e` | Đã sửa |
| DF-17 | 16/10 | Thấp | Trang của giảng viên, quản trị viên vẫn gọi API huy hiệu chỉ dành cho sinh viên | Bỏ lời gọi với tài khoản giảng viên | `e584a2b` | Đã sửa |
| DF-18 | 16/10 | Trung bình | Mốc thời gian không múi giờ bị hiểu sai giờ | Coi là UTC | `636c020` | Đã sửa |
| DF-19 | 16/10 | Thấp | Báo cáo chỉ có điểm bị lặp tiêu đề; trang mất cấp tiêu đề cho trình đọc màn hình | Bỏ tiêu đề lặp; khôi phục cấp tiêu đề | `62a5d8d`, `d113d56` | Đã sửa |
| DF-20 | 12/10 | Trung bình | Tệp lưu trên Windows bị hỏng đường dẫn | Giữ đúng tệp trên Windows | `1f14f7f` | Đã sửa |
| DF-21 | 03/10 | Trung bình | QC từ chối nhưng lý do không chép sang Transcript, báo cáo thiếu lý do | Chép lý do QC sang Transcript | `c06e997` | Đã sửa |
| DF-22 | 02/10 | Trung bình | Vòng đời pipeline trên SQLite không nguyên tử, có thể kẹt bài | Giao dịch nguyên tử, phục hồi | `d1f10ae` | Đã sửa |
| DF-23 | 02/10 | Trung bình | Mô hình tải về không được kiểm nguồn gốc | Kiểm SHA-256 từng tệp mô hình | `98e70da` | Đã sửa |
| DF-24 | 02/10 | Trung bình | Ứng dụng chạy cục bộ: đồng thuận, đăng xuất và màn duyệt trên điện thoại lỗi | Sửa ba luồng | `ffb325c` | Đã sửa |
| DF-25 | 28/11 | Thấp | `teach_insights.js` khai biến toàn cục `open`, che `window.open` của trình duyệt cho mọi tệp nạp sau; `credits.js` khai `when` trùng biến có sẵn; 3 biến thừa | Đổi tên (`dialogAttempt`, `fmtWhen`), bỏ biến thừa. Phát hiện bằng ESLint | nhánh `docs/sang/submission-evidence`, [báo cáo ESLint trước khi sửa](../evidence/tc2-4-code-quality/reports/eslint-before-2026-11-28.txt) | Hết đối tượng: bản sửa không được merge, nhưng `teach_insights.js` bị gỡ ở SCRUM-183 (06/12) và `credits.js` bị gỡ ở SCRUM-208 khi chuyển sang React; không còn trên `production` sau bản phát hành SCRUM-216 |
| DF-26 | 08/12 | Cao | Hai bài chấm cùng lúc làm dịch vụ speech lỗi `RuntimeError` hoặc sập: một `SileroVad` có trạng thái dùng chung cho mọi job, không có khoá | Khoá quanh lời gọi bộ tách tiếng, mỗi lúc một bài | SCRUM-189, `tests/test_vad.py` | Đã sửa |
| DF-27 | 08/12 | Trung bình | Bài nói đủ 60 giây (file dài hơn 60,0 giây một chút) bị cắt đôi, lấy trung vị và luôn chuyển giảng viên, dù mô hình tự nhận độ dài đó | Chấm nguyên bài tới mức artifact tự nhận; chỉ cắt cửa sổ khi quá mức | SCRUM-189, `tests/test_windows.py`, `tests/test_scorer.py` | Đã sửa |
| DF-28 | 08/12 | Trung bình | Giảng viên "đồng ý" được với bài máy không ra điểm: bài thành đã xác nhận, không điểm, không band, không sửa lại được | Từ chối quyết định rỗng cho bài không điểm không band; trang duyệt bỏ nút đồng ý, thêm nút đóng | SCRUM-189, `tests/test_review_fixes.py` | Đã sửa |
| DF-29 | 08/12 | Trung bình | Điểm lưu làm tròn hai chữ số nhưng band tính từ điểm chưa làm tròn: sát dưới ngưỡng thì điểm và band lệch nhau, giảng viên đồng ý xong bài rơi khỏi trình độ | Làm tròn trước rồi mới quy band (từng bài, điểm gộp, trình độ, điểm giảng viên nhập); bài cũ đã xác nhận vẫn được tính | SCRUM-189, `tests/test_scorer.py`, `tests/test_deberta_scorer.py`, `tests/test_d119_level.py`, `tests/test_review_fixes.py` | Đã sửa |
| DF-30 | 08/12 | Trung bình | Nhiễu nền từ −40 dBFS trở lên thì `snr_db` để trống và không có `LOW_SNR`: phòng càng ồn QC càng không thấy | Không còn khung im lặng thì lấy nền nhiễu từ 10 % khung nhỏ nhất | SCRUM-189, `tests/test_audio_qc.py` | Đã sửa |
| DF-31 | 14/12 | Trung bình | Bộ đoán ngôn ngữ của Whisper small gắn nhầm "không phải tiếng Anh" cho 58/876 bài tiếng Anh của tập dev (6,6 %; trước là DF-O1): giọng người học bị đoán là tiếng Nhật, Latin, Tây Ban Nha…, chưa lần nào là tiếng Việt | Tiếng Việt vẫn chặn ở ngưỡng 0,5; ngôn ngữ khác cần xác suất ≥ 0,97. Đo lại trên 58 bài đó: còn 1; 6 bài nói tiếng Việt (giọng tổng hợp) vẫn bị chặn | SCRUM-222, `tests/test_df_o1_language_rule.py` | Đã sửa, phát hành [#256](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/256) tại `cdddb442` |
| DF-32 | 14/12 | Thấp | `GET` và `POST /api/v1/billing/notify/{gateway}` dùng chung một operation id trong OpenAPI (trước là DF-O2) | Hai route, mỗi route một `operation_id` | SCRUM-222, `tests/test_openapi_export.py` | Đã sửa, phát hành [#256](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/256) tại `cdddb442` |
| DF-33 | 18/12 | Trung bình | Sổ cụm từ có dữ liệu bị trắng màn hình do `shadow.js` đọc `window.escapeHtml` trước khi shell khởi tạo | Tra cứu hàm khi gọi; thêm test mở câu mẫu và ôn hết cụm | `tests/e2e/test_student_screens_e2e.py::test_due_phrases_show_examples_and_advance_after_self_review` (đã pass trên Firefox sau sửa đồng bộ) | Đã sửa trên DEV qua [#262](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/262) |

## 2. Còn mở hoặc giới hạn đã biết

| Mã | Mức | Mô tả | Lý do chưa sửa | Hướng xử lý, thời hạn |
| --- | --- | --- | --- | --- |
| DF-O3 | Giới hạn | Khoảng dự đoán 90 % rộng 1,54 điểm (điểm ± 0,768, `fusion_resp_v4.json`), khoảng một band rưỡi, nên một bài lẻ chưa đủ để kết luận trình độ | Giới hạn của độ chính xác mô hình, không phải lỗi mã | Từ bản 07/12/2026 (D119): trình độ lấy trung bình 3–4 bài gần nhất, khoảng tin cậy không còn tự chuyển bài cho giảng viên. Ghi trong luận văn; xét lại sau khi có dữ liệu sinh viên Việt Nam |
| DF-O4 | Giới hạn | Mô hình chấm bài A2 cao hơn thật và bài C1 thấp hơn thật (co về giữa) | Dữ liệu huấn luyện ít bài ở hai đầu | Ghi trong luận văn; thu thêm dữ liệu band thấp |

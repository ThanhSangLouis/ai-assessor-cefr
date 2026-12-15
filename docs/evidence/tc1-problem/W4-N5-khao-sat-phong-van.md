# W4-N5 — Bộ khảo sát sinh viên TC1

**Owner:** Nguyên. **Ngày chuẩn bị:** 12/10/2026, thuộc W05; xử lý phần chuyển tiếp của W4. **Version:** v1.1 (15/12/2026, Sang soạn, chờ Nguyên duyệt; thay đổi ở mục cuối). **Trạng thái:** `PREPARED`; thu thập 15–18/12/2026, phân tích thực tế `NOT_RUN`.

Nguyên xác nhận ngày 12/10 chưa có kết quả khảo sát/phỏng vấn. Tài liệu này là bộ câu hỏi để dùng với người thật; chưa có phản hồi hoặc kết luận thực địa. Nguồn tiêu chí: [rubric gốc](../Rubric_Do_An_Mon_Hoc_CNPM_sinhvien.docx.pdf), trang 13, và [plan W4](../../plan/week-04.md), task W4-N5.

## Mục tiêu và mẫu dự kiến

Làm rõ cách sinh viên luyện/nộp bài nói, khó khăn trong luồng nộp → trạng thái → báo cáo → duyệt. Kết quả dùng để đề xuất sửa Requirement theo FR/AC, không tự thay phạm vi đã duyệt.

Từ v1.1, mục tiêu thu là từ 30 phiếu sinh viên đang học học phần tiếng Anh và chưa dùng SpeakUp (v1.0: ít nhất 5 sinh viên và phỏng vấn 2 giảng viên). Từ v1.1 không phỏng vấn giảng viên hay quản lý: thực nghiệm theo kế hoạch ngày 14/12/2026 chỉ gồm sinh viên, nên đợt thu 15–18/12 cũng chỉ hỏi sinh viên. Đây là mục tiêu thu thập đề xuất, không phải số người đã tham gia hoặc ngưỡng điểm rubric. Tuyển thuận tiện phải được ghi rõ; không diễn giải mẫu nhỏ thành đại diện toàn bộ sinh viên Việt Nam. Theo rubric, số bên liên quan đã khảo sát, số giải pháp được so sánh và số KPI được chốt là các metric riêng.

## Lời giới thiệu và đồng ý tham gia

> Nhóm đang phát triển AI Assessor CEFR để hỗ trợ đánh giá bài nói tiếng Anh độc thoại và giảng viên duyệt kết quả. Chúng tôi muốn tìm hiểu trải nghiệm hiện tại của bạn. Tham gia tự nguyện, có thể bỏ qua câu hỏi hoặc dừng bất cứ lúc nào. Khảo sát này không yêu cầu nộp audio, tài khoản hay thông tin liên hệ và không ảnh hưởng điểm học tập. Dữ liệu báo cáo dùng mã giả danh. Bạn có đồng ý tham gia không?

Chọn **Đồng ý / Không đồng ý**. Nếu không đồng ý, kết thúc và không lưu câu trả lời. Trên Google Form, câu đồng ý chỉ có lựa chọn "Đồng ý"; người không đồng ý đóng trang, nên form không lưu gì. Nếu muốn liên hệ tiếp, dùng danh sách liên hệ riêng ngoài Git, với sự đồng ý riêng. Phỏng vấn chỉ ghi âm nếu có đồng ý riêng; mặc định ghi chép. Khi người tham gia muốn rút phản hồi, dùng mã người tham gia và liên hệ Nguyên qua kênh đã trao đổi; không đặt thời hạn hay chính sách lưu trữ chưa được nhóm thống nhất.

## Phiếu khảo sát sinh viên

**Mã:** `SV-___`; ngày thực hiện: để trống đến khi thực hiện. Không thu tên, mã sinh viên, email hoặc số điện thoại trong phiếu đưa vào Git.

Thu bằng Google Form, không thu email; ngày thực hiện lấy từ dấu thời gian của form, mã `SV-###` cấp theo thứ tự dòng khi xuất dữ liệu. Liên kết form giữ trong kênh nhóm, không ghi vào repo. Form hỏi hai câu sàng lọc bắt buộc trước SV01:

| ID | Câu hỏi | Kiểu trả lời | Xử lý |
| --- | --- | --- | --- |
| SC01 | Bạn có đang học một học phần tiếng Anh ở đại học không? | Có, đang học / Không | "Không" thì loại khỏi tổng hợp |
| SC02 | Bạn đã từng dùng SpeakUp chưa? (kể cả khi dùng thử trong buổi thực nghiệm của nhóm) | Chưa từng dùng / Đã dùng | "Đã dùng" thì loại khỏi tổng hợp |

Lời câu hỏi trên form viết lại cho dễ hiểu, giữ nguyên nghĩa, lựa chọn và thứ tự; cột cuối của bảng dưới dùng để đối chiếu cột dữ liệu xuất ra với ID. SV01–SV12 trên form chia 4 phần có thanh tiến độ và đều không bắt buộc.

| ID | Câu hỏi | Kiểu trả lời | Lời trên Google Form |
| --- | --- | --- | --- |
| SV01 | Trong 4 tuần gần đây, bạn luyện nói tiếng Anh bao nhiêu lần mỗi tuần? | 0 / 1–2 / 3–4 / 5 trở lên / không nhớ | Mỗi tuần bạn luyện nói tiếng Anh khoảng mấy lần? |
| SV02 | Bạn đang luyện hoặc nộp bài nói qua những hình thức nào? | Nói trực tiếp / gửi file / ghi âm trên web / app luyện nói / khác; chọn nhiều | Bạn đang luyện hoặc nộp bài nói bằng cách nào? |
| SV03 | Khi nộp file/ghi âm, bạn từng gặp khó khăn nào? | Dung lượng/định dạng / micro / mạng / không biết đã nộp thành công / không gặp / khác; chọn nhiều | Khi nộp file hoặc ghi âm, bạn từng gặp khó khăn nào? |
| SV04 | Với bài gần nhất có nhận phản hồi, bạn chờ khoảng bao lâu? | Chưa nhận phản hồi / dưới 1 ngày / 1–3 ngày / 4–7 ngày / trên 7 ngày / không nhớ | Bạn chờ bao lâu mới nhận được phản hồi? |
| SV05 | Phản hồi hiện tại giúp bạn xác định chỗ cần cải thiện ở mức nào? | 1 hoàn toàn không giúp → 5 rất rõ; chưa có phản hồi | Phản hồi đó giúp bạn biết cần sửa chỗ nào đến mức nào? |
| SV06 | Bạn muốn biết điều gì khi bài đang được xử lý? | Đã nhận bài / đang xử lý / cần giảng viên duyệt / lý do lỗi / thời điểm có kết quả / khác | Trong lúc chờ kết quả, bạn muốn biết điều gì nhất? |
| SV07 | Trên báo cáo, thông tin nào hữu ích nhất? | Overall ước lượng / nhận xét có dẫn chứng / nghe đúng đoạn / kết quả giảng viên / giới hạn của kết quả; chọn tối đa 3 | Trên báo cáo kết quả, thông tin nào hữu ích nhất với bạn? |
| SV08 | Bạn muốn hệ thống xử lý thế nào khi chưa đủ bằng chứng để ước lượng? | Nêu lý do và hướng dẫn nộp lại / chuyển giảng viên / chưa chắc; có thể giải thích | Khi AI chưa đủ căn cứ để ước lượng, bạn muốn hệ thống làm gì? Kèm ô "Bạn muốn giải thích thêm cho câu trên không?" |
| SV09 | Khi AI và giảng viên có kết quả khác nhau, bạn cần thông tin gì để hiểu quyết định? | Trả lời ngắn | Khi AI và giảng viên cho kết quả khác nhau, bạn cần biết gì để hiểu quyết định cuối? |
| SV10 | Bạn lo ngại điều gì khi dùng hệ thống đánh giá nói? | Sai kết quả / riêng tư audio / không hiểu nhận xét / chi phí / không lo / khác | Điều bạn lo nhất khi dùng hệ thống chấm nói là gì? |
| SV11 | Hãy kể một khó khăn cụ thể trong lần luyện hoặc nộp bài gần nhất. | Trả lời mở; nhắc không ghi tên người khác | Kể một khó khăn cụ thể trong lần luyện hoặc nộp bài gần nhất của bạn. |
| SV12 | Một thay đổi nào sẽ giúp bạn nhiều nhất? | Trả lời mở | Nếu chỉ được đổi một điều để việc luyện nói dễ hơn, bạn sẽ đổi gì? |

Các câu có lựa chọn “khác” luôn có ô mô tả tự do. Không yêu cầu người tham gia chọn tính năng nhóm muốn phát triển; giữ cả phương án không gặp khó khăn/chưa chắc/chưa có trải nghiệm.

## Thu thập, phân tích và traceability

1. Nguyên duyệt câu hỏi; thử cách hiểu câu hỏi với một người, ghi mọi sửa đổi version trước khảo sát chính thức. Pilot không nhập vào mẫu chính trừ khi protocol ghi rõ và dữ liệu tương thích.
2. Tuyển người thật, cấp mã và lấy đồng ý. Lưu ghi chép gốc/consent ngoài Git trong nơi hạn chế truy cập; dùng [manifest](W4-N5-evidence-manifest.md) để dẫn chiếu.
3. Ghi mỗi phản hồi một record trong [data template](W4-N5-data-template.json). Bỏ câu hỏi được phép; dùng `null` cho chưa trả lời, không thay bằng 0. Không tính mẫu từ template.
4. Tổng hợp tần suất với mẫu số riêng cho từng câu, phân biệt câu nhiều lựa chọn. Ghi các nhóm vấn đề từ câu mở, bằng chứng thuận và nghịch; không suy ra nhân quả từ ý kiến.
5. Tạo bảng `Finding ID → nguồn ẩn danh → vấn đề → M01/M06/M07 FR/AC → đề xuất → quyết định owner/GVHD`. Yêu cầu mới quay lại SDD; chưa duyệt thì giữ `PROPOSED`.

| Finding ID | Nguồn và ngày | Quan sát thực tế | FR/AC liên quan | Đề xuất/owner verdict |
| --- | --- | --- | --- | --- |
| Chưa cấp ID | Chưa thu thập | `NOT_RUN` | Chưa đối chiếu | `PENDING` |

## Điều kiện khép task

Có phản hồi của người thật với ngày và nguồn truy cập được, consent phù hợp, tổng hợp đúng dữ liệu và bảng traceability được Nguyên kiểm tra. Chỉ chuẩn bị bộ câu hỏi chưa hoàn tất W4-N5. KPI chốt và so sánh giải pháp là phần TC1 riêng; tài liệu này chưa claim các mục đó đã đạt.

## Lịch sử phiên bản

| Version | Ngày | Thay đổi |
| --- | --- | --- |
| v1.0 | 12/10/2026 | Bộ câu hỏi SV01–SV12, GV01–GV11, lời đồng ý, quy trình thu (Nguyên) |
| v1.1 | 15/12/2026 | Chuyển sang Google Form: phiếu sinh viên có câu đồng ý không lưu khi từ chối, hai câu sàng lọc SC01–SC02, lời câu hỏi viết lại giữ nghĩa (cột "Lời trên Google Form"); bỏ phần phỏng vấn giảng viên GV01–GV11 (vẫn xem được ở v1.0 trong lịch sử Git) vì thực nghiệm chỉ gồm sinh viên; mục tiêu từ 30 phiếu sinh viên. Sang soạn, chờ Nguyên duyệt |

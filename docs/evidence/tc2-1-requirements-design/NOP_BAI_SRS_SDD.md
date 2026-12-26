# Nộp bài: Tài liệu đặc tả yêu cầu và thiết kế (SRS/SDD) kèm các sơ đồ thiết kế

**Đề tài:** SpeakUp, hệ thống AI hỗ trợ đánh giá năng lực nói tiếng Anh theo CEFR cho sinh viên đại học Việt Nam
**Kho mã nguồn:** https://github.com/ThanhSangLouis/ai-assessor-cefr (nhánh `dev`)

Gói nộp này gồm hai loại tài liệu. Bản báo cáo Word (chương 3 và chương 4) dùng để đọc và in. Bản Markdown (SRS.md, SDD.md) trong repo là nguồn gốc của các yêu cầu và quyết định thiết kế. Mọi sơ đồ đều có file nguồn draw.io hoặc Mermaid nên mở ra sửa được.

## 1. Tài liệu chính

| Tài liệu | Nội dung | Link |
| --- | --- | --- |
| Chương 3: Phân tích nghiệp vụ và đặc tả yêu cầu | Quy trình nghiệp vụ, quy tắc nghiệp vụ, lược đồ use case, đặc tả chi tiết 19 use case chính, user story kèm tiêu chí chấp nhận, yêu cầu phi chức năng, từ điển dữ liệu | [Chuong_3_Phan_Tich_Nghiep_Vu_Va_Dac_Ta_Yeu_Cau.docx](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/Usecase/Chuong_3_Phan_Tich_Nghiep_Vu_Va_Dac_Ta_Yeu_Cau.docx) |
| Chương 4: Thiết kế hệ thống | Sơ đồ ngữ cảnh, kiến trúc ba dịch vụ, ERD, 5 sơ đồ trạng thái, 19 sơ đồ tuần tự thiết kế, sơ đồ triển khai, quyết định thiết kế, đối chiếu thiết kế với mã nguồn | [Chuong_4_Thiet_Ke_He_Thong.docx](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/Usecase/Chuong_4_Thiet_Ke_He_Thong.docx) |
| SRS (đặc tả yêu cầu phần mềm) | 108 yêu cầu chức năng FR-01 đến FR-106 (mỗi yêu cầu có tiêu chí chấp nhận Given/When/Then), 18 yêu cầu phi chức năng, 40 quy tắc nghiệp vụ, 41 use case, lịch sử phiên bản | [docs/srs/SRS.md](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/srs/SRS.md) |
| SDD (tài liệu thiết kế phần mềm) | Kiến trúc và lý do chọn, các sơ đồ thiết kế, thiết kế chi tiết từng module, thiết kế CSDL và API, ma trận truy vết SRS ↔ SDD ↔ mã nguồn, quyết định thiết kế, rủi ro | [docs/sdd/SDD.md](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/SDD.md) |

## 2. Danh mục sơ đồ

### 2.1. Phân tích (chương 3)

| Sơ đồ | File nguồn |
| --- | --- |
| Quy trình đánh giá một bài nói (to-be), Hình 3.1 | Trong chương 3 |
| Use case tổng quan và theo tác nhân Sinh viên, Giảng viên, Quản trị viên, Hình 3.2–3.5 | [SPEAKUP_UseCase.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/Usecase/SPEAKUP_UseCase.drawio) |
| Sơ đồ hoạt động (Activity) và sơ đồ tuần tự hệ thống (SSD) cho từng use case | [Thư mục Usecase/UCxx_*](https://github.com/ThanhSangLouis/ai-assessor-cefr/tree/dev/docs/sdd/diagrams/Usecase) |

### 2.2. Thiết kế (chương 4)

| Sơ đồ | Hình | File nguồn |
| --- | --- | --- |
| Sơ đồ ngữ cảnh | 4.1 | [SPEAKUP_NguCanh.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/ThietKe/SPEAKUP_NguCanh.drawio) |
| Kiến trúc ba dịch vụ (core, speech, web) sau gateway | 4.2 | [SPEAKUP_KienTruc.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/ThietKe/SPEAKUP_KienTruc.drawio) |
| Sơ đồ lớp nghiệp vụ | Trong SDD, không in ở chương 4 | [class/02_class_core.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/class/02_class_core.drawio) |
| ERD phần chấm điểm và vận hành | 4.3 | [SPEAKUP_ERD_ChamDiem.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/ThietKe/SPEAKUP_ERD_ChamDiem.drawio) |
| ERD phần định danh và thông báo | 4.4 | [SPEAKUP_ERD_DinhDanh.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/ThietKe/SPEAKUP_ERD_DinhDanh.drawio) |
| Trạng thái: bài nộp, lượt giữ chỗ, đơn nạp lượt, tài khoản, lộ trình bài học | 4.5–4.9 | [SPEAKUP_SMD_*.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/tree/dev/docs/sdd/diagrams/Usecase) |
| Tuần tự thiết kế UC-01: nộp bài nói và nhận kết quả | 4.10 | [SPEAKUP_TuanTu_NopBai.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/ThietKe/SPEAKUP_TuanTu_NopBai.drawio) |
| Tuần tự thiết kế UC-02 đến UC-19 | 4.11–4.28 | [ThietKe/TuanTu/](https://github.com/ThanhSangLouis/ai-assessor-cefr/tree/dev/docs/sdd/diagrams/ThietKe/TuanTu) |
| Triển khai trên production | 4.29 | [SPEAKUP_TrienKhai.drawio](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/dev/docs/sdd/diagrams/ThietKe/SPEAKUP_TrienKhai.drawio) |

Các sơ đồ tuần tự thiết kế đi theo 19 use case chính:

| UC | Nội dung | UC | Nội dung |
| --- | --- | --- | --- |
| UC-01 | Nộp bài nói theo band và nhận kết quả | UC-11 | Sinh viên nhờ AI viết lại bài lên band kế |
| UC-02 | Nộp lại bài khi bị từ chối vì chất lượng | UC-12 | Sinh viên luyện lại từ máy nghe kém rõ |
| UC-03 | Xử lý bài nói qua pipeline chấm điểm | UC-13 | Sinh viên xem kết quả theo thời gian |
| UC-04 | Xem báo cáo có bằng chứng | UC-14 | Giảng viên quản lý lớp và giao lộ trình band |
| UC-05 | Giảng viên duyệt bài trong hàng đợi | UC-15 | Sinh viên vào lớp bằng mã lớp hoặc lời mời |
| UC-06 | Giảng viên sửa kết quả AI | UC-16 | Giảng viên xem thống kê lớp theo band |
| UC-07 | Giảng viên quản lý ngân hàng đề theo band | UC-17 | Sinh viên nạp lượt qua payOS |
| UC-08 | Sinh viên chọn band bắt đầu và band đích | UC-18 | Quản trị viên theo dõi đơn nạp lượt và đối soát |
| UC-09 | Sinh viên học theo lộ trình band | UC-19 | Quản trị viên đặt giá lượt và gói lượt |
| UC-10 | Giảng viên soạn lộ trình theo band | | |

## 3. Truy vết yêu cầu tới thiết kế và mã nguồn

- Mỗi yêu cầu chức năng trong SRS có mã FR và tiêu chí chấp nhận (AC) viết dạng Given/When/Then để kiểm thử tự động được.
- SDD mục 4.0.1 có ma trận truy vết SRS ↔ SDD ↔ mã nguồn. Mỗi module thiết kế ở mục 4 ghi rõ nhóm FR mà nó hiện thực.
- Chương 4 mục 4.8 đối chiếu từng thành phần thiết kế với file mã nguồn tương ứng.
- Các quyết định thiết kế được ghi theo mã D0xx (SDD mục 8 và chương 4 mục 4.7), kèm phương án đã cân nhắc và lý do loại.

## 4. Ghi chú về phạm vi

- Hệ thống chấm sơ bộ, không cấp chứng chỉ và không thay quyết định của giảng viên. Bài không chắc chắn được chuyển cho giảng viên duyệt.
- Phần được kiểm định là A2–B2. Giao diện hiện đủ sáu band A1–C2 vì mô hình xuất điểm liên tục 1–6, nhưng các ngưỡng ngoài A2–B2 chưa hiệu chuẩn.
- Bài nói độc thoại không đánh giá Interaction (để `null`, lý do `insufficient_evidence`).

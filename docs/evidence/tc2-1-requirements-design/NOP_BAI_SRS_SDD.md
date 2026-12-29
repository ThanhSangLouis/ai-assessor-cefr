# Nộp bài: Tài liệu đặc tả yêu cầu và thiết kế (SRS/SDD) kèm các sơ đồ thiết kế

**Đề tài:** SpeakUp, hệ thống AI hỗ trợ đánh giá năng lực nói tiếng Anh theo CEFR cho sinh viên đại học Việt Nam
**Kho mã nguồn:** https://github.com/ThanhSangLouis/ai-assessor-cefr (nhánh `dev`)

Bản nộp số 04 gồm Chương 3 và Chương 4 của báo cáo SpeakUp. Tra cứu yêu cầu chi tiết trong SRS và đối chiếu thiết kế với mã nguồn trong SDD.

## 1. Tài liệu chính

| Tài liệu | Nội dung | Link |
| --- | --- | --- |
| Chương 3 và 4 · Word | Phân tích nghiệp vụ, đặc tả 19 ca sử dụng và thiết kế hệ thống | [Tải bản Word](../../reports/nop-bai-tach-tu-bao-cao/04_SRS_SDD_va_so_do_thiet_ke.docx) |
| Chương 3 và 4 · PDF | Chương 3 bắt đầu ở trang 1, Chương 4 ở trang 57. Các SSD ở trang 75–93. | [Đọc bản PDF](../../reports/nop-bai-tach-tu-bao-cao/04_SRS_SDD_va_so_do_thiet_ke.pdf) |
| SRS | Yêu cầu chức năng, tiêu chí chấp nhận, quy tắc nghiệp vụ và 34 ca sử dụng đang hoạt động | [SRS.md](../../srs/SRS.md) |
| SDD | Kiến trúc, thiết kế dữ liệu, giao tiếp dịch vụ và bảng đối chiếu mã UC tại mục 3.1.4 | [SDD.md](../../sdd/SDD.md) |

## 2. Danh mục sơ đồ

### 2.1. Phân tích (chương 3)

| Sơ đồ | File nguồn |
| --- | --- |
| Quy trình đánh giá bài nói hiện tại và đề xuất | Hình 3.1–3.2 trong bản nộp |
| Tổng quan và ba tác nhân, Hình 3.3–3.6 | [SPEAKUP_UseCase.drawio](../../sdd/diagrams/Usecase/SPEAKUP_UseCase.drawio) |

### 2.2. Thiết kế (chương 4)

| Sơ đồ | Hình | File nguồn |
| --- | --- | --- |
| Sơ đồ ngữ cảnh | 4.1 | [SPEAKUP_NguCanh.drawio](../../sdd/diagrams/ThietKe/SPEAKUP_NguCanh.drawio) |
| Kiến trúc ba dịch vụ (core, speech, web) sau gateway | 4.2a | [SPEAKUP_KienTruc.drawio](../../sdd/diagrams/ThietKe/SPEAKUP_KienTruc.drawio) |
| Sơ đồ lớp nghiệp vụ | 4.2b | [class/02_class_core.drawio](../../sdd/diagrams/class/02_class_core.drawio) |
| ERD phần chấm điểm và vận hành | 4.3 | [SPEAKUP_ERD_ChamDiem.drawio](../../sdd/diagrams/ThietKe/SPEAKUP_ERD_ChamDiem.drawio) |
| ERD phần định danh và thông báo | 4.4 | [SPEAKUP_ERD_DinhDanh.drawio](../../sdd/diagrams/ThietKe/SPEAKUP_ERD_DinhDanh.drawio) |
| Trạng thái: bài nộp, lượt giữ chỗ, đơn nạp lượt, tài khoản, lộ trình bài học | 4.5–4.9 | [SPEAKUP_SMD_*.drawio](../../sdd/diagrams/Usecase) |
| Sơ đồ tuần tự hệ thống (SSD) của 19 ca sử dụng | 4.10–4.28 | [Nguồn Draw.io theo từng UC](../../sdd/diagrams/Usecase/) |
| Triển khai trên production | 4.29 | [SPEAKUP_TrienKhai.drawio](../../sdd/diagrams/ThietKe/SPEAKUP_TrienKhai.drawio) |

Mã UC dưới đây theo Bảng 3.3 của báo cáo. Mỗi liên kết mở sơ đồ tương ứng.

| UC | Nội dung | UC | Nội dung |
| --- | --- | --- | --- |
| [UC-01](../../sdd/diagrams/Usecase/UC01_Nop_Bai_Noi/UC01_SSD.drawio) | Nộp bài nói theo band và nhận kết quả | [UC-11](../../sdd/diagrams/Usecase/UC11_AI_Viet_Lai_Bai_Len_Band_Ke/UC11_SSD.drawio) | Sinh viên nhờ AI viết lại bài lên band kế |
| [UC-02](../../sdd/diagrams/Usecase/UC02_Nop_Lai_Bai/UC02_SSD.drawio) | Nộp lại bài khi bị từ chối vì chất lượng | [UC-12](../../sdd/diagrams/Usecase/UC12_Luyen_Lai_Tu_May_Nghe_Kem_Ro/UC12_SSD.drawio) | Sinh viên luyện lại từ máy nghe kém rõ |
| [UC-03](../../sdd/diagrams/Usecase/UC03_Xu_Ly_Pipeline_Cham_Diem/UC03_SSD.drawio) | Xử lý bài nói qua pipeline chấm điểm | [UC-13](../../sdd/diagrams/Usecase/UC13_Xem_Ket_Qua_Theo_Thoi_Gian/UC13_SSD.drawio) | Sinh viên xem kết quả theo thời gian |
| [UC-04](../../sdd/diagrams/Usecase/UC04_Xem_Bao_Cao_Co_Bang_Chung/UC04_SSD.drawio) | Xem báo cáo có bằng chứng | [UC-14](../../sdd/diagrams/Usecase/UC14_Quan_Ly_Lop_Va_Giao_Lo_Trinh_Band/UC14_SSD.drawio) | Giảng viên quản lý lớp và giao lộ trình band |
| [UC-05](../../sdd/diagrams/Usecase/UC05_Giang_Vien_Duyet_Bai/UC05_SSD.drawio) | Giảng viên duyệt bài trong hàng đợi | [UC-15](../../sdd/diagrams/Usecase/UC15_Vao_Lop_Bang_Ma_Hoac_Loi_Moi/UC15_SSD.drawio) | Sinh viên vào lớp bằng mã lớp hoặc lời mời |
| [UC-06](../../sdd/diagrams/Usecase/UC06_Giang_Vien_Sua_Ket_Qua_AI/UC06_SSD.drawio) | Giảng viên sửa kết quả AI | [UC-16](../../sdd/diagrams/Usecase/UC16_Xem_Thong_Ke_Lop_Theo_Band/UC16_SSD.drawio) | Giảng viên xem thống kê lớp theo band |
| [UC-07](../../sdd/diagrams/Usecase/UC07_Quan_Ly_Ngan_Hang_De_Theo_Band/UC07_SSD.drawio) | Giảng viên quản lý ngân hàng đề theo band | [UC-17](../../sdd/diagrams/Usecase/UC17_Nap_Luot_PayOS/UC17_SSD.drawio) | Sinh viên nạp lượt qua payOS |
| [UC-08](../../sdd/diagrams/Usecase/UC08_Chon_Band_Bat_Dau_Va_Dich/UC08_SSD.drawio) | Sinh viên chọn band bắt đầu và band đích | [UC-18](../../sdd/diagrams/Usecase/UC18_Theo_Doi_Don_Nap_Luot_Va_Doi_Soat/UC18_SSD.drawio) | Quản trị viên theo dõi đơn nạp lượt và đối soát |
| [UC-09](../../sdd/diagrams/Usecase/UC09_Hoc_Theo_Lo_Trinh_Band/UC09_SSD.drawio) | Sinh viên học theo lộ trình band | [UC-19](../../sdd/diagrams/Usecase/UC19_Dat_Gia_Luot_Va_Goi_Luot/UC19_SSD.drawio) | Quản trị viên đặt giá lượt và gói lượt |
| [UC-10](../../sdd/diagrams/Usecase/UC10_Soan_Lo_Trinh_Theo_Band/UC10_SSD.drawio) | Giảng viên soạn lộ trình theo band | | |

## 3. Truy vết yêu cầu tới thiết kế và mã nguồn

- Mỗi yêu cầu chức năng trong SRS có mã FR và tiêu chí chấp nhận (AC) viết dạng Given/When/Then để kiểm thử tự động được.
- SDD mục 4.0.1 có ma trận truy vết SRS ↔ SDD ↔ mã nguồn. Mỗi module thiết kế ở mục 4 ghi rõ nhóm FR mà nó hiện thực.
- Chương 4 mục 4.8 đối chiếu từng thành phần thiết kế với file mã nguồn tương ứng.
- Các quyết định thiết kế được ghi theo mã D0xx (SDD mục 8 và chương 4 mục 4.7), kèm phương án đã cân nhắc và lý do loại.

## 4. Ghi chú về phạm vi

- Hệ thống chấm sơ bộ, không cấp chứng chỉ và không thay quyết định của giảng viên. Bài không chắc chắn được chuyển cho giảng viên duyệt.
- Phần được kiểm định là A2–B2. Giao diện hiện đủ sáu band A1–C2 vì mô hình xuất điểm liên tục 1–6, nhưng các ngưỡng ngoài A2–B2 chưa hiệu chuẩn.
- Bài nói độc thoại không đánh giá Interaction (để `null`, lý do `insufficient_evidence`).

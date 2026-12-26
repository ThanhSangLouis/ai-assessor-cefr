# Đối chiếu nguồn Internet — Chương 4

Ngày kiểm tra: 20/12/2026. Tệp: Chuong_4_Thiet_Ke_He_Thong.docx.
Đọc 445 đoạn không rỗng, gồm nội dung bảng, tương ứng 7.192 đơn vị phân tách bằng khoảng trắng trong bản trích xuất. Pxxxx là số thứ tự đoạn XML w:p trong phần thân, bao gồm đoạn trong bảng; không phải số trang Word. Các P có thể gián đoạn vì bỏ qua đoạn trống.

## Kết quả và giới hạn

Chưa xác nhận trường hợp sao chép nguyên văn dài từ nguồn Internet trong phạm vi các truy vấn và trang đã đọc. Các điểm dưới đây chủ yếu là kiến thức có nguồn đối chiếu, cần bổ sung trích dẫn học thuật, không đủ để kết luận đạo văn. Không có tỉ lệ đạo văn hay tỉ lệ AI hợp lệ được tính trong rà soát này. Không truy cập kho bài nộp kín của Turnitin/iThenticate; không OCR hay truy tìm nguồn của 31 tài nguyên ảnh nhúng trong bản mới nhất (có thể dùng lặp). Các phát biểu riêng của dự án được nhận diện là nội dung cần bằng chứng nội bộ; chưa xác minh mọi đường dẫn/mã/đếm/thông số đó trong revision hiện hành.

## Những vị trí nên đánh dấu để bổ sung nguồn

### C4-01 — P0004, mục 4.1 — Khái niệm sơ đồ ngữ cảnh

- Văn bản: “SpeakUp được vẽ thành một khối duy nhất. Xung quanh là những người dùng nó và những dịch vụ bên ngoài mà nó gọi tới.”
- Nguồn đã mở: [Simon Brown, C4 model — System context diagram](https://c4model.com/diagrams/system-context), đoạn mở đầu và Supporting elements.
- Trích nguồn ngắn: “your system as a box in the centre, surrounded by its users”.
- Đối chiếu: cùng cấu trúc khái niệm hệ thống trung tâm — người dùng — hệ thống bên ngoài; tiếng Việt không trùng nguyên văn với nguồn tiếng Anh. Đây là định nghĩa phổ biến.
- Kết luận: tương đồng ý tưởng/kiến thức; không có bằng chứng sao chép lời. Có thể bổ sung dẫn nguồn C4 nếu sơ đồ dùng cách tiếp cận đó, không tự quy sơ đồ của nhóm thành C4 chỉ vì giống hình thức.
- Đánh dấu: vàng, nhãn “Kiến thức nền cần nguồn”, không ghi “đạo văn”.

### C4-02 — P0021, mục 4.2.1 — Giải thích container

- Văn bản: “Mỗi dịch vụ là một chương trình chạy riêng trong một container (một "hộp" đóng gói sẵn chương trình và thư viện nó cần).”
- Nguồn đã mở: [Docker — What is a container?](https://docs.docker.com/learn/content/what-is-a-container/), What a container is; trang hiện ghi Published/Verified Oct 21, 2026.
- Trích nguồn ngắn: “Containers fix this by packaging an app together with everything it needs to run”.
- Đối chiếu: cùng nội dung đóng gói chương trình và phụ thuộc; Docker cũng giải thích container là process chạy cách ly. Không phát hiện chuỗi tiếng Việt dài giống hệt.
- Kết luận: kiến thức thông dụng, mức nghi sao chép thấp; thêm nguồn công nghệ nếu báo cáo yêu cầu trích dẫn lý thuyết.

### C4-03 — P0041, mục 4.2.3 — Ports & Adapters

- Văn bản: “Thư viện thật (Whisper, Silero, MongoDB…) được cắm vào qua "bộ chuyển đổi" nằm ngoài phần nghiệp vụ. Cách làm này gọi là Ports & Adapters.”
- Nguồn đã mở: [Alistair Cockburn — Hexagonal architecture, original 2005 article](https://alistair.cockburn.us/hexagonal-architecture), Intent, Nature of the Solution và đoạn SQL/flat-file/mock database.
- Trích nguồn ngắn: “developed and tested in isolation from its eventual run-time devices and databases”.
- Đối chiếu: khái niệm cổng, bộ chuyển đổi, cô lập nghiệp vụ và dùng bộ giả để test trùng ở cấp nguyên lý. Ví dụ Whisper và src/aicefr/ports.py là chi tiết dự án.
- Kết luận: nên dẫn nguồn gốc mẫu kiến trúc; chưa có bằng chứng đoạn này được dịch/sao chép từ đúng bài Cockburn. Giữ riêng lý thuyết có trích dẫn với tuyên bố implementation phải có đường dẫn mã.

### C4-04 — P0107, mục 4.3.1 — Collection/document và bảng/dòng

- Văn bản: “Nó dùng collection (tương tự một bảng) chứa các document (tương tự một dòng, nhưng có thể lồng dữ liệu bên trong).”
- Nguồn đã mở: [MongoDB — FAQ: MongoDB Fundamentals](https://www.mongodb.com/docs/manual/faq/fundamentals/), How does a collection differ from a table?; [MongoDB Basics](https://www.mongodb.com/resources/products/fundamentals/basics) đã đọc nội dung qua kết quả truy vấn, bổ trợ cho nested documents.
- Trích nguồn FAQ ngắn: “Documents are analogous to records or rows in a relational database table.”
- Đối chiếu: ánh xạ collection–table và document–row giống cùng hệ định nghĩa trong tài liệu MongoDB. Đây là tương đồng nội dung sát, nhưng quá cơ bản để xem riêng nó là chứng cứ đạo văn.
- Kết luận: đánh dấu bổ sung nguồn nhà cung cấp; chưa xác nhận trùng câu tiếng Việt. Phần giải thích nested documents cần nguồn MongoDB Basics nếu giữ.

### C4-05 — P0230, mục 4.4 — Vòng đời và chuyển trạng thái

- Văn bản: “Sơ đồ trạng thái (State Machine Diagram) cho biết một đối tượng đi qua những trạng thái nào trong suốt vòng đời và sự kiện nào làm nó đổi trạng thái.”
- Nguồn đã mở: [IBM — State machines](https://www.ibm.com/docs/en/dma?topic=diagrams-state-machines), đoạn định nghĩa và Event-driven behavior.
- Trích nguồn ngắn: “the sequence of states of an object, the events that cause a transition”.
- Đối chiếu: tương đồng định nghĩa, không trùng lời tiếng Việt. Nhãn sự kiện [điều kiện] / hành động là ký pháp phổ biến, không phải sáng tạo riêng có thể truy tác giả từ một trang.
- Kết luận: cần nguồn lý thuyết UML nếu dùng trong chương học thuật, không phải nghi vấn đạo văn có bằng chứng.

### C4-06 — P0344, mục 4.5 — Ký hiệu thông điệp tuần tự

- Văn bản: “mũi tên nét liền đầu đặc là lời gọi đồng bộ, mũi tên đầu mở là thông điệp bất đồng bộ, mũi tên nét đứt là kết quả trả về.”
- Nguồn đã mở: [UML-diagrams.org — UML Message](https://www.uml-diagrams.org/interaction-message.html), Synchronous Call, Asynchronous Call, Reply Message.
- Trích nguồn ngắn: “Synchronous call messages are shown with filled arrow head.”
- Đối chiếu: khớp ký hiệu tiêu chuẩn; đây là tài liệu giải thích UML độc lập, không phải cơ quan sở hữu chuẩn. Trang IBM Messages in UML diagrams cũng xuất hiện qua search nhưng thao tác mở báo lỗi; không dùng như chứng cứ đã đọc đầy đủ. PDF OMG UML 2.5.1 mở báo lỗi; không tuyên bố đã kiểm tra chuẩn gốc.
- Kết luận: trùng quy ước tiêu chuẩn không chứng minh sao chép văn; thêm dẫn nguồn UML. Không kết luận các hình thực tế đã vẽ đúng vì chưa kiểm ảnh.

### C4-07 — P0417, mục 4.7 — Định nghĩa ADR

- Văn bản: “Mỗi bản ghi nêu bối cảnh, các phương án đã xét, phương án được chọn và cái giá phải trả.”
- Nguồn đã mở: [AWS Prescriptive Guidance — Architectural decision record process](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html), đoạn mở đầu và ADR contents.
- Trích nguồn ngắn: “Each ADR describes the architectural decision, its context, and its consequences.”
- Đối chiếu: cùng khung context–decision–consequences, có bổ sung alternatives. Không phát hiện trùng nguyên văn tiếng Việt.
- Kết luận: kiến thức nền; dẫn nguồn phương pháp và trỏ SDD cho 19 ADR riêng của dự án. Không dùng số 19 để xác nhận độ nguyên gốc.

## Quan sát văn phong có thể cần rà soát, không phải phát hiện AI

1. **P0002 và P0486** lặp lập trường “SDD lệch với mã thì theo mã”. Tính đối xứng mở–kết và nhắc lại khá giống văn bản đã được biên tập theo khuôn; người viết cũng thường dùng cách này. Độ đặc hiệu để nhận diện AI rất thấp. Có thể rút gọn một chỗ nếu dư, không sửa chỉ để tránh detector.
2. **P0232, P0254, P0270, P0290, P0310** đều mở bằng định nghĩa đối tượng, rồi nêu lý do cơ chế và lợi ích. Khuôn đoạn đều là dấu hiệu biên tập cần xem lịch sử soạn thảo; cũng phù hợp chương thiết kế có cùng dạng đối tượng. Riêng P0290 nói “bốn cơ chế” nhưng liệt kê đổi mật khẩu, xác minh, tạm khoá, tắt/bật và xoá (năm nhóm nếu tính riêng); đây là lỗi nhất quán cần tác giả xác minh, không là bằng chứng AI.
3. **P0114** “nên danh sách không thể cũ hơn mã” và **P0120** “kể cả khi lộ cơ sở dữ liệu, người khác cũng không dùng lại được phiên” dùng khẳng định tuyệt đối. Cần nêu điều kiện CI/check chạy và giả định bảo mật; đây là kiểm chứng claim, không suy đoán tác giả. Không tiến hành đánh giá hay tìm điểm yếu mật mã.

Các đường dẫn, tên lớp, mã quyết định và số liệu dự án rất cụ thể; chúng giúp yêu cầu chứng minh dễ hơn nhưng không xác lập rằng người hay AI viết. Bằng chứng phù hợp là bản nháp, lịch sử sửa, nhật ký dùng AI thực tế và giải trình tác giả.

## Căn cứ về giới hạn AI detection

- [Turnitin — Why can't I see the AI writing detection report?](https://helpcenter.turnitin.com/hc/en-us/articles/46468418712461-Why-can-t-I-see-the-AI-writing-detection-report), đã mở: tài liệu hiện nêu tiếng Anh và tám ngôn ngữ ngoài Anh (Spanish, Japanese, Arabic, Turkish, Dutch, German, Greek, French), không liệt kê tiếng Việt. Trích ngắn: “If a submission is in an unsupported language, the AI writing detector will not process it.” Không được dùng hạn chế này để khẳng định mọi detector đều không hỗ trợ tiếng Việt.
- [Turnitin — AI writing detection model](https://guides.turnitin.com/hc/en-us/articles/28294949544717-AI-writing-detection-model), phần December 2023: có nhắc không sử dụng AI score làm căn cứ duy nhất cho hành động bất lợi đối với sinh viên. Đây là hướng dẫn trong ngữ cảnh một đợt báo cáo cũ, không phải kết quả detector áp dụng cho hai tệp đang xét.
- [OpenAI — New AI classifier for indicating AI-written text](https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/), đã mở: classifier cũ ngừng cung cấp từ 20/07/2023 vì độ chính xác thấp. Trích ngắn: “the AI classifier is no longer available due to its low rate of accuracy.” Là ví dụ lịch sử về giới hạn công cụ cụ thể, không đánh giá sản phẩm hiện nay.

## Nhật ký truy vấn Chương 4

Ngày 20/12/2026. Mỗi dòng dưới là một truy vấn thực tế; kết quả chỉ là phạm vi web được truy xuất, không chứng minh không có nguồn khác.

1. "Sơ đồ ngữ cảnh cho thấy hệ thống từ bên ngoài nhìn vào"
2. "MongoDB không chia dữ liệu thành bảng và dòng"
3. "Sơ đồ tuần tự cho biết các thành phần trao đổi với nhau"
4. "Mỗi dịch vụ là một chương trình chạy riêng trong một container"
5. site.alistair.cockburn.us hexagonal architecture mock database adapter 2005
6. site.mongodb.com docs databases collections documents tables rows
7. site.guides.turnitin.com AI writing detection supported languages English Spanish Japanese not sole basis
8. site.openai.com new AI classifier low rate accuracy non-English
9. site.c4model.com diagrams system context single system people external systems
10. site.docker.com resources what container standard unit software dependencies
11. site.thoughtworks.com architecture decision record context decision consequences
12. site.omg.org UML 2.5.1 sequence synchronous asynchronous solid open arrow return dashed state transition
13. "Bên trong core có năm phần" facade
14. "Thư viện thật" "bộ chuyển đổi" "Ports"
15. "Mỗi bản ghi nêu bối cảnh" "phương án"
16. "Sơ đồ trạng thái" "sự kiện nào" "vòng đời"
17. site.ibm.com docs UML sequence diagrams messages solid arrowhead asynchronous open arrowhead
18. site.ibm.com docs UML state machine diagrams lifetime object transitions events

Không phát hiện kết quả xác nhận một chuỗi nguyên văn tiếng Việt dài trong 8 truy vấn đặc trưng (1–4, 13–16); một số trả về tài liệu chỉ liên quan chủ đề, không được gọi là nguồn gốc sao chép.


Ghi chú phiên bản: hai DOCX được cập nhật bởi tiến trình khác trong phiên. Chương 4 giữ nguyên toàn bộ chữ; số tài nguyên media thay đổi từ 36 xuống 31. Bản đánh dấu được tạo từ tệp mới nhất, SHA-256 trong báo cáo tổng hợp. Root cũng mở được bản chuẩn OMG/ISO 19505-2:2012 cho include/extend; việc này không đổi giới hạn mở lỗi PDF UML 2.5.1 của ghi chép này.

# Bổ sung trích dẫn và biên tập Chương 3, Chương 4

Ngày 20/12/2026. Chỉnh trực tiếp hai file DOCX gốc theo yêu cầu của Nguyên; có bản sao trước khi sửa ngoài repo. Báo cáo rà soát và hai bản tô màu trước đó mô tả phiên bản trước đợt biên tập này.

## Nội dung đã thực hiện

| Tệp | Đoạn được biên tập | Chú thích chân trang mới | Trang Word sau chỉnh |
|---|---:|---:|---:|
| Chương 3 | 4 | 6 | 48 |
| Chương 4 | 17 | 7 | 45 |

Các trích dẫn dùng chú thích chân trang Word có liên kết nguồn, gồm CEFR, UML, User Story, Gherkin, payOS, sơ đồ ngữ cảnh, Docker, Ports & Adapters, MongoDB và ADR. Trích dẫn SRS nội bộ ghim bản lưu Git 324689ad ngày 15/12/2026 để giữ nguyên số 108 FR, 10 mục lịch sử và 41 Use Case của chương. Không dùng nguồn lý thuyết để chứng nhận mã hoặc kết quả thực nghiệm của dự án.

Đã rút gọn câu dẫn, thay cách diễn đạt khẩu ngữ bằng thuật ngữ rõ nghĩa và giảm các đoạn giải thích theo khuôn. Giữ các danh sách trạng thái, quy tắc nghiệp vụ, mã Use Case, số liệu và thông số trong phần nội dung chuyên môn. Cụm “bốn cơ chế” ở đoạn vòng đời tài khoản được đổi thành “các cơ chế”; toàn bộ danh sách cơ chế giữ nguyên để tránh áp một số đếm không khớp danh sách.

## Bảo toàn định dạng và kiểm tra

- Giữ thuộc tính đoạn, các style hiện hữu, phần in đậm/in nghiêng và font riêng của đường dẫn/mã. Chỉ bổ sung style cho chú thích chân trang mới.
- Không đổi cấu trúc, kích thước và màu bảng; hình ảnh, header/footer, đánh số và thiết lập trang giữ nguyên.
- Kiểm tra native footnotes: đủ 6 tham chiếu/6 chú thích ở Chương 3, 7 tham chiếu/7 chú thích ở Chương 4; đủ 14 đích liên kết nguồn.
- Dựng đúng hai file bằng Microsoft Word 15.0 và xem toàn bộ 93 trang ở kích thước raster gốc 96 dpi; kiểm tra chú thích không chồng nội dung hay bị cắt.
- Chương 3 từ 47 lên 48 trang do thêm chú thích chân trang; Chương 4 vẫn 45 trang. Các ngắt trang và ràng buộc bảng hiện hữu được giữ.
- Không chạy kiểm thử phần mềm vì không sửa mã. Không đếm lại hoặc kiểm nghiệm toàn bộ số liệu chuyên môn; các số liệu đó giữ theo tài liệu đầu vào.
- Nhật ký AI ghi tại W14, sheet Nguyên, A7:F7. Không có commit hoặc push trong đợt chỉnh sửa.

## Nguồn và vị trí chú thích

### Chương 3

- Đoạn P0003, chú thích 1: [CEFR descriptors search](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search).
- Đoạn P0105, chú thích 2: [SRS-AICEFR-001](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/324689ad60dc2c1828f59967fb98d422c05bfea3/docs/srs/SRS.md).
- Đoạn P0180, chú thích 3: [Unified Modeling Language (OMG UML), Superstructure](https://www.omg.org/spec/UML/ISO/19505-2/PDF#page=623).
- Đoạn P0961, chú thích 4: [payOS API](https://payos.vn/docs/api/).
- Đoạn P1052, chú thích 5: [User Story Template](https://agilealliance.org/glossary/user-story-template/).
- Đoạn P1052, chú thích 6: [Gherkin Reference](https://cucumber.io/docs/gherkin/reference/).
### Chương 4

- Đoạn P0004, chú thích 1: [System context diagram](https://c4model.com/diagrams/system-context).
- Đoạn P0021, chú thích 2: [What is a container?](https://docs.docker.com/learn/content/what-is-a-container/).
- Đoạn P0041, chú thích 3: [Hexagonal architecture: the original 2005 article](https://alistair.cockburn.us/hexagonal-architecture).
- Đoạn P0107, chú thích 4: [FAQ: MongoDB Fundamentals](https://www.mongodb.com/docs/manual/faq/fundamentals/).
  Nguồn bổ sung trong cùng chú thích: [Documents](https://www.mongodb.com/docs/manual/core/document/).
- Đoạn P0230, chú thích 5: [Unified Modeling Language (OMG UML), Superstructure](https://www.omg.org/spec/UML/ISO/19505-2/PDF#page=555).
- Đoạn P0344, chú thích 6: [Unified Modeling Language (OMG UML), Superstructure](https://www.omg.org/spec/UML/ISO/19505-2/PDF#page=527).
- Đoạn P0417, chú thích 7: [Architectural decision record process](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html).

## Đối chiếu lời văn đã chỉnh

Mã P là thứ tự đoạn OOXML trong thân DOCX, bao gồm đoạn trong bảng; không phải số trang.

### Chương 3

**P0018**

- Trước: SRS mục 2.6 định nghĩa hệ thống quy tắc nghiệp vụ chi phối toàn bộ thiết kế và hiện thực mã nguồn; mỗi quy tắc được ràng buộc trực tiếp trong mã và kiểm chứng bằng kiểm thử tự động. Bảng 3.1 tổng hợp các quy tắc nghiệp vụ trọng yếu đang hiệu lực trên nhánh 
- Sau: SRS mục 2.6 trình bày các quy tắc nghiệp vụ làm căn cứ cho thiết kế và lập trình. Mã nguồn thực thi các quy tắc này; các kiểm thử tự động kiểm tra việc tuân thủ. Bảng 3.1 liệt kê những quy tắc trọng yếu đang áp dụng trên nhánh 

**P0180**

- Trước:  và tác nhân chỉ nối tới Use Case cơ sở.
- Sau: . Trong sơ đồ này, tác nhân chỉ nối tới Use Case cơ sở.

**P1052**

- Trước: SRS mục 5 mô tả các User Story theo mẫu 
- Sau: Các User Story trong SRS mục 5 sử dụng mẫu 

**P1052**

- Trước:  gắn trực tiếp với tiêu chí chấp nhận dạng 
- Sau:  và tiêu chí chấp nhận dạng 

**P1052**

- Trước:  và kiểm thử tự động. Bảng 3.24 trích các User Story tiêu biểu cho ba vai trò người dùng.
- Sau: . Các tiêu chí này được liên kết với kiểm thử tự động. Bảng 3.24 trình bày một số User Story tiêu biểu cho ba vai trò người dùng.

**P1088**

- Trước: ), vượt ngưỡng cam kết tối thiểu (≥ 5 NFR). Mỗi yêu cầu đều đi kèm ngưỡng đo rõ ràng và công cụ kiểm chứng trên nhánh 
- Sau: ). Số lượng này đáp ứng mức tối thiểu đã cam kết (≥ 5 NFR). Bảng 3.25 nêu ngưỡng đo và công cụ kiểm chứng cho từng yêu cầu trên nhánh 

### Chương 4

**P0002**

- Trước: Chương 3 nói hệ thống phải làm gì. Chương này nói hệ thống được dựng ra sao để làm những việc đó. Mọi sơ đồ và con số dưới đây đều lấy từ mã nguồn nhánh 
- Sau: Chương 4 trình bày cách tổ chức SpeakUp để đáp ứng các yêu cầu ở Chương 3. Các sơ đồ và số liệu được tổng hợp từ mã nguồn nhánh 

**P0002**

- Trước:  của dự án. Chỗ nào tài liệu thiết kế cũ (SDD) lệch với mã, chương này viết theo mã.
- Sau: . Những điểm chưa thống nhất trong SDD được đối chiếu và trình bày theo mã nguồn.

**P0004**

- Trước: Sơ đồ ngữ cảnh cho thấy hệ thống từ bên ngoài nhìn vào. SpeakUp được vẽ thành một khối duy nhất. Xung quanh là những người dùng nó và những dịch vụ bên ngoài mà nó gọi tới.
- Sau: Sơ đồ ngữ cảnh mô tả SpeakUp trong mối liên hệ với người dùng và các dịch vụ bên ngoài. SpeakUp được biểu diễn bằng một khối duy nhất; các tác nhân và dịch vụ có tương tác với hệ thống được đặt xung quanh.

**P0021**

- Trước: Mỗi dịch vụ là một chương trình chạy riêng trong một container (một "hộp" đóng gói sẵn chương trình và thư viện nó cần).
- Sau: Mỗi dịch vụ chạy trong một container riêng, chứa chương trình và các thư viện cần thiết.

**P0027**

- Trước: Bên trong core có năm phần. Mỗi phần có một 
- Sau: Core gồm năm phần nghiệp vụ, mỗi phần cung cấp một 

**P0027**

- Trước: , nghĩa là một "cửa giao tiếp" duy nhất. Phần này muốn dùng dữ liệu của phần kia thì phải đi qua cửa đó, không được đọc thẳng dữ liệu của nhau.
- Sau:  làm đầu mối giao tiếp duy nhất. Các phần trao đổi dữ liệu qua facade của nhau, không truy cập trực tiếp dữ liệu nội bộ của phần khác.

**P0033**

- Trước: các cửa đó
- Sau: các facade đó

**P0041**

- Trước: Mã nghiệp vụ chỉ biết các "cổng" (giao diện trừu tượng) khai báo trong 
- Sau: Mã nghiệp vụ làm việc qua các "cổng" (giao diện trừu tượng) khai báo trong 

**P0041**

- Trước: Thư viện thật (Whisper, Silero, MongoDB…) được cắm vào qua "bộ chuyển đổi" nằm ngoài phần nghiệp vụ. Cách làm này gọi là 
- Sau: Các thư viện Whisper, Silero và MongoDB kết nối với phần nghiệp vụ qua các "bộ chuyển đổi" nằm bên ngoài phần này. Đó là cách tổ chức theo kiến trúc 

**P0041**

- Trước: Lợi ích là có thể thay Whisper bằng bộ nhận dạng giả khi kiểm thử mà không sửa dòng nghiệp vụ nào.
- Sau: Khi kiểm thử, nhóm có thể thay Whisper bằng bộ nhận dạng giả mà không cần sửa mã nghiệp vụ.

**P0107**

- Trước: SpeakUp lưu dữ liệu trong MongoDB. MongoDB không chia dữ liệu thành bảng và dòng như cơ sở dữ liệu quan hệ. Nó dùng 
- Sau: SpeakUp lưu dữ liệu trong MongoDB dưới dạng các 

**P0107**

- Trước:  (tương tự một bảng) chứa các 
- Sau:  (tương ứng với bảng trong cơ sở dữ liệu quan hệ) chứa các 

**P0107**

- Trước:  (tương tự một dòng, nhưng có thể lồng dữ liệu bên trong).
- Sau:  (tương ứng với dòng). Document còn có thể chứa dữ liệu lồng nhau.

**P0230**

- Trước: Sơ đồ trạng thái (State Machine Diagram) cho biết một đối tượng đi qua những trạng thái nào trong suốt vòng đời và sự kiện nào làm nó đổi trạng thái.
- Sau: Sơ đồ trạng thái (State Machine Diagram) mô tả các trạng thái trong vòng đời của một đối tượng và các sự kiện làm thay đổi trạng thái.

**P0232**

- Trước: Bài nộp đại diện cho một lần sinh viên gửi bản ghi âm bài nói để hệ thống chấm điểm CEFR. Vì chuỗi chấm điểm chạy nền tách biệt khỏi yêu cầu tải tệp và một số bài cần giảng viên kiểm tra lại, hệ thống theo dõi chặt chẽ sáu trạng thái trong suốt vòng đời xử lý. Nhờ vậy, giao diện cập nhật đúng tiến trình cho sinh viên, chỉ trừ lượt khi bài có kết quả hợp lệ, và ngăn việc ghi đè quyết định đã được giảng viên xác nhận.
- Sau: Mỗi lần sinh viên gửi bản ghi âm để chấm CEFR tạo thành một bài nộp. Chuỗi chấm điểm chạy nền sau bước tải tệp; một số bài còn cần giảng viên kiểm tra lại. Hệ thống dùng sáu trạng thái để theo dõi quá trình này, cập nhật tiến trình cho sinh viên, chỉ trừ lượt khi có kết quả hợp lệ và ngăn ghi đè quyết định giảng viên đã xác nhận.

**P0254**

- Trước: Lượt giữ chỗ là một bản ghi trong sổ cái sử dụng lượt (run_ledger), được tạo ngay khi người học bắt đầu một tác vụ có tính lượt như nộp bài đánh giá, ghi âm bước học trong lộ trình, nhờ AI viết lại hoặc tạo đoạn đọc luyện từ. Cơ chế giữ chỗ trước và tất toán sau giúp ngăn người dùng chạy nhiều tác vụ vượt quá số dư, đồng thời bảo đảm chỉ trừ tiền theo thời lượng thực khi có kết quả và tự động hoàn lượt nếu xử lý thất bại.
- Sau: Khi người học bắt đầu một tác vụ có tính lượt, hệ thống tạo bản ghi giữ chỗ trong sổ cái sử dụng lượt (run_ledger). Các tác vụ này gồm nộp bài đánh giá, ghi âm bước học trong lộ trình, nhờ AI viết lại và tạo đoạn đọc luyện từ. Lượt được giữ trước để các tác vụ chạy đồng thời không vượt số dư. Khi có kết quả, hệ thống tất toán theo thời lượng thực; nếu xử lý thất bại, lượt được tự động hoàn trả.

**P0270**

- Trước: Vì kết quả thanh toán có thể về đồng thời từ nhiều nguồn (trang trả về trình duyệt, thông báo tự động từ payOS, hoặc tác vụ đối soát định kỳ), vòng đời đơn được cài đặt theo mẫu State để bảo đảm mỗi đơn chỉ chốt trạng thái một lần duy nhất và cộng lượt không bị trùng.
- Sau: Kết quả thanh toán có thể đến đồng thời từ trang trả về trình duyệt, thông báo tự động của payOS hoặc tác vụ đối soát định kỳ. Vòng đời đơn được cài đặt theo mẫu State để mỗi đơn chỉ chốt trạng thái một lần và không cộng trùng lượt.

**P0290**

- Trước: Trong mã nguồn, vòng đời tài khoản chịu sự kiểm soát trực tiếp của bốn cơ chế trạng thái:
- Sau: Vòng đời tài khoản trong mã nguồn được quản lý bằng các cơ chế:

**P0310**

- Trước: Tách riêng bản nháp với bản đang xuất bản cho phép giảng viên biên soạn, thêm chặng và kiểm thử nội dung mà không làm lộ bài dở dang tới người học.
- Sau: Giảng viên biên soạn, thêm chặng và kiểm thử nội dung trên bản nháp; người học chỉ thấy bản đã xuất bản.

**P0310**

- Trước: Khi lộ trình không còn sử dụng, trạng thái lưu trữ giúp ẩn lộ trình khỏi danh sách hoạt động mà vẫn giữ nguyên lịch sử luyện tập của sinh viên.
- Sau: Khi ngừng sử dụng một lộ trình, giảng viên chuyển lộ trình sang trạng thái lưu trữ để ẩn khỏi danh sách hoạt động và giữ lại lịch sử luyện tập của sinh viên.

**P0326**

- Trước: Khác với sơ đồ tuần tự hệ thống ở Chương 3 (coi SpeakUp là một hộp đen), sơ đồ ở đây mở hộp ra, cho thấy từng thành phần bên trong làm gì.
- Sau: Sơ đồ tuần tự hệ thống ở Chương 3 thể hiện SpeakUp như một hộp đen; sơ đồ thiết kế trong chương này thể hiện trách nhiệm và tương tác của từng thành phần bên trong.

**P0417**

- Trước: Mỗi bản ghi nêu bối cảnh, các phương án đã xét, phương án được chọn và cái giá phải trả.
- Sau: Bản ghi trình bày bối cảnh, các phương án đã cân nhắc, phương án được chọn và những đánh đổi đi kèm.

**P0453**

- Trước: Thiết kế chỉ có giá trị khi khớp với mã. SDD mục 7 là bảng ánh xạ từng thành phần thiết kế tới tệp mã nguồn.
- Sau: SDD mục 7 ánh xạ từng thành phần thiết kế tới tệp mã nguồn để đối chiếu thiết kế với phần đã triển khai.

**P0486**

- Trước: . Chỗ nào sơ đồ cũ trong SDD lệch với mã thì sơ đồ được sửa theo mã, không sửa mã theo sơ đồ.
- Sau: . Những điểm khác biệt với sơ đồ cũ trong SDD đã được điều chỉnh trong sơ đồ, dựa trên mã nguồn.

## Bản sao trước chỉnh sửa

D:\LAPTRINH\TLCN\ai-assessor-cefr-runtime\document-edit-2026-12-20\backup-20261220T095209Z

## Dấu vân tay tệp cuối

- Chương 3: `a16ade4fb191624fe91222ea2ddf9b13d9beb614bef7df6736c081d4f62166eb`.
- Chương 4: `00318523b1600778acd59f9523677a95e6b10506829c1fbb5139b1c0241790d9`.
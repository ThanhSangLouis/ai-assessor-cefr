# Đề xuất cập nhật hồ sơ kiểm thử TC2.5

**Ngày rà soát** 18/12/2026
**Trạng thái** Đã bổ sung và chạy xanh bộ 198 TC tự động trên `wt-dev`
**Mốc code** `wt-dev` trên nhánh `dev`, HEAD `f68a01e5` có thay đổi cục bộ (bổ sung test, sửa `shadow.js`, cập nhật `docs/test/`). Tại mốc Git đã commit, cây mã của HEAD trùng với commit phát hành `cdddb442` của PR #256. Kết quả CI #783 không bao gồm thay đổi cục bộ.

## 0. Nội dung đang viết và trạng thái rubric

Bộ testcase chi tiết theo màn hình và luồng đã được hoàn thiện tại `docs/test/testcases/` với **198 mã TC** trong **41 file**, đối chiếu khớp **198/198 (100%)** tới **158 hàm test** (`174` lượt kiểm pytest trong `docs/test/testcases/pytest-tc25.txt`). Lượt chạy cục bộ trên MongoDB 7 và Playwright Chromium đạt **174 passed**, 4 bộ test truy vết (`test_lessons_traceability.py`, `test_practice_traceability.py`, `test_product_traceability.py`, `test_ui_traceability.py`) đạt **95 passed**.

| Tiêu chí | Ngưỡng cao nhất | Bằng chứng và việc còn thiếu |
| --- | --- | --- |
| Độ phủ dòng lệnh ở mô-đun cốt lõi | ≥ 70% | CI #783 cho 93,09% toàn phạm vi đo. Ngày 19/12 đã chốt phạm vi kỹ thuật gồm 7 package và 2 tệp điều phối, tất cả ≥ 70%; thấp nhất là audio 72,29%. Xem [bảng độ phủ](README.md). |
| Test case được tự động hóa | ≥ 70% | **198/198 ca (100%)** trong bộ 41 file đã đối chiếu khớp với test tự động (`158` hàm test, `174` pytest items trong `docs/test/testcases/pytest-tc25.txt`), chạy cục bộ **174 passed**. Cần đưa lên PR chính thức để xác nhận trên CI. |
| Test pass ở lần CI cuối | 100% | CI #783 xanh; bộ `@docs/test/testcases/pytest-tc25.txt` chạy cục bộ đạt **174/174 passed**. Cần chốt lượt CI trên PR chính thức sau khi đưa thay đổi vào nhánh, lấy đủ pass/fail/skip từng job. |
| Defect Critical/Blocker còn tồn | 0 | Đã cập nhật [DEFECTS.md](../../test/DEFECTS.md): DF-31/32 đã phát hành; 0 lỗi Cao đang mở theo thang dự án. DF-33 Trung bình sửa cục bộ, chờ PR; hai giới hạn mô hình ở mục 2. |
| Tầng kiểm thử đã triển khai | ≥ 4 | Có bằng chứng cho bốn nhóm: unit, tích hợp, E2E và phi chức năng. Cần gom liên kết mã test và log của từng nhóm trong bản nộp. |

**Kết luận tại thời điểm rà:** tiêu chí tự động hóa và 4 tầng kiểm thử đã có bằng chứng đầy đủ trên `wt-dev`; ngày 19/12 đã cập nhật defect, phạm vi coverage và tổng hợp log CI #783. Còn cần chạy CI trên PR chính thức sau khi tích hợp các thay đổi cục bộ vào nhánh theo Git Rules.

## 1. Phạm vi rà soát

Đọc bằng công cụ để lập chỉ mục toàn bộ các tệp mã thuộc năm thư mục dưới đây, bỏ bundle sinh tự động và khai báo TypeScript sinh tự động. Sau đó đối chiếu 32 kế hoạch con với tên test trong mã, đọc trực tiếp các luồng và test liên quan đến những điểm lệch ưu tiên. Lượt này chưa rà hành vi của từng nhánh trong toàn bộ mã và chưa chạy test.

| Phạm vi | Tệp mã đã lập chỉ mục |
| --- | ---: |
| `src` | 216 |
| `frontend/src` | 216 |
| `tests` | 170 |
| `tools` | 33 |
| `scripts` | 8 |
| **Tổng** | **643** |

Trong Python tìm thấy 1.660 định nghĩa test theo phân tích cú pháp. Trong frontend có 32 tệp test. Số định nghĩa hàm, số ca tham số hóa chạy trong CI và số ca nghiệp vụ trong tài liệu là ba đơn vị đo khác nhau.

## 2. Những mục nên cập nhật sau khi duyệt

| Ưu tiên | Tài liệu và phát hiện | Đề xuất |
| --- | --- | --- |
| 1 | [TEST_PLAN.md](../../test/TEST_PLAN.md) ghi 27 kế hoạch con. Mục 7 dẫn 29 file, trong khi có 32 file `TEST_PLAN_*.md`. D113, D115 và D119 chưa có trong mục lục. | Bổ sung ba kế hoạch và phân loại hồ sơ hiện hành với hồ sơ lịch sử để dựng mẫu số TC2.5. |
| 1 | Kế hoạch tổng mô tả 35 trang HTML và CI trên `main`. SDD D136 và `services/web/pages.py` mô tả React với khung HTML. CI hiện chạy unit, frontend Vitest, E2E Chromium/Firefox và tích hợp MongoDB/Redis cho PR vào `production`. [SDD](../../sdd/SDD.md) · [CI](../../../.github/workflows/ci.yml) | Cập nhật kiến trúc, luồng PR, bốn nhóm test dùng đối chiếu rubric và vị trí log. Ghi tách các kiểm tra lint, build và quét bảo mật. |
| 1 | Kế hoạch tổng và README vẫn dùng **91,07%** từ tháng 11 làm mốc tổng hợp. Artifact của CI #783 trả **15.627/16.787 dòng, 93,09%**. Các package đã kiểm tra gồm audio 72,29%, ASR 87,77%, QC 98,10%, scoring 92,17%, report 97,83% và core assessment 94,08%. | Thêm số mới kèm revision và phần coverage theo mô-đun. Giữ kết quả tháng 11 dưới lịch sử. Đối chiếu danh sách mô-đun cốt lõi trong SRS trước khi chốt ngưỡng rubric. |
| 2 | D023 có 46 tên `test_*` trích từ Markdown chưa đối chiếu được với định nghĩa Python cùng tên. D034 có 39 tên và ngay đầu tài liệu đã ghi rõ các test gói dịch vụ là lịch sử. D115 có ca ghi theo hành vi và tham chiếu cả file, nên bộ quét tên hàm không xác định được liên kết. | Rà từng ca D023 theo luồng luyện tập hiện tại, gắn test thay thế hoặc đánh dấu ca hết hiệu lực. Để D034 ở lịch sử. Nối các ca D115 với tên test Vitest hoặc Playwright cụ thể. Số tên chưa khớp là đầu mối rà soát, chưa phải số ca chưa tự động hóa. |
| 2 | D119 đã có test trình độ trong backend và frontend. Vẫn thiếu một nơi tổng hợp ca chấm điểm, quy đổi band 1–6 và hồi quy làm tròn. README TC2.5 hiện dẫn tới `docs/test/testcase_cham_diem_speaking.md`, nhưng tệp đó không có trong worktree lúc rà. | Dùng skill để phục hồi bản thiết kế dựa trên `scorer.py`, `band_map.py`, `test_scorer.py`, `test_deberta_scorer.py`, `test_d119_level.py` và test React. Mỗi ca có dữ liệu, các bước, kết quả và test tương ứng. |
| 2 | [DEFECTS.md](../../test/DEFECTS.md) vẫn ghi DF-31 và DF-32 chờ phát hành. PR #256 đã merge vào production và cây mã phát hành chứa bản sửa. Còn hai mục DF-O3/DF-O4 được mô tả là giới hạn mô hình. | Cập nhật trạng thái DF-31/DF-32 theo revision phát hành và dẫn tới test hồi quy. Tách giới hạn mô hình khỏi lỗi đang mở. Hồ sơ nội bộ dùng Cao/Trung bình/Thấp, nên cần ghi rõ cách đối chiếu trước khi báo số Critical/Blocker. |

## 3. Minh chứng CI đã xác nhận

Lượt CI #783 trên PR #256 hoàn tất thành công. Đây là [run 49566938875](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875), với [artifact coverage](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875#artifacts).

| Phạm vi | Kết quả đã đọc |
| --- | --- |
| Python unit | 985 passed, 25 skipped. |
| Frontend Vitest | 325 passed trên 32 tệp. |
| Playwright | Chromium 132 passed; Firefox 128 passed, 2 skipped. |
| Tích hợp trên hạ tầng thật | 2.203 passed, 161 skipped ở 6 shard. |

Khi lập tỷ lệ pass CI, ghi rõ công thức và trình bày số skipped riêng. Không cộng hai trình duyệt thành số ca nghiệp vụ duy nhất hoặc đếm trùng unit trong job tích hợp.

## 4. Gói thay đổi xin duyệt

1. Cập nhật `TEST_PLAN.md`, `DEFECTS.md` và chỉ mục evidence theo bản phát hành đã xác minh. Giữ bối cảnh ở các kế hoạch lịch sử.
2. Lập bảng danh mục có mã ca, yêu cầu, tầng, tài liệu nguồn và đường dẫn test. Ưu tiên chấm Speaking, bài nộp và báo cáo, lớp học và quyền, luyện tập, thanh toán payOS. Một ca nghiệp vụ được tính một lần dù có nhiều test hoặc chạy trên nhiều trình duyệt. Ca đã gỡ nằm ngoài mẫu số và có lý do. Ca chưa đối chiếu được ghi rõ trạng thái.
3. Sửa các kế hoạch còn áp dụng dựa trên bảng đó. Chốt tỷ lệ tự động hóa, tỷ lệ pass CI, coverage mô-đun cốt lõi, số lỗi mở theo mức và số tầng sau khi đủ bằng chứng.

Đề xuất ban đầu được lập trước khi sửa tài liệu và test. Đến 19/12, phần tự động hóa, defect và coverage đã cập nhật theo mục 0 và README TC2.5.

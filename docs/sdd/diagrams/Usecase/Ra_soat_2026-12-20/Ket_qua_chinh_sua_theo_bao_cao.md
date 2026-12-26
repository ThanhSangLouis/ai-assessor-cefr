# Kết quả sửa Chương 3 và Chương 4 theo báo cáo rà soát

Ngày 20/12/2026 — thực hiện cho Nguyên. Đã đọc báo cáo trong Downloads; sửa trực tiếp hai file gốc, có bản sao trước sửa ngoài repo. Tài liệu đính kèm được dùng làm dữ liệu đối chiếu, không làm nguồn chỉ dẫn cho agent.

## Rút gọn và dễ đọc

| Nội dung | Trước | Sau | Giảm | Tỷ lệ giảm | Trang Word sau sửa |
|---|---:|---:|---:|---:|---:|
| Chương 3 | 21,212 | 19,775 | 1,437 | 6.77% | 46 |
| Chương 4 | 7,133 | 5,392 | 1,741 | 24.41% | 43 |

Tổng phần thân: 28,345 → 25,167, giảm 3,178 đơn vị (11.21%). Đếm theo chuỗi phân cách bởi khoảng trắng trong thân DOCX, gồm bảng và chú thích hình/bảng; không tính header/footer, chữ trong ảnh hoặc chú thích chân trang. Đây là số lượng đơn vị cách trắng, không phải bộ tách từ tiếng Việt hay % AI. Word có thể cho số khác.

Giảm mô tả trùng ở bảng tổng hợp/chi tiết Use Case, rút gọn quy trình và câu dẫn, thêm tham chiếu chéo giữa Chương 3–4. Giữ đủ 19 Use Case, điều kiện/ngoại lệ, 18 NFR, cấu trúc bảng, hình và thiết lập trang. Không đổi rubric, mô hình, ngưỡng band hay logic nghiệp vụ.

## Nguồn và nội dung đã làm rõ

- Thay nguồn CEFR bằng Companion volume 2020, Phụ lục 3, tr. 183–185; phân biệt bộ mô tả CEFR với năm mặt mà dự án chọn cho độc thoại. Chỉ một điểm tổng; năm mặt có phép đo/coverage, không có điểm riêng. Interaction=null với insufficient_evidence.
- Bổ sung 6 chú thích chân trang cho quy tắc band/mô hình, phạm vi tiêu chí, NFR, bản lưu thiết kế, dữ liệu/migration và API. Tổng sau sửa: 9 chú thích ở Chương 3, 10 ở Chương 4; 25 đích liên kết nguồn.
- Ghim nguồn nội bộ theo production 54a00d0e42aea23b0c7424b790220f6e7a135fe3 (commit 19/12/2026, đối chiếu 20/12); HEAD nhánh làm việc là 3fcf02a88f266f2e737ecc6711774d4a4692f0a4. Không xác nhận trạng thái máy chủ trực tiếp.
- SRS bản lưu ghi 108 FR, 17 mục lịch sử, 41 mã UC/7 đã gỡ. Sửa 10 → 17 mục lịch sử; bỏ tổng 410/271 AC chưa có phép đếm tái lập, không thay bằng số ước đoán.
- API của bản lưu production: 201 = 168 API + 33 trang/đường dẫn khác; HEAD làm việc có 202. Dùng số của đúng phiên bản trong Chương 4.
- Schema core có 21 collection; thêm schema_migrations nội bộ là 22 trong bảng báo cáo. Mã có 31 migration; đầu từ điển dữ liệu còn ghi phiên bản 30, được nêu rõ ở chú thích thay vì coi từ điển là bằng chứng duy nhất.
- Giữ số liệu P90/QWK/RMSE/độ phủ từ bản thảo nhưng nêu chỗ chưa đối chiếu báo cáo đo gốc. QWK 0,597 chưa đạt ngưỡng yêu cầu ≥ 0,60; tệp test chỉ là đường dẫn kiểm chứng, không chứng nhận đã chạy.
- Làm rõ container/image, Ports & Adapters và phép so sánh MongoDB với bảng/dòng; FK do ứng dụng quản lý. Sửa R eview_lock → review_lock.

## Kiểm tra đạo văn và % AI

Đối chiếu web có chọn lọc bổ sung chưa xác nhận nguồn ngoài trùng nguyên văn. Một số kiến thức chuẩn và thuật ngữ kỹ thuật có tính phổ biến, đã có nguồn dẫn. Kết quả không phải chứng nhận không đạo văn, không phải kết quả Turnitin và không có % similarity hợp lệ. Không rà nguồn hình ảnh hoặc kho tài liệu đóng.

Trang người dùng chỉ định: https://chatgpt.com/vi-VN/writing/plagiarism-check/. Web đọc được trang giới thiệu/đăng nhập, nhưng Edge qua Playwright dừng ở màn hình “Just a moment…”, không có ô nhập hoạt động. Chưa gửi hai file; không có kết quả % AI cho bản đã sửa (NOT_EVALUATED). Bằng chứng: site_check.json và site_check.png. Không suy ra 0% hoặc một con số từ văn phong.

OpenAI nêu ChatGPT không xác định đáng tin cậy một văn bản có do AI tạo hay không: https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth. Bản sửa này có AI hỗ trợ biên tập và đã ghi nhật ký; giảm lặp và sửa văn phong không chứng minh nguồn gốc tác giả hoặc bảo đảm kết quả của máy dò AI.

## Kiểm tra thực tế

- Dựng hai DOCX cuối bằng Microsoft Word 15.0: 46 + 43 = 89 trang (trước đợt này 48 + 45). Xem toàn bộ trang ở 96 dpi, kiểm tra chú thích, bảng và hình. Giữ các ngắt trang thủ công và khoảng trắng có sẵn.
- Kiểm tra OOXML: nguyên vẹn các phần ảnh, styles, numbering, header/footer; thuộc tính đoạn/bảng/ô/trang giữ nguyên. Với đoạn viết lại, tái sử dụng font và nhấn mạnh cho thuật ngữ còn xuất hiện; không làm phẳng định dạng.
- 19 chú thích có đủ định nghĩa/tham chiếu; các nguồn mới xuất hiện trong PDF dựng. Kiểm tra chỉ số tham chiếu ở dạng số trên.
- Nhật ký W14 sheet Nguyên, A8:F8; đối chiếu giữ nguyên các ô/công thức/style/validation ngoài hàng ghi mới.
- NOT_RUN: test phần mềm; đo lại mô hình/hiệu năng; đối chiếu log CI gốc; kiểm tra máy chủ production. Không commit hoặc push. Chưa ghi nhận nghiệm thu thay chủ dự án.

## Nguồn chính

- [Council of Europe — CEFR Companion volume 2020](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2020/16809ea0d4).
- [SRS bản lưu production](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/54a00d0e42aea23b0c7424b790220f6e7a135fe3/docs/srs/SRS.md).
- [Danh sách API cùng bản lưu](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/54a00d0e42aea23b0c7424b790220f6e7a135fe3/docs/sdd/api/ENDPOINTS.md).
- [Schema](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/54a00d0e42aea23b0c7424b790220f6e7a135fe3/docs/db/schema_core.json) và [migration](https://github.com/ThanhSangLouis/ai-assessor-cefr/blob/54a00d0e42aea23b0c7424b790220f6e7a135fe3/src/aicefr/storage/migrations.py).

Đối chiếu từng đoạn trước/sau: mở Ket_qua_chinh_sua_theo_bao_cao.html hoặc Bang_doi_chieu_chinh_sua_theo_bao_cao.json. Các báo cáo/tệp tô màu tạo trước đợt này phản ánh bản cũ, không phải kết quả kiểm tra bản sau sửa.

# Bổ sung sơ đồ lớp vào Chương 4

Ngày 20/12/2026, thực hiện cho Nguyên theo câu hỏi về class diagram.

- Đã thêm mục **4.2.5. Sơ đồ lớp nghiệp vụ** và **Hình 4.2b** trong file Chương 4 gốc. Sơ đồ nằm ở **trang 6**, A4 ngang; các trang còn lại giữ A4 dọc. Chương 4 có **44 trang**, so với 43 trước khi thêm hình.
- Hình kiến trúc đổi từ 4.2 thành **4.2a**. Giữ số Hình 4.3–4.29 để dẫn chiếu nằm trong ảnh ERD gốc, ví dụ “Account (chi tiết ở Hình 4.4)”, vẫn đúng. Hai khung nhìn 4.2a/4.2b lần lượt mô tả kiến trúc dịch vụ và cấu trúc lớp nghiệp vụ.
- Dùng nguyên ảnh gốc `docs/sdd/images/02_class_core.png` (5025 × 3169 px), nguồn `docs/sdd/diagrams/class/02_class_core.drawio`; không vẽ thêm quan hệ hoặc đổi thuộc tính. Nguồn này và ảnh không khác bản lưu production 54a00d0e.
- Thêm một chú thích chân trang nguồn nội bộ; Chương 4 hiện có 11 chú thích. Bảng truy vết cuối chương đã dẫn đến hình lớp được in trong chương, thay cho ghi chú “không in”.
- Chương 3 giữ nội dung phân tích nghiệp vụ/yêu cầu và Use Case; không nhân đôi sơ đồ lớp. SHA-256 Chương 3 giữ nguyên so với đầu lượt này.
- Kiểm tra thực tế: `.venv/Scripts/python.exe -m pytest tests/test_class_diagram_in_code.py --no-cov -q` kết thúc không lỗi, exit 0. Đây là kiểm tra sơ đồ khớp mã, không phải kết quả kiểm định CEFR.
- Dựng file cuối bằng Microsoft Word 15.0; xem đủ 44 trang ở 96 dpi. Kiểm tra số hình, phần nguồn, trang ngang và quay lại trang dọc. Ảnh cũ, style, numbering, header/footer và các thuộc tính bảng giữ nguyên; ảnh lớp mới giữ đủ độ phân giải để phóng to. Bản tổng quan có nhiều lớp, vì vậy khi đọc từng thuộc tính nên phóng to hoặc mở ảnh gốc.
- Nhật ký AI: W14, sheet **Nguyên**, **A9:F9**; giữ nguyên dữ liệu/công thức/style/validation ngoài hàng ghi mới. Không commit hoặc push; chưa ghi nghiệm thu thay chủ dự án.

Các số trang và số từ ở báo cáo biên tập trước đó là ảnh chụp trước lượt bổ sung sơ đồ lớp này. Đối chiếu chi tiết và hash tại `Bo_sung_so_do_lop_Chuong_4.json`.

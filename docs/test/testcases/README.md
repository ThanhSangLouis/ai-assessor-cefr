# Testcase theo màn hình và luồng cụ thể

Mỗi hàng dẫn tới một file theo mẫu `gen-test-case-from-code`. Khi tự kiểm, đọc **Dữ liệu cần chuẩn bị** ở mục 1, chọn mã ca ở mục 2, rồi làm theo các bước đã đánh số. Mục 3 dành cho Postman, mục 4 dành cho giao diện. Bảng truy vết và tình trạng test tự động nằm riêng ở cuối file.

| Nhóm | Màn hình hoặc điểm vào | File testcase | Số ca |
| --- | --- | --- | ---: |
| Nộp bài, chấm Speaking và xem kết quả | `/ (học viên)` | [Nộp bài](speaking/testcase_nop_bai.md) | 10 |
| Nộp bài, chấm Speaking và xem kết quả | `POST /api/v1/responses` | [Tiếp nhận bài nộp](speaking/testcase_api_tiep_nhan.md) | 7 |
| Nộp bài, chấm Speaking và xem kết quả | `/responses/{response_id}/progress` | [Theo dõi xử lý bài nói](speaking/testcase_theo_doi_xu_ly.md) | 2 |
| Nộp bài, chấm Speaking và xem kết quả | `Pipeline · kiểm chất lượng` | [Kiểm tra chất lượng âm thanh](speaking/testcase_kiem_tra_am_thanh.md) | 4 |
| Nộp bài, chấm Speaking và xem kết quả | `Pipeline · nhận dạng` | [Nhận dạng lời nói](speaking/testcase_nhan_dang_loi_noi.md) | 2 |
| Nộp bài, chấm Speaking và xem kết quả | `Pipeline · bộ chấm` | [Chấm điểm và quy đổi CEFR](speaking/testcase_cham_diem_cefr.md) | 5 |
| Nộp bài, chấm Speaking và xem kết quả | `/responses/{response_id}` | [Xem kết quả bài nói](speaking/testcase_xem_ket_qua.md) | 10 |
| Nộp bài, chấm Speaking và xem kết quả | `/my-responses` | [Bài của tôi](speaking/testcase_bai_cua_toi.md) | 10 |
| Nộp bài, chấm Speaking và xem kết quả | `/my-progress` | [Kết quả tổng](speaking/testcase_ket_qua_tong.md) | 10 |
| Giảng viên duyệt bài và theo dõi trình độ | `/teach/review` | [Hàng đợi duyệt](giang-vien/testcase_hang_doi_duyet.md) | 10 |
| Giảng viên duyệt bài và theo dõi trình độ | `/teach/review/{response_id}` | [Duyệt chi tiết bài](giang-vien/testcase_duyet_bai.md) | 6 |
| Giảng viên duyệt bài và theo dõi trình độ | `Khối Trình độ hiện tại trên Kết quả` | [Trình độ hiện tại](giang-vien/testcase_trinh_do_hoc_vien.md) | 4 |
| Giảng viên | `/teach/tasks` | [Đề đánh giá](giang-vien/testcase_de_danh_gia.md) | 10 |
| Giảng viên | `/teach/stats` | [Thống kê lớp](giang-vien/testcase_thong_ke_lop.md) | 10 |
| Tài khoản, phân quyền và lớp học | `/signup` | [Đăng ký tài khoản](tai-khoan-va-lop/testcase_dang_ky.md) | 10 |
| Tài khoản, phân quyền và lớp học | `/login` | [Đăng nhập và đổi mật khẩu lần đầu](tai-khoan-va-lop/testcase_dang_nhap_doi_mat_khau.md) | 10 |
| Tài khoản, phân quyền và lớp học | `Tài khoản · Email` | [Xác minh địa chỉ email](tai-khoan-va-lop/testcase_xac_minh_email.md) | 1 |
| Tài khoản, phân quyền và lớp học | `/forgot-password` | [Khôi phục mật khẩu](tai-khoan-va-lop/testcase_khoi_phuc_mat_khau.md) | 2 |
| Tài khoản, phân quyền và lớp học | `Lớp của tôi · /teach/classes` | [Lớp học và thành viên](tai-khoan-va-lop/testcase_lop_hoc_va_thanh_vien.md) | 4 |
| Tài khoản, phân quyền và lớp học | `/api/v1/me/profile`, `/api/v1/me/sessions` | [Hồ sơ cá nhân và phiên đăng nhập](tai-khoan-va-lop/testcase_ho_so_va_phien.md) | 3 |
| Luyện tập, soạn bài và lộ trình học | `/practice` | [Lộ trình học và mở khóa](luyen-tap/testcase_lo_trinh_hoc.md) | 2 |
| Luyện tập, soạn bài và lộ trình học | `/teach` | [Soạn, xem thử và công bố bài](luyen-tap/testcase_soan_va_cong_bo_bai.md) | 3 |
| Luyện tập, soạn bài và lộ trình học | `/practice/lessons/{lesson_id}` | [Làm bài luyện](luyen-tap/testcase_lam_bai_luyen.md) | 5 |
| Luyện tập, soạn bài và lộ trình học | `/practice/review` | [Lịch ôn từ](luyen-tap/testcase_lich_on_tap.md) | 1 |
| Luyện tập | `/practice/phrases` | [Sổ cụm từ](luyen-tap/testcase_so_cum_tu.md) | 5 |
| Luyện tập | `/responses/{response_id}/drill` | [Luyện lại từ](luyen-tap/testcase_luyen_lai_tu.md) | 4 |
| Luyện tập | `/responses/{response_id}/retell` | [Nói lại bài nói](luyen-tap/testcase_noi_lai.md) | 3 |
| Luyện tập | `/practice/passage` | [Đọc đoạn luyện từ](luyen-tap/testcase_doc_doan_luyen_tu.md) | 3 |
| Lượt sử dụng và thanh toán payOS | `/credits` | [Lượt của tôi và đặt mua gói](thanh-toan/testcase_luot_cua_toi.md) | 1 |
| Lượt sử dụng và thanh toán payOS | `Sổ lượt · sau khi nộp và xử lý bài` | [Giữ và quyết toán lượt](thanh-toan/testcase_giu_va_quyet_toan_luot.md) | 6 |
| Lượt sử dụng và thanh toán payOS | `/billing/return/payos` | [Kết quả thanh toán](thanh-toan/testcase_ket_qua_thanh_toan.md) | 2 |
| Lượt sử dụng và thanh toán payOS | `/api/v1/billing/notify/payos` | [Ghi nhận thanh toán qua webhook](thanh-toan/testcase_webhook_payos.md) | 2 |
| Quản trị và vận hành | `/admin và menu quản trị` | [Tổng quan quản trị](quan-tri-va-van-hanh/testcase_tong_quan_quan_tri.md) | 2 |
| Quản trị và vận hành | `/admin/accounts` | [Quản lý tài khoản](quan-tri-va-van-hanh/testcase_quan_ly_tai_khoan.md) | 2 |
| Quản trị và vận hành | `/admin/config` | [Cấu hình ngưỡng đánh giá](quan-tri-va-van-hanh/testcase_cau_hinh_nguong.md) | 1 |
| Quản trị | `/admin/orders` | [Đơn hàng](quan-tri-va-van-hanh/testcase_don_hang.md) | 7 |
| Quản trị | `/admin/ai` | [AI viết lại](quan-tri-va-van-hanh/testcase_ai_viet_lai.md) | 5 |
| Quản trị | `/admin/models` | [Mô hình chấm](quan-tri-va-van-hanh/testcase_mo_hinh.md) | 4 |
| Quản trị | `/admin/usability` | [Thực nghiệm](quan-tri-va-van-hanh/testcase_thuc_nghiem.md) | 4 |
| Quản trị và vận hành | `Workflow giám sát · tác vụ nền` | [Uptime và cảnh báo](quan-tri-va-van-hanh/testcase_uptime_va_canh_bao.md) | 4 |
| Quản trị và vận hành | `NFR-02 · trang công khai và API học viên` | [Đo thời gian phản hồi](quan-tri-va-van-hanh/testcase_do_thoi_gian_phan_hoi.md) | 2 |

**Tổng** 41 file chi tiết, 198 mã ca. Mỗi mã có một nơi lưu chính. Chín màn đã có 10 ca gồm Nộp bài, Xem kết quả bài nói, Bài của tôi, Kết quả tổng, Hàng đợi duyệt, Đề đánh giá, Thống kê lớp, Đăng ký và Đăng nhập. [Hướng dẫn tự kiểm trên giao diện và Postman](../SELF_TEST.md).

## Chạy bộ test tự động

Bảng **Đối chiếu với test tự động** ở cuối mỗi file dẫn đến test kiểm mã ca tương ứng. Các thao tác trên màn hình chạy bằng Playwright, các hợp đồng HTTP chạy qua API và các quy tắc nội bộ như ngưỡng điểm chạy trực tiếp trong test pipeline hoặc unit test. Một test có thể kiểm nhiều mã trong cùng luồng hoặc chạy nhiều lần với các bộ dữ liệu khác nhau.

Chạy từ thư mục gốc dự án sau khi đã cài môi trường test, Playwright Chromium và trỏ `AICEFR_TEST_MONGO` đến MongoDB thử nghiệm.

```bash
python -m pytest -o addopts= -q "@docs/test/testcases/pytest-tc25.txt"
```

Danh sách đối số [pytest-tc25.txt](pytest-tc25.txt) chọn đúng các test liên kết với 198 mã TC. Cập nhật danh sách khi thêm hoặc đổi tên test trong bảng đối chiếu.

## Truy vết yêu cầu SRS

Mục 6 trong 41 file liên kết toàn bộ 198 TC đến SRS hoặc đặc tả thực nghiệm SCRUM-209. Cột SRS / AC liên quan phân biệt 36 ca có tên test được dẫn trong AC của SRS, 71 ca đối chiếu hành vi với AC liên quan, 87 ca chi tiết hóa FR/UC/NFR chưa có AC riêng và 4 ca công cụ thực nghiệm theo kịch bản riêng. Mục Expected Result của từng TC là điều kiện nghiệm thu cụ thể của ca; liên kết AC liên quan không đồng nghĩa đã kiểm toàn bộ điều kiện trong AC gốc.

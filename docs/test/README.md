# Hồ sơ kiểm thử SpeakUp

Nếu bạn tự kiểm SpeakUp, hãy bắt đầu ở [hướng dẫn tự kiểm trên giao diện](SELF_TEST.md). Khi cần xem phạm vi, các tầng kiểm thử hoặc kết quả CI, mở [kế hoạch kiểm thử tổng](TEST_PLAN.md). Danh sách đầy đủ nằm trong [mục lục testcase theo màn hình](testcases/README.md).

| Mục | Nội dung |
| --- | --- |
| [TEST_PLAN.md](TEST_PLAN.md) | Kế hoạch tổng, danh sách bộ testcase và kế hoạch theo đợt. |
| [DEFECTS.md](DEFECTS.md) | Sổ lỗi, mức độ, trạng thái và minh chứng sửa lỗi. |
| [testcases/](testcases/README.md) | 198 ca trong 41 file theo màn hình hoặc luồng. Mỗi ca có mã riêng và trạng thái đối chiếu test tự động. |
| [SELF_TEST.md](SELF_TEST.md) | Hướng dẫn đăng nhập và tự kiểm luồng cơ bản bằng Postman hoặc trên giao diện QA. |
| [plans/](TEST_PLAN.md#72-kế-hoạch-và-kết-quả-theo-đợt-phát-triển) | 31 kế hoạch theo đợt phát triển, kèm ca gốc và kết quả ghi nhận ở từng mốc. Một số kế hoạch được test truy vết đọc trực tiếp. |
| [archive/](TEST_PLAN.md#73-hồ-sơ-đã-thay-thế) | Hồ sơ đã được thay thế, giữ để tra lại chứng cứ lịch sử. |

[Hồ sơ minh chứng TC2.5](../evidence/tc2-5-testing/README.md) tổng hợp nguồn evidence. Khi tính tỷ lệ tự động hóa, đối chiếu ca theo mã và hành vi để tránh đếm lại giữa `plans/` và `testcases/`.

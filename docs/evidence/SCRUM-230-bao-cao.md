# Bổ sung báo cáo chất lượng mã nguồn và kiểm thử SpeakUp

Cập nhật ngày 19/12/2026, SCRUM-230. Revision đo `f206aaddff7eb92f2364f527e1c3b405b469225e`.

## 5.4. Phân tích tĩnh và bảo mật mã nguồn

Nhóm sử dụng Ruff để rà soát Python, ESLint để rà JavaScript tĩnh và React/TypeScript, TypeScript strict để kiểm tra kiểu. Quy ước lập trình và cấu hình công cụ được lưu trong docs/CODING_CONVENTION_RULES.md, pyproject.toml, eslint.config.mjs và frontend/eslint.config.js. CI dừng khi phát hiện lỗi theo cấu hình đang áp dụng. Bản kiểm tra gắn với commit f206aadd của SCRUM-230.

SonarQube Community Build 26.12.0.136340 phân tích mã backend, frontend, script hỗ trợ, cấu hình triển khai và CI từ snapshot toàn repository. Thư mục tài liệu, bundle sinh tự động, schema API sinh tự động và phụ thuộc được loại khỏi phạm vi. Test được phân loại là mã kiểm thử. Lượt ngày 15/12 ghi 5 Blocker và 13 Critical. Sau khi sửa, lượt ngày 19/12 ghi 0 Blocker, 0 Critical, Quality Gate OK, 81.748 dòng mã. Còn 45 issue Major và 8 Minor, gồm 17 bug, 5 vulnerability và 31 code smell. Xem Hình B.1.

Gitleaks 8.24.3 quét lịch sử toàn bộ commit có thể đi tới từ HEAD, tổng 605 commit và 92,78 MB, trả về 0 finding. Bốn fingerprint được giữ trong .gitleaksignore là cảnh báo giả đã xác minh. jscpd đo mã trùng lặp ở src và frontend/src, loại test và mã sinh. Xem Hình B.2.

## 5.5. Quy trình Git và kiểm tra khi phát hành

Trong 14 tuần từ 14/09 đến 19/12, 13 tuần có commit trên DEV. Nhóm ghép SHA first-parent với mergeCommit của PR và chỉ tính review APPROVED của thành viên khác trước thời điểm merge. Tại DEV c65edb0c, tỷ lệ toàn kỳ là 42/218 (19,27%), chưa đạt ngưỡng 30%. Sau ngày 08/12, khi yêu cầu review được áp dụng, tỷ lệ đạt 41/42 (97,62%). PR #262 đã được duyệt và tích hợp, PR #263 sửa điều kiện đồng bộ kiểm thử Firefox và PR #264 bổ sung audio sink cho Firefox trên runner Linux.

| Chỉ tiêu rubric | Kết quả | Mục tiêu mức 5 | Đối chiếu |
| --- | --- | --- | --- |
| Lỗi lint / 1.000 dòng | 0 | 0 | Đạt mức 5 |
| Issue Blocker/Critical | 0/0 | 0 | Đạt mức 5 |
| Dòng mã trùng lặp | 0,19% (150/80.905 dòng, 452 tệp) | ≤ 3% | Đạt mức 5 |
| Tuần có commit | 13/14 (92,86%) | ≥ 90% | Đạt mức 5 |
| Thay đổi qua PR được duyệt | 42/218 (19,27%) | ≥ 90% | Chưa đạt mức 30% |
| Secret/khóa API lộ | 0 (605 commit) | 0 | Đạt mức 5 |

## 5.6. Nhật ký sử dụng AI

Nhóm ghi nhật ký theo tuần, gồm ngày, thành viên, công cụ AI, công việc, prompt, minh chứng và nguồn. Hợp nhất 13 workbook có 657 bản ghi, phục hồi thêm 10 bản ghi Thắng từ các phiên Codex thực tế W12 và W14. Tổng đến ngày 19/12 có 667 bản ghi: Thắng 203, Nguyên 125, Sang 339. Còn thiếu Thắng W01, W09, W11; Nguyên W01, W02, W10, W14; Sang W14. Các tuần đó cần nhật ký gốc hoặc xác nhận của từng thành viên.

## 6.1. Kế hoạch và phạm vi kiểm thử

Bộ kiểm thử SpeakUp được tổ chức theo nghiệp vụ và điểm vào: nộp bài, đánh giá nói và kết quả; giảng viên; tài khoản và lớp học; luyện tập; lượt sử dụng và thanh toán; quản trị và vận hành. Tổng 198 mã testcase trong 41 file, mỗi ca có mục đích, dữ liệu, thao tác, kết quả mong đợi và bảng ánh xạ test tự động. Các ca có thể tự thao tác qua giao diện hoặc Postman khi áp dụng được.

## 6.2. Các tầng kiểm thử

Unit kiểm tra quy tắc độc lập. Tích hợp kiểm tra API, MongoDB, Redis và hợp đồng các module. E2E kiểm tra luồng người dùng qua Playwright Chromium và Firefox trên máy chủ thử nghiệm. Phi chức năng kiểm thử thời gian phản hồi của trang và API. CI còn kiểm tra build React, Docker, giám sát Loki/Alloy và các kiểm tra tĩnh.

## 6.3. Truy vết yêu cầu và testcase

Mỗi mã testcase liên kết yêu cầu trong SRS hoặc giao thức thực nghiệm. 36 ca liên kết trực tiếp AC, 71 ca có AC liên quan, 87 ca truy vết FR/UC/NFR chưa có AC riêng cho hành vi tương ứng, 4 ca theo giao thức thực nghiệm SCRUM-209. Tổng 198/198 có liên kết và ánh xạ test tự động; một test có thể kiểm nhiều ca. Danh sách nằm tại docs/test/testcases/README.md và các file chi tiết.

## 6.4. Kết quả kiểm thử

Lượt chạy cục bộ 19/12 tại a9d1190f đạt 270 test, gồm danh sách testcase TC2.5 và các test truy vết. CI đầu tiên bộc lộ hai lỗi Firefox. Nhóm sửa đồng bộ tải trang trước khi rời màn hình và sử dụng nút phát/tạm dừng thật của trình phát. Hai ca chạy lại đạt 2/2, hai module E2E liên quan chạy Firefox đạt 44/44. Lượt CI đầu tiên sau sửa test còn lỗi phát audio trên Linux. Nhóm khởi động PulseAudio và null sink cho Firefox ở PR #264, giữ nguyên kiểm tra tiến độ phát thật. Lượt CI đầy đủ trên f206aadd: 21/21 job thành công (CI #806). Kết quả test: 3.937 passed, 0 failed, 188 skipped. Coverage: 93,07% (15.631/16.794 dòng), mô-đun cốt lõi thấp nhất 72,29%.

Coverage đo trên dòng thực thi của mã Python từ các phần tích hợp và unit được hợp nhất. Tỷ lệ pass = passed/(passed + failed), các lượt skipped ghi riêng. Một ca có thể chạy nhiều môi trường, nên tổng lượt chạy CI khác số mã testcase nghiệp vụ. Xem Hình E.1.

## 6.5. Quản lý lỗi

Sổ defect ghi mã, mức, mô tả, cách sửa, minh chứng và trạng thái. DF-31 và DF-32 đã phát hành, DF-33 (Sổ cụm từ trắng màn hình có dữ liệu) được sửa ở PR #262. Không có lỗi mức Cao đang mở theo phân loại trong DEFECTS.md. Giới hạn mô hình và tải dài được ghi ở sổ lỗi hoặc nợ kỹ thuật để đối chiếu trong phần thực nghiệm.

| Chỉ tiêu rubric | Kết quả | Mục tiêu mức 5 | Đối chiếu |
| --- | --- | --- | --- |
| Coverage mô-đun cốt lõi | 93,07% (15.631/16.794 dòng), mô-đun cốt lõi thấp nhất 72,29% | ≥ 70% | Đạt mức 5 |
| Tự động hóa testcase | 198/198 (100%) | ≥ 70% | Đạt mức 5 |
| Tỷ lệ test pass CI cuối | 100% (3.937 pass, 0 fail) | 100% | Đạt mức 5 |
| Defect Critical/Blocker còn tồn | 0 lỗi mức Cao đang mở | 0 | Đạt theo sổ lỗi |
| Số tầng kiểm thử | 4 (unit, tích hợp/API, E2E, phi chức năng) | ≥ 4 | Đạt mức 5 |

## Phụ lục minh chứng

- [B.1 SonarQube 0 Blocker-Critical](tc2-4-code-quality/reports/sonarqube-2026-12-19.svg) và [JSON](tc2-4-code-quality/reports/sonarqube-2026-12-19.json).
- [B.2 Gitleaks trích log](tc2-4-code-quality/reports/gitleaks-2026-12-19.svg) và [log](tc2-4-code-quality/reports/gitleaks-2026-12-19.txt).
- [E.1 CI toàn bộ](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171).
- [B.3 Lint và jscpd CI #806](tc2-4-code-quality/reports/quality-ci-806.svg).
- [E.2 Trích kết quả test và coverage](tc2-5-testing/test-ci-806.svg).
- [F.1 Nhật ký AI hợp nhất W01–W15](tc2-3-ai-usage/Nhom3-DT-TLCN-23110328-23110301-23110272_NhatKySuDungAI.xlsx).
- [Danh sách testcase](../test/testcases/README.md) và [SRS](../srs/SRS.md).

- [Ảnh giao diện CI cuối](tc2-5-testing/ci-2026-12-19-summary.svg).

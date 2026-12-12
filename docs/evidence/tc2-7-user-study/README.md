# TC2.7 — Thực nghiệm người dùng

**Nguồn tiêu chí:** rubric PDF tại `docs/evidence/Rubric_Do_An_Mon_Hoc_CNPM_sinhvien.docx.pdf`. Trạng thái của folder: PENDING

## Hồ sơ cần có

Protocol/consent, kịch bản tác vụ, danh sách người tham gia ẩn danh, dữ liệu và metric đo, thay đổi sau phản hồi.

## Minh chứng hiện có

**Cập nhật 12/12/2026 (SCRUM-209):** thực nghiệm chạy ngay trong hệ thống, người tham gia tự làm (chưa chạy với người thật):
- [Kịch bản thực nghiệm](KICH_BAN_THUC_NGHIEM.md): cách chạy, 6 việc và cách hệ thống nhận ra đã xong, số liệu, phiếu SUS, đồng thuận, lịch hai vòng;
- trang bắt đầu `/usability?round=N`, khung việc trên mọi trang, trang quản trị `/admin/usability` (số liệu theo vòng, từng người, góp ý, mô hình chấm, ba tệp CSV);
- cột của CSV xuất ra: [`mau-ghi-chep.csv`](mau-ghi-chep.csv), [`mau-sus.csv`](mau-sus.csv) (dòng mẫu, không phải dữ liệu thật);
- [danh sách cải tiến](cai-tien.md).

Chủ dự án xác nhận dữ liệu thu thử đã có và chấp nhận SCRUM-85 hoàn tất. [SCRUM-85 W7 data readiness](scrum-85-w7-data-readiness.md) lưu checklist và browser evidence bằng fixture; dataset chưa được kiểm kê trong evidence này, retention policy vẫn chưa chốt, và kết quả CEFR thực nghiệm chưa được đánh giá.

## Còn thiếu / cần xác minh

Chưa có thực nghiệm người dùng; fixture và dữ liệu kiểm thử do nhóm tạo không thay thế tiêu chí này. Retention policy, quyền lưu trữ ngoài Git và roster cần chốt trước khi thu người học.

Khi có evidence mới, thêm dòng gồm: Evidence ID, nguồn/path hoặc URL, ngày, owner, Prompt/Task/AC nếu áp dụng, revision/checksum và trạng thái xác minh. Chỉ ghi số liệu và trạng thái PASS khi có phép đo cùng evidence tương ứng.

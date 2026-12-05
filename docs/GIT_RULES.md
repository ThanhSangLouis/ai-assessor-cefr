# Quy tắc Git

Trong tài liệu này, `prd` là tên gọi tắt của nhánh `production`. Bảy quy tắc dưới đây là quy trình mới cho nhánh, commit và pull request (PR). Khi nội dung quy trình cũ khác với tài liệu này, áp dụng tài liệu này.

**`origin/production` → checkout nhánh task → tạo PR vào `dev` → merge `dev` → tạo PR từ `dev` vào `production` → merge phát hành**

## Quy tắc áp dụng

1. **Bảo vệ** `dev` **và** `production`**.** Mọi thay đổi vào hai nhánh này đều đi qua PR. Cấm push trực tiếp vào cả hai nhánh.
2. **Tên nhánh và mã Jira.** Mọi nhánh công việc phải có mã Jira thật của đúng task theo mẫu `loai/nguoi/<mã-jira>-mo-ta`. Loại nhánh gồm `feat`, `fix`, `docs`, `test`, `refactor`, `ci`, `ui`, `hotfix`. Dùng nguyên mã Jira của task. Ví dụ `fix/thang/SCRUM-162-sua-trang-credits` nếu task là `SCRUM-162`.

   **Gate trước khi push.** Kiểm tra ở mọi lần `git push`, kể cả lần đầu đưa nhánh lên remote và các lần đẩy thêm commit vào nhánh đã có. Tên nhánh phải chứa mã Jira thật của đúng task. Mỗi commit mới sắp đẩy phải bắt đầu bằng cùng mã đó theo mẫu `<mã-jira>: <việc đã làm>`. Nếu tên nhánh hoặc bất kỳ commit nào sai hoặc thiếu mã, dừng push và báo rõ chỗ cần sửa. Nếu task chưa có mã, yêu cầu người dùng tạo task Jira hoặc đề xuất tạo giúp. Không tự bịa mã hoặc dùng `[NO-JIRA]` thay thế.
3. **Nhánh gốc.** Mọi nhánh công việc mới đều tách từ `origin/production` mới nhất, kể cả `hotfix`. Chạy `git fetch origin`, sau đó `git switch -c fix/thang/SCRUM-162-sua-trang-credits origin/production`.
4. **Commit và tiêu đề PR.** Commit dùng `<mã-jira>: <việc đã làm>`. Nếu thực hiện theo quyết định đã có mã, ghi thêm mã quyết định ví dụ `SCRUM-130: D113 …`. PR vào `dev` và PR phát hành vào `production` đều dùng tiêu đề theo mẫu `[<mã-jira>] <tóm tắt>` với cùng mã Jira của task.
5. **Mô tả PR.** Viết đơn giản, ngắn gọn bằng tiếng Việt. Tóm tắt thay đổi chính và lý do nếu cần. Khuyến khích đính kèm ảnh minh họa khi ảnh giúp người đọc kiểm tra thay đổi, nhất là với UI.
6. **Assignee và quyền merge.** Khi tạo mỗi PR, gán ít nhất một assignee khác người mở PR. Dev mở PR được tự rà soát, xác nhận và merge khi có quyền và đáp ứng các điều kiện merge của repo. Assignee theo dõi PR. GitHub giới hạn nút **Approve** cho người khác, nên việc tác giả tự xác nhận không tạo lượt Approve trên GitHub. [Quy định review của GitHub](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)
7. **Merge vào** `dev` **trước, phát hành sau.** `production` → nhánh task → PR vào `dev`. Khi PR của task đã được kiểm tra, đạt yêu cầu và merge vào `dev`, mới mở PR phát hành từ `dev` vào `production`. Trước khi merge PR phát hành, kiểm tra **Files changed** để bảo đảm phạm vi thay đổi trùng với phần đã chốt ở PR vào `dev`.
8. **Kiểm tra trước khi merge.** PR vào `dev` chỉ được merge khi CI xanh. PR phát hành vào `production` cũng phải CI xanh; trước khi merge, kiểm tra **Files changed** để xác nhận phạm vi đúng theo quy tắc 7.
9. **Dọn nhánh sau khi merge.** Xóa nhánh task sau khi PR vào `dev` đã merge.
10. **Kiểm tra tự động.** CI kiểm tra mẫu tên nhánh, mã Jira trong tên nhánh và commit, cùng điều kiện assignee khác tác giả PR. Cấu hình required review phải tương thích với quyền tự merge ở quy tắc 6.

## Cấu hình CI hiện tại

Job `Nhanh nguon cua PR vao production` hiện chấp nhận `dev` làm nhánh nguồn của PR phát hành, phù hợp với luồng ở quy tắc 7. [Cấu hình CI hiện tại](../.github/workflows/ci.yml)

Job `Ma Jira trong PR` hiện chỉ nhận mẫu `SCRUM-<số>` khi kiểm tra mã, nên mã Jira có tiền tố khác có thể trượt check. [Workflow CI](../.github/workflows/ci.yml)

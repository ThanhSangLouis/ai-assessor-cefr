# Quy tắc Git

Trong tài liệu này, `prd` là tên gọi tắt của nhánh `production`. Các quy tắc dưới đây là nguồn duy nhất cho nhánh, commit, pull request (PR), CI và deploy. Khi tài liệu khác nói khác đi, áp dụng tài liệu này.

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

## 11. CI/CD và luồng deploy

Hai nhánh cố định:

| Nhánh | Vai trò | Ai được đưa code vào | Deploy |
| --- | --- | --- | --- |
| `dev` | Nhánh tích hợp, nhánh mặc định của repo. Mọi PR tính năng mở vào đây | PR từ nhánh task, CI xanh | Không |
| `production` | Bản đang chạy ở speakup.fit | Chỉ PR từ `dev` (phát hành) hoặc `hotfix/*` (sửa gấp), CI xanh | Có: CI xanh trên `production` → `Deploy EC2` |

Cả hai nhánh có branch protection: qua PR với các job CI xanh, chặn force push và chặn xóa nhánh.

Merge PR bằng **squash** ở cả `dev` và `production`.

Luồng:

1. **Làm việc:** tách nhánh task từ `origin/production` (quy tắc 3), commit, push, mở PR vào `dev`.
2. **CI trên PR:** tài liệu và tệp bị cấm, ruff và pytest (độ phủ không dưới 70 %), MongoDB và Redis, dựng ảnh Docker và Trivy, ESLint, quét bí mật, CodeQL. Job đỏ thì không merge được.
3. **Merge vào `dev`:** CI chạy lại trên `dev`. Không deploy.
4. **Phát hành:** mở PR `dev` → `production` với tiêu đề `[SCRUM-<số>] <tóm tắt>` (mã của task phát hành), liệt kê các PR trong đợt. Job `Nhanh nguon cua PR vao production` từ chối mọi PR vào `production` không xuất phát từ `dev` hoặc `hotfix/*`.
5. **Deploy:** merge vào `production` → CI chạy trên `production` → nếu xanh thì `Deploy EC2` sao lưu, dựng lại ảnh và kiểm `/healthz`. CI đỏ hoặc bị hủy thì không deploy.
6. **Sửa gấp `production`:** `git switch -c hotfix/<việc> origin/production`, mở PR vào `production`. Xong thì mở PR `production` → `dev` để `dev` có bản sửa.

Ghi chú CI:

- Job `Ma Jira trong PR` chặn PR vào `dev` thiếu mã SCRUM ở tiêu đề hoặc tên nhánh. Dependabot được miễn.
- Việc không ra PR (nghiên cứu, kiểm tra bảo mật, review, lập kế hoạch, viết báo cáo) vẫn là một task Jira để ghi công việc, không cần nhánh.

Deploy:

- Chạy lại deploy không cần commit mới: Actions → `Deploy EC2` → Run workflow, chọn `production`.
- Môi trường GitHub `production` (secret SSH của EC2) chỉ cho nhánh `production` dùng.
- Cấu trúc máy chủ, lỗi hay gặp: [TRIEN_KHAI_CHO_AI.md](plan/TRIEN_KHAI_CHO_AI.md), [TRIEN_KHAI_EC2.md](plan/TRIEN_KHAI_EC2.md).

## Cấu hình CI hiện tại

Job `Nhanh nguon cua PR vao production` hiện chấp nhận `dev` làm nhánh nguồn của PR phát hành, phù hợp với luồng ở quy tắc 7. [Cấu hình CI hiện tại](../.github/workflows/ci.yml)

Job `Ma Jira trong PR` hiện chỉ nhận mẫu `SCRUM-<số>` khi kiểm tra mã, nên mã Jira có tiền tố khác có thể trượt check. [Workflow CI](../.github/workflows/ci.yml)

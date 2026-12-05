# Quy tắc Git

Trong tài liệu này, `prd` là tên gọi tắt của nhánh `production`. Đây là nguồn duy nhất cho nhánh, commit, pull request (PR), CI và deploy. Khi tài liệu khác nói khác đi, áp dụng tài liệu này.

## 1. Tổng quan

**`origin/production` → nhánh task → PR vào `dev` → merge `dev` → PR từ `dev` vào `production` → merge phát hành**

| Nhánh | Vai trò | Ai được đưa code vào | Deploy |
| --- | --- | --- | --- |
| `dev` | Nhánh tích hợp, nhánh mặc định của repo. Mọi PR tính năng mở vào đây | PR từ nhánh task, CI xanh | Không |
| `production` | Bản đang chạy ở speakup.fit | Chỉ PR từ `dev` (phát hành) hoặc `hotfix/*` (sửa gấp), CI xanh | Có: CI xanh trên `production` → `Deploy EC2` |

Quy tắc bảo vệ:

- Mọi thay đổi vào `dev` và `production` đều đi qua PR. Cấm push trực tiếp vào cả hai nhánh.
- Cả hai nhánh có branch protection: qua PR với các job CI xanh, chặn force push và chặn xóa nhánh.
- Merge PR bằng **squash** ở cả `dev` và `production`.

## 2. Làm task và merge vào dev

1. **Tạo nhánh.** Mọi nhánh công việc đều tách từ `origin/production` mới nhất, kể cả `hotfix`. Tên nhánh theo mẫu `loai/nguoi/<mã-jira>`, loại gồm `feat`, `fix`, `docs`, `test`, `refactor`, `ci`, `ui`, `hotfix`. Dùng nguyên mã Jira của task:

   ```bash
   git fetch origin
   git switch -c fix/thang/SCRUM-162 origin/production
   ```

   Mỗi PR chỉ làm một việc. Không trộn tái cấu trúc với tính năng.

2. **Commit.** Mẫu `<mã-jira>: <việc đã làm>`. Nếu việc thực hiện theo quyết định đã có mã, ghi thêm mã quyết định, ví dụ `SCRUM-130: D113 …`.

3. **Kiểm tra trước khi push.** Áp dụng ở mọi lần `git push`, kể cả lần đầu đưa nhánh lên remote và các lần đẩy thêm commit. Tên nhánh phải chứa đúng mã Jira của task. Mỗi commit sắp đẩy phải bắt đầu bằng cùng mã đó. Nếu tên nhánh hoặc commit nào sai hoặc thiếu mã, dừng push và báo rõ chỗ cần sửa. Nếu task chưa có mã, yêu cầu người dùng tạo task Jira hoặc đề xuất tạo giúp. Không tự bịa mã và không dùng `[NO-JIRA]`.

4. **Mở PR vào `dev`.**
   - Tiêu đề theo mẫu `[<mã-jira>] <tóm tắt>`.
   - Mô tả ngắn gọn bằng tiếng Việt: tóm tắt thay đổi chính và lý do nếu cần. Đính kèm ảnh khi ảnh giúp người đọc kiểm tra, nhất là với UI.
   - Gán ít nhất một assignee khác người mở PR.
   - Không ghi dòng quảng cáo công cụ AI, ví dụ "Generated with Claude Code", trong mô tả PR.

5. **Review và merge.** PR vào `dev` chỉ được merge khi CI xanh. Người mở PR tự rà soát, xác nhận và merge khi có quyền và đáp ứng điều kiện của repo. Assignee theo dõi PR. GitHub giới hạn nút **Approve** cho người khác, nên việc tác giả tự xác nhận không tạo lượt Approve trên GitHub. [Quy định review của GitHub](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)

6. **Dọn nhánh.** Xóa nhánh task sau khi PR vào `dev` đã merge.

Việc không ra PR (nghiên cứu, kiểm tra bảo mật, review, lập kế hoạch, viết báo cáo) vẫn là một task Jira để ghi công việc, không cần nhánh.

## 3. Phát hành lên production

1. Chờ các PR của đợt đã merge vào `dev` và CI trên `dev` xanh.
2. Mở PR từ `dev` vào `production`:
   - Tiêu đề `[<mã-jira>] <tóm tắt>`, với mã Jira của task phát hành.
   - Mô tả liệt kê các PR có trong đợt.
3. Soát tab **Files changed** để bảo đảm phạm vi thay đổi trùng với các PR đã merge vào `dev`.
4. CI phải xanh. Job `Nhanh nguon cua PR vao production` từ chối mọi PR vào `production` không xuất phát từ `dev` hoặc `hotfix/*`.
5. Merge bằng squash. Merge vào `production` là tự deploy, xem mục 5.

Lưu ý: vì squash, commit trên `production` không trùng commit trên `dev`. Khi phát hành đợt sau, soát **Files changed** kỹ để tránh kéo lại thay đổi đã phát hành.

## 4. Hotfix

Dùng khi cần sửa gấp lỗi đang chạy trên `production`.

1. Tách nhánh từ `origin/production`, đặt tên theo mẫu mục 2:

   ```bash
   git fetch origin
   git switch -c hotfix/thang/SCRUM-<số> origin/production
   ```

2. Commit và tiêu đề PR theo mục 2. Mở PR vào `production`, CI phải xanh, merge bằng squash.
3. Sau khi merge, mở PR từ `production` vào `dev` để `dev` có bản sửa. PR đồng bộ này không cần nhánh mới, tiêu đề vẫn theo mẫu `[<mã-jira>] <tóm tắt>`.

## 5. CI, deploy và cấu hình

**Các check CI trên PR:** tài liệu và tệp bị cấm; ruff và pytest (độ phủ không dưới 70 %); MongoDB và Redis; dựng ảnh Docker và Trivy; ESLint; quét bí mật; CodeQL. Job đỏ thì không merge được.

**Hai job kiểm tra quy tắc Git:**

- `Ma Jira trong PR`: với PR vào `dev`, chặn nếu tiêu đề hoặc tên nhánh thiếu mã `SCRUM-<số>`. Dependabot được miễn. Mẫu này hiện chỉ nhận `SCRUM-<số>`, nên mã Jira có tiền tố khác có thể trượt check.
- `Nhanh nguon cua PR vao production`: với PR vào `production`, chỉ nhận nhánh nguồn là `dev` hoặc `hotfix/*`.

**Thời điểm deploy:**

- Merge vào `dev`: CI chạy lại trên `dev`, không deploy.
- Merge vào `production`: CI chạy trên `production`. Nếu xanh thì `Deploy EC2` sao lưu, dựng lại ảnh và kiểm `/healthz`. Nếu CI đỏ hoặc bị hủy thì không deploy.

**Chạy lại deploy không cần commit mới:** Actions → `Deploy EC2` → Run workflow, chọn `production`.

**Môi trường GitHub `production`** (secret SSH của EC2) chỉ cho nhánh `production` dùng.

**Tự động merge và required review:** cấu hình required review phải tương thích với quyền tự merge ở mục 2, bước 5.

Chi tiết máy chủ và lỗi hay gặp: [TRIEN_KHAI_CHO_AI.md](plan/TRIEN_KHAI_CHO_AI.md), [TRIEN_KHAI_EC2.md](plan/TRIEN_KHAI_EC2.md). Cấu hình workflow: [ci.yml](../.github/workflows/ci.yml), [deploy.yml](../.github/workflows/deploy.yml).

# Quy tắc Git

Trong tài liệu này, `prd` là tên gọi tắt của nhánh `production`. Đây là nguồn duy nhất cho nhánh, commit, pull request (PR), CI và deploy. Khi tài liệu khác nói khác đi, áp dụng tài liệu này.

## 1. Tổng quan

**`origin/production` → nhánh task → PR vào `dev` → merge `dev` → PR từ `dev` vào `production` → merge phát hành**

| Nhánh | Vai trò | Ai được đưa code vào | Deploy |
| --- | --- | --- | --- |
| `dev` | Nhánh tích hợp, nhánh mặc định của repo. Mọi PR tính năng mở vào đây | PR từ nhánh task, CI xanh, 1 lượt duyệt | Không |
| `production` | Bản đang chạy ở speakup.fit | Chỉ PR từ `dev` (phát hành) hoặc `hotfix/*` (sửa gấp), CI xanh, 1 lượt duyệt | Có: merge xong là `Deploy EC2` chạy (SCRUM-201: không chạy lại test) |

Quy tắc bảo vệ:

- Mọi thay đổi vào `dev` và `production` đều đi qua PR. Cấm push trực tiếp vào cả hai nhánh.
- Cả hai nhánh có branch protection: qua PR với các job CI bắt buộc xanh và **1 lượt duyệt (Approve) của thành viên khác người mở PR**, chặn force push và chặn xóa nhánh. Yêu cầu duyệt có hiệu lực từ 08/12/2026.
- Cách merge (SCRUM-217, từ 13/12/2026), GitHub ép bằng ruleset của từng nhánh:
  - PR từ nhánh task vào `dev`: **merge commit**. Ruleset `dev` chỉ cho merge commit; tên ruleset vẫn ghi "squash" nhưng cấu hình là merge commit. Áp dụng từ PR #240; trước đó PR vào `dev` merge bằng squash (SCRUM-224).
  - PR vào `production` (phát hành từ `dev`, hoặc `hotfix/*`): **merge commit**, không squash. Ruleset `production` chỉ cho merge commit. Nhờ vậy `production` luôn chứa đúng các commit của `dev`, không cần đồng bộ ngược sau mỗi đợt.
- Tài khoản quản trị repo vẫn vượt được branch protection trên GitHub. Không dùng quyền này: PR merge vượt là PR không có review.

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
   - Với mọi PR, luôn chọn tác giả PR làm assignee duy nhất (ô **Assignees**).
   - Mời ít nhất một thành viên khác trong nhóm duyệt PR (ô **Reviewers**).
   - Không ghi dòng quảng cáo công cụ AI, ví dụ "Generated with Claude Code", trong mô tả PR.

5. **Review và merge.** PR vào `dev` chỉ được merge khi CI xanh **và** có ít nhất 1 lượt **Approve** của thành viên khác người mở PR. GitHub chặn nút merge cho tới khi đủ hai điều kiện.
   - Người duyệt đọc tab **Files changed**, rồi chọn **Approve** hoặc **Request changes** kèm nhận xét.
   - Tác giả không tự Approve được PR của mình. [Quy định review của GitHub](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)
   - Sau khi được duyệt, người mở PR merge bằng **Create a merge commit**.
   - GitHub giữ lượt Approve khi có commit mới. Nếu đẩy thêm commit sau khi đã được duyệt, báo người duyệt xem lại phần mới trước khi merge.
   - PR của Dependabot cũng cần 1 lượt duyệt.

6. **Dọn nhánh.** Xóa nhánh task sau khi PR vào `dev` đã merge.

Việc không ra PR (nghiên cứu, kiểm tra bảo mật, review, lập kế hoạch, viết báo cáo) vẫn là một task Jira để ghi công việc, không cần nhánh.

## 3. Phát hành lên production

1. Chờ các PR của đợt đã merge vào `dev` và CI trên `dev` xanh.
2. Mở PR từ `dev` vào `production`:
   - Tiêu đề `[<mã-jira>] <tóm tắt>`, với mã Jira của task phát hành.
   - Mô tả liệt kê các PR có trong đợt.
3. Soát tab **Files changed** để bảo đảm phạm vi thay đổi trùng với các PR đã merge vào `dev`.
4. CI phải xanh và PR phải có 1 lượt duyệt của thành viên khác người mở PR. Job `Nhanh nguon cua PR vao production` từ chối mọi PR vào `production` không xuất phát từ `dev` hoặc `hotfix/*`.
5. Merge bằng **Create a merge commit**, không squash. Merge vào `production` là tự deploy, xem mục 5.

Không cần đồng bộ ngược `production` → `dev` sau đợt phát hành: merge commit giữ nguyên các commit của `dev` trên `production`, nên đợt sau gộp `dev` vào `production` không xung đột. Trước 13/12/2026 các đợt phát hành dùng squash và phải đồng bộ ngược sau mỗi đợt; lần đồng bộ cuối là PR #239 (SCRUM-216).

## 4. Hotfix

Dùng khi cần sửa gấp lỗi đang chạy trên `production`.

1. Tách nhánh từ `origin/production`, đặt tên theo mẫu mục 2:

   ```bash
   git fetch origin
   git switch -c hotfix/thang/SCRUM-<số> origin/production
   ```

2. Commit và tiêu đề PR theo mục 2. Mở PR vào `production`. CI phải xanh và PR phải có 1 lượt duyệt, rồi merge bằng **merge commit**.
3. Mở thêm một PR từ chính nhánh `hotfix/*` vào `dev` để `dev` có bản sửa. PR này theo mục 2: 1 lượt duyệt, merge bằng merge commit. Đợt phát hành sau gộp được không xung đột vì hai bên có cùng thay đổi.

## 5. CI, deploy và cấu hình

**Các check CI trên PR (SCRUM-201):** tài liệu và tệp bị cấm; ruff và test tầng unit; test tầng e2e (Playwright) trên MongoDB thật; dựng ảnh Docker và Trivy; ESLint; frontend React (tsc, ESLint, Vitest, build); quét bí mật; hai job kiểm tra quy tắc Git bên dưới. Riêng PR vào `production` chạy thêm job `Kiem thu tren MongoDB va Redis (D048, D050)`: tầng unit và tầng tích hợp trên MongoDB, Redis và S3 thật, độ phủ không dưới 70 %. Ở PR vào `dev` job này được bỏ qua và GitHub tính là đạt.

**Job bắt buộc** trên `dev` và `production` (đỏ thì không merge được): `Tài liệu và file bị cấm`, `Dinh dang, lint, kiem thu`, `Kiem thu tren MongoDB va Redis (D048, D050)`, `Dung anh va kiem docker compose (D043, D044)`, `Quet lo khoa bi mat`, `Ma Jira trong PR`, `Nhanh nguon cua PR vao production`. ESLint và frontend React chạy trên PR nhưng chưa nằm trong danh sách bắt buộc; job nào đỏ thì vẫn sửa trước khi nhờ duyệt.

**Hai job kiểm tra quy tắc Git:**

- `Ma Jira trong PR`: với PR vào `dev`, chặn nếu tiêu đề hoặc tên nhánh thiếu mã `SCRUM-<số>`. Dependabot được miễn. Mẫu này hiện chỉ nhận `SCRUM-<số>`, nên mã Jira có tiền tố khác có thể trượt check. Tiêu đề `[NO-JIRA]` không còn được miễn (SCRUM-192): PR chưa có task thì tạo task Jira trước.
- `Nhanh nguon cua PR vao production`: với PR vào `production`, chỉ nhận nhánh nguồn là `dev` hoặc `hotfix/*`.

**Thời điểm deploy:**

- Merge vào `dev`: không có gì chạy (SCRUM-201). CI của PR đã kiểm; không deploy.
- Merge vào `production`: `Deploy EC2` chạy ngay, sao lưu, dựng lại ảnh và kiểm `/healthz`. Không có lượt test nào ở bước này (SCRUM-201): mã đã qua CI của chính PR vào `production`.

**CI chạy khi nào (SCRUM-201):** chỉ trên pull request, không chạy khi đẩy lên `dev` hay `production`. Tầng tích hợp mất khoảng 20 phút nên chỉ chạy một lần cho mỗi bản phát hành, ở PR vào `production`. Muốn chạy tầng này sớm hơn: chạy trên máy theo [CHAY_DU_AN_CHO_AI.md](plan/CHAY_DU_AN_CHO_AI.md), hoặc bấm *Run workflow* của CI trên nhánh.

**Chạy lại deploy không cần commit mới:** Actions → `Deploy EC2` → Run workflow, chọn `production`.

**Môi trường GitHub `production`** (secret SSH của EC2) chỉ cho nhánh `production` dùng.

**Required review và tự động merge:** `dev` và `production` đặt `required_approving_review_count = 1` từ 08/12/2026. *Allow auto-merge* vẫn bật: PR đặt auto-merge chỉ tự merge khi CI xanh và đã có lượt duyệt.

Chi tiết máy chủ và lỗi hay gặp: [TRIEN_KHAI_CHO_AI.md](plan/TRIEN_KHAI_CHO_AI.md), [TRIEN_KHAI_EC2.md](plan/TRIEN_KHAI_EC2.md). Cấu hình workflow: [ci.yml](../.github/workflows/ci.yml), [deploy.yml](../.github/workflows/deploy.yml).

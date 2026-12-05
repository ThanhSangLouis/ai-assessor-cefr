# Quy trình nhánh và CI/CD

> Áp dụng từ 28/11/2026. Trước đó repo chỉ có `main`; `main` được đổi tên thành `production`.
> Đây là nguồn duy nhất về nhánh, commit và PR (05/12/2026 gộp `GIT_RULES.md` của SCRUM-166 vào đây).
> Máy chủ, secret và lỗi deploy: [TRIEN_KHAI_CHO_AI.md](TRIEN_KHAI_CHO_AI.md).

## Hai nhánh cố định

| Nhánh | Vai trò | Ai được đưa code vào | Deploy |
|---|---|---|---|
| `dev` | Nhánh tích hợp, **nhánh mặc định** của repo. Mọi PR tính năng mở vào đây | PR từ nhánh tính năng, CI xanh | Không |
| `production` | Bản đang chạy ở [speakup.fit](https://speakup.fit) | Chỉ PR từ `dev` (phát hành) hoặc `hotfix/*` (sửa gấp), CI xanh | Có: CI xanh trên `production` → `Deploy EC2` |

Cả hai nhánh có branch protection: bắt buộc qua PR với các job CI xanh, chặn force push và chặn xoá nhánh.

## Luồng

```mermaid
flowchart LR
    F["feat/…, fix/…, docs/…<br/>(tách từ dev)"] -->|PR + CI| D["dev"]
    D -->|PR phát hành + CI| P["production"]
    H["hotfix/…<br/>(tách từ production)"] -->|PR + CI| P
    P -->|CI xanh| DEP["Deploy EC2"] --> LIVE(["speakup.fit"])
    P -.->|merge ngược sau hotfix| D
```

1. **Làm tính năng:** `git switch -c feat/<tên>/<việc> origin/dev`, commit, push, mở PR vào `dev`.
2. **CI trên PR:** tài liệu và tệp bị cấm, ruff + pytest (độ phủ ≥ 70 %), MongoDB + Redis, dựng ảnh Docker + Trivy, ESLint, quét bí mật, CodeQL. Đỏ thì không merge được.
3. **Merge vào `dev`:** CI chạy lại trên `dev`. Không deploy.
4. **Phát hành:** mở PR `dev` → `production`, đặt tên `release: <ngày>` và liệt kê các PR có trong đợt. Job `Nhanh nguon cua PR vao production` từ chối mọi PR vào `production` không xuất phát từ `dev` hoặc `hotfix/*`.
5. **Deploy:** merge vào `production` → CI chạy trên `production` → xanh thì `Deploy EC2` sao lưu, dựng lại ảnh và kiểm `/healthz`. CI đỏ hoặc bị huỷ thì không deploy.
6. **Sửa gấp production:** `git switch -c hotfix/<việc> origin/production`, PR vào `production`. Merge xong, mở PR `production` → `dev` để `dev` không thiếu bản sửa.

## Đặt tên và merge (từ W12, 30/11/2026)

Mỗi việc là một task Jira `SCRUM-<số>`; nhánh, commit và PR đều mang mã đó để Jira tự nối PR và commit vào task.

| Gì | Mẫu | Ví dụ |
| --- | --- | --- |
| Nhánh | `<loại>/<tên>/SCRUM-<số>-<mô-tả>` | `feat/nguyen/SCRUM-130-sus-survey` |
| Commit | `SCRUM-<số>: <việc đã làm>` | `SCRUM-130: thêm phiếu SUS 10 câu` |
| Tiêu đề PR | `[SCRUM-<số>] <tóm tắt>` | `[SCRUM-130] Phiếu SUS cho thực nghiệm` |

- Job CI **Ma Jira trong PR** chặn PR vào `dev` thiếu mã SCRUM ở tiêu đề hoặc tên nhánh. Dependabot được miễn. Việc chưa có task thì tạo task Jira trước; không bịa mã, không dùng `[NO-JIRA]`.
- **Kiểm trước mỗi lần push** (cả lần đầu đưa nhánh lên): tên nhánh có đúng mã Jira của task, và mọi commit sắp đẩy đều bắt đầu bằng `SCRUM-<số>:` của cùng task. Sai hay thiếu thì sửa trước khi push.
- **Mô tả PR** ngắn gọn bằng tiếng Việt: thay đổi chính, lý do nếu cần, cách đã kiểm thử; thay đổi giao diện thì kèm ảnh.
- **Assignee:** mỗi PR gán ít nhất một bạn khác người mở PR để theo dõi.
- Không bắt buộc duyệt: **ai mở PR thì người đó merge**, sau khi CI xanh. Muốn người khác xem thì thêm reviewer, nhưng không phải chờ lượt duyệt mới merge được.
- **Xoá nhánh task** sau khi PR vào `dev` đã merge.
- **PR phát hành** `dev` → `production`: trước khi merge, soát tab **Files changed** để phạm vi đúng với các PR đã vào `dev`.
- **Vì sao tách nhánh từ `dev`, không từ `production`** (chốt 05/12/2026): `production` chậm hơn `dev` nhiều commit chưa phát hành, nên nhánh tách từ `production` không có code mới nhất và dễ xung đột hay phải làm lại. Chỉ `hotfix/*` tách từ `production`.
- Việc không ra PR (research, kiểm tra bảo mật, review, lập kế hoạch, viết báo cáo) cũng là một task Jira để log work, không cần nhánh.

## Quy tắc

- Không đẩy thẳng lên `dev` hay `production`. Không force push, không xoá hai nhánh này.
- PR vào `production` chỉ từ `dev` hoặc `hotfix/*`.
- Dependabot mở PR vào `dev` (nhánh mặc định).
- Chạy lại deploy không cần commit mới: **Actions → Deploy EC2 → Run workflow**, chọn `production`.
- Môi trường GitHub `production` (secret SSH của EC2) chỉ cho nhánh `production` dùng.

## Máy của teammate sau khi đổi tên

```bash
git fetch origin --prune
git branch -m main production
git branch -u origin/production production
git switch -c dev origin/dev
```

PR đang mở vào `main` được GitHub tự chuyển sang `production`. PR tính năng nên đổi base sang `dev`
(nút **Edit** cạnh tiêu đề PR).

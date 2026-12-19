# TC2.4 — Chất lượng mã nguồn

**Nguồn tiêu chí:** rubric PDF tại `docs/evidence/Rubric_Do_An_Mon_Hoc_CNPM_sinhvien.docx.pdf`.
**Trạng thái:** cập nhật 12/12/2026 (SCRUM-210, PR [#230](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/230)). Có đủ phân tích tĩnh cho Python và JavaScript, đo trùng lặp mã, quét secret toàn lịch sử, tài liệu convention, danh mục nợ kỹ thuật. Chờ GVHD xác nhận.

## Kiểm tra lại ngày 19/12/2026 (SCRUM-230)

Bản mã kiểm tra `f206aaddff7eb92f2364f527e1c3b405b469225e` kế thừa DEV `164609f0` và các thay đổi ở [PR #262](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/262), [PR #263](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/263) và [PR #264](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/264). [CI đầy đủ](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/50433418171) được chạy trên cùng commit.

| Tiêu chí TC2.4 | Kết quả mới | Minh chứng |
| --- | --- | --- |
| Lỗi lint/1.000 dòng | 0 trong phạm vi Ruff và ESLint | [Trích log CI #806](reports/quality-ci-806.svg) |
| Blocker/Critical | 0/0, Quality Gate OK; còn 45 Major và 8 Minor | [Ảnh SonarQube](reports/sonarqube-2026-12-19.svg), [API JSON](reports/sonarqube-2026-12-19.json) |
| Mã trùng lặp | 0,19% trên 452 tệp, 150/80.905 dòng; SonarQube đo 0,1% theo cách đo riêng | [Báo cáo jscpd CI #806](reports/jscpd-ci-806.md) |
| Tuần có commit | 13/14 (92,86%) tại DEV c65edb0c | Lịch Git toàn kỳ 14/09–19/12 |
| Thay đổi qua PR có review | 42/218 (19,27%) toàn kỳ, 41/42 (97,62%) từ 08/12 tại DEV c65edb0c | Lịch Git first-parent và review APPROVED trước merge |
| Secret lộ | 0 phát hiện trong lịch sử 605 commit, 92,78 MB | [Log Gitleaks](reports/gitleaks-2026-12-19.txt), [SVG trích log](reports/gitleaks-2026-12-19.svg), [JSON](reports/gitleaks-2026-12-19.json) |

SonarQube Community Build 26.12.0.136340 quét từ gốc dự án, gồm mã nguồn, script, cấu hình triển khai và CI mà analyzer hỗ trợ. Mã kiểm thử được phân loại riêng. Phạm vi và loại trừ giữ như lượt 15/12. Kết quả API xác nhận tác vụ `644ad097-600f-4164-b1a9-6ade20c3b49a` thành công với 81.748 dòng mã, 17 bug, 5 vulnerability, 31 code smell và 0 hotspot. Các issue còn mở thuộc Major/Minor. Số Blocker/Critical dùng đúng mức severity mà rubric quy định. Tỷ lệ review toàn kỳ chưa đạt mức 30%.

## Đối chiếu bản phát hành ngày 15/12/2026

[Ảnh tổng quan GitHub Actions #783](reports/ci-783-summary.png) xác nhận trạng thái thành công của CI. [Trích log và trạng thái các bước từ GitHub CLI](reports/ci-783-excerpts.txt) ghi kết quả Ruff, hai bước ESLint và bảng jscpd của PR #256. Các số liệu này thuộc lượt CI ngày 15/12, trước khi sửa cục bộ.

PR [#256](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/256) kiểm tra đầu nhánh `dev` tại `f68a01e5`. Commit phát hành trên `production` là `cdddb442`.

Ảnh chụp các bước lint trên GitHub Actions #783 gồm [Ruff cho Python](reports/ruff-ci-783.svg), [ESLint cho JavaScript tĩnh](reports/eslint-static-ci-783.svg) và [ESLint cho React](reports/eslint-react-ci-783.svg). Ruff báo `All checks passed!` và cả hai bước ESLint đều hoàn tất thành công.

Job jscpd của CI #783 xuất báo cáo kèm bảng theo ngôn ngữ. [Ảnh chụp log GitHub Actions](reports/jscpd-ci-783-log.svg) khoanh dòng Total với 150/80.769 dòng trùng (0,19 %). Số liệu khớp với [báo cáo gốc](reports/jscpd-ci-783.md) do [GitHub Actions lưu](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875/artifacts/16893915379).

| Dòng rubric TC2.4 | Cách áp dụng và kiểm tra | Kết quả đối chiếu ngày 15/12 |
| --- | --- | --- |
| 1. Số lỗi lint trên 1.000 dòng mã | CI chạy `ruff check src tests tools scripts`, ESLint trên JavaScript tĩnh và ESLint trên mã nguồn React. CI cũng chạy Ruff format trên `src`, `tests`, `tools` và TypeScript `tsc --noEmit`. [Workflow CI](../../../.github/workflows/ci.yml) | **0 lỗi lint trong phạm vi CI.** Ruff báo 395 tệp đã đúng định dạng. ESLint cho JavaScript tĩnh, ESLint cho React và TypeScript đều đạt. [CI #256](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875) |
| 2. Số issue Blocker/Critical từ phân tích tĩnh | SonarQube Community Build quét snapshot toàn dự án tại commit phát hành `cdddb442` và quét lại bản sửa cục bộ với cùng phạm vi. [Báo cáo và ảnh SonarQube](reports/sonarqube-release-2026-12-15.md) | Bản phát hành có **5 Blocker và 13 Critical**. Bản sửa cục bộ có **0 Blocker và 0 Critical**, đạt mục tiêu của dòng này khi đo trên worktree. Kết quả của bản sửa gắn với working tree, đang chờ commit chính thức. |
| 3. Tỷ lệ mã trùng lặp | CI chạy jscpd 4.3.0 theo [`.jscpd.json`](../../../.jscpd.json) trên `src` và `frontend/src`, đặt ngưỡng 3 % và dò các khối từ 5 dòng và 50 token. | **0,19 % ≤ 3 %.** 150/80.769 dòng trùng, 18 đoạn trùng, 450 tệp phân tích. [Log jscpd #256](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875/job/152621618758) |
| 4. Tỷ lệ tuần có commit trong kỳ đồ án | Đếm tuần từ thứ Hai đến Chủ nhật, bắt đầu ngày 14/09. Đối chiếu ngày commit trong lịch sử `production` đến `cdddb442`. | **13/14 tuần, 92,86 % ≥ 90 %** tại mốc 15/12. W14 đang diễn ra và đã có commit. Tuần chưa có commit trên nhánh được đo là W01. [Lịch sử production](https://github.com/ThanhSangLouis/ai-assessor-cefr/commits/production/) |
| 5. Tỷ lệ thay đổi đi qua PR có review | Đối chiếu lịch sử PR đã merge trên GitHub. Với số đo theo PR, đếm PR có ít nhất một lượt `APPROVED` trước khi merge của người khác tác giả. Quy định duyệt bắt buộc áp dụng từ 08/12. [Quy tắc Git](../../GIT_RULES.md) · [Lịch sử PR](https://github.com/ThanhSangLouis/ai-assessor-cefr/pulls?q=is%3Apr+is%3Amerged) | **42/228 PR (18,42 %) toàn kỳ**, **38/40 PR (95 %) từ 08/12**. Đo bổ sung theo thay đổi first-parent của DEV tại `f68a01e5`: **36/212 (16,98%) toàn kỳ**, **35/36 (97,22%) từ 08/12**. Xem phương pháp ngay dưới bảng. |
| 6. Số secret/khóa API lộ trong repository | Gitleaks 8.24.3 quét lịch sử Git và lượt quét toàn working tree ngày 15/12. Bốn fingerprint ở `.gitleaksignore` được kiểm tra là biến API để trống, hai mật khẩu test và một SHA-256 checksum; đều không phải secret. [Ảnh SVG từ log quét](reports/gitleaks-working-tree-2026-12-15.svg) · [Log](reports/gitleaks-working-tree-2026-12-15.txt) · [JSON kết quả](reports/gitleaks-working-tree-2026-12-15.json) · [`.gitleaksignore`](../../../.gitleaksignore) | Quét toàn working tree khoảng **109,6 MB**, sau khi ghi nhận bốn false positive, kết quả **0 phát hiện**. Lượt quét lịch sử được ghi riêng bên dưới; CI PR cần chạy lại trên commit chính thức. |

### Tỷ lệ thay đổi có review — đối chiếu ngày 19/12

Một đơn vị thay đổi được tính là một commit trên tuyến first-parent của DEV (mỗi lần tích hợp vào nhánh tính một lần). Ghép chính xác SHA commit với `mergeCommit.oid` từ GitHub GraphQL của tất cả PR đã merge trong repository. Một đơn vị đạt nếu PR tương ứng có review `APPROVED` từ người khác tác giả trước thời điểm merge. Commit không khớp PR hoặc PR chưa được duyệt vẫn thuộc mẫu số.

| Mốc nhánh, khoảng thời gian | Đơn vị thay đổi | Có PR khớp SHA | Có review | Tỷ lệ có review |
| --- | ---: | ---: | ---: | ---: |
| `f68a01e5`, toàn kỳ đến 15/12 | 212 | 201 | 36 | 16,98% |
| `f68a01e5`, từ 08/12 | 36 | 36 | 35 | 97,22% |
| `06f0d408` (origin/dev ghi nhận khi rà ngày 19/12), toàn kỳ | 215 | 204 | 39 | 18,14% |
| `06f0d408`, từ 08/12 | 39 | 39 | 38 | 97,44% |

Ngày commit lấy từ `git log <revision> --first-parent --format=%H|%cs`. Dữ liệu review lấy từ lịch sử PR trên GitHub (trường `mergeCommit.oid`, `author.login`, `mergedAt`, `reviews`). Báo cáo theo rubric sử dụng tỷ lệ toàn kỳ 16,98% tại mốc phát hành 15/12; tỷ lệ từ 08/12 cho thấy quá trình cải thiện sau khi nhóm áp dụng duyệt bắt buộc. Đối với mốc toàn kỳ, tiêu chí chưa đạt mức 30%.

Đối chiếu [quy ước viết mã](../../CODING_CONVENTION_RULES.md) với cấu hình hiện hành: [Ruff](../../../pyproject.toml) định dạng Python ở 100 ký tự, kiểm tra cú pháp và sắp xếp import; [ESLint React](../../../frontend/eslint.config.js) kiểm quy tắc Hooks và [TypeScript](../../../frontend/tsconfig.json) dùng chế độ strict. Quy ước về phân lớp và prompt có kiểm thử tại [test_ports.py](../../../tests/test_ports.py) và [test_scrum190_prompt_files.py](../../../tests/test_scrum190_prompt_files.py). Đối chiếu ngôn ngữ đặt tên và nội dung hiển thị khi review mã.

Job Gitleaks của PR #256 từng báo xanh khi quét 0 commit. [Log cũ](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/49566938875/job/152621618715) cho thấy action chọn khoảng commit theo first-parent rồi lọc bỏ merge. Bản sửa trong workflow lấy khoảng từ base của PR đến commit checkout, đi qua các nhánh cha và kiểm tra dải quét có commit. Lượt chạy cục bộ trên khoảng `55d6c899..cdddb442` của bản phát hành quét 42 commit và không phát hiện secret theo các luật áp dụng. Các kết quả cục bộ không thay cho trạng thái một lượt CI mới trên GitHub.

Lệnh đối chiếu lịch sử bản phát hành, chạy từ gốc repo với Gitleaks 8.24.3, sau khi áp dụng các fingerprint đã xác minh:

```sh
gitleaks git --redact=100 \
  --log-opts="--no-ext-diff --no-textconv --diff-merges=first-parent cdddb4421d2be08cb152e01c7d335fbbe495fd24" .
```

## Hồ sơ cần có

Git history, coding convention, static analysis, lint/typecheck, secret scan và review record.

## Minh chứng hiện có

| Mã | Minh chứng | Kết quả | Ngày, revision |
| --- | --- | --- | --- |
| CQ-01 | **Ruff (Python):** `ruff check src tests tools scripts`, `ruff format --check src tests tools`; luật E, F, I, UP, B ở `pyproject.toml` | 0 lỗi; 345 tệp đúng định dạng. CI chặn ở job `Dinh dang, lint, kiem thu` ([run 45749465088](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/45749465088)) | 26/11, `2dfa4fc` |
| CQ-02 | **ESLint (JavaScript):** `npx eslint src/aicefr/api/static`, cấu hình `eslint.config.mjs`, phiên bản ghim ở `package.json` | Lần đầu: 5 lỗi, 3 cảnh báo ([báo cáo nguyên văn](reports/eslint-before-2026-11-28.txt)). Sau khi sửa: 0 ([báo cáo](reports/eslint-after-2026-11-28.txt)). Lỗi thật đã sửa ghi ở [DEFECTS.md](../../test/DEFECTS.md) DF-25. CI thêm job `Lint JavaScript (ESLint)` | 28/11, nhánh `docs/sang/submission-evidence` |
| CQ-03 | **gitleaks toàn lịch sử:** `gitleaks git --redact --log-opts=origin/main .` trên 353 commit | Lần đầu 2 phát hiện, đều là báo nhầm: mã SHA-256 của tệp (`src/aicefr/asr/local.py:15` ghim checksum `tokenizer.json`; `checks.json:118` ghi checksum `test_auth.py`). Đã ghi dấu vân tay vào `.gitleaksignore` kèm lý do. Quét lại: **0** ([báo cáo JSON](reports/gitleaks-full-history.json)) | 28/11, `origin/main` |
| CQ-04 | **gitleaks trong CI:** job `Quet lo khoa bi mat` chạy theo PR hoặc chạy thủ công | Lượt PR #256 báo 0 commit được quét. Xem kết quả quét đối chiếu và phạm vi bản sửa ở mục 15/12 phía trên. | 15/12, `f68a01e5` |
| CQ-05 | **Trivy** quét ảnh Docker gồm mọi gói Python (chặn lỗ hổng CRITICAL). CodeQL chạy từ 02/11 (D087) đến 13/12/2026; các cảnh báo thật đã sửa trong SCRUM-210 (ReDoS ở kiểm tra email, lộ stack trace ở danh sách mô hình, log tên biến mật khẩu, action chưa ghim); ngày 13/12 nhóm bỏ CodeQL khỏi CI (D132, SCRUM-218); từ 14/12 luật bảo mật `S` của Ruff (flake8-bandit) quét `src/` ở mọi PR (D133, SCRUM-222) | Dependabot alerts **chưa bật** trên repo; lỗ hổng phụ thuộc do Trivy bắt | 13/12 |
| CQ-06 | **Chặn tệp cấm:** `scripts/ci/check_forbidden_files.py` (audio, model, DB, khoá) | 1.617 tệp, không có tệp cấm | 28/11 |
| CQ-07 | **Quy tắc viết mã:** [CODING_CONVENTION_RULES.md](../../CODING_CONVENTION_RULES.md). Mỗi quy tắc dẫn tới công cụ hoặc test đang chặn nó | Áp dụng từ 13/09/2026 | 28/11 |
| CQ-08 | **Review qua PR:** mọi thay đổi vào `main` đi qua PR có CI xanh (branch protection); 73 PR đã merge | – | đến 26/11 |
| CQ-10 | **Trùng lặp mã:** jscpd 4.3.0, cấu hình `.jscpd.json` (mã sản phẩm `src/` và `frontend/src`, bỏ test và mockup), job CI `Trung lap ma (jscpd, nguong 3 %)` đỏ khi vượt 3 % | **0,45 %** dòng (267/59.797 dòng, 20 khối): Python 0,09 %, JavaScript 1,42 %, TSX 0,48 %, TypeScript 0 % ([run 48964943092](https://github.com/ThanhSangLouis/ai-assessor-cefr/actions/runs/48964943092)) | 12/12 |
| CQ-11 | **Commit đều:** `git log origin/dev --format=%cs`, tuần 1 = 14/09/2026 | 12/13 tuần có commit (**92 %**); tuần 1 không có vì commit đầu trên repo này là 25/09 | 12/12 |
| CQ-12 | **Thay đổi qua PR:** `git log origin/dev --first-parent` | 178/190 commit trên `dev` là merge của PR (**94 %**). PR có lượt duyệt: 25/203 PR đã merge; từ 08/12 (branch protection bắt 1 lượt duyệt) 13/14. Phần trước 08/12 ghi ở TD-10 | 12/12 |
| CQ-13 | **Danh mục nợ kỹ thuật:** [NO_KY_THUAT.md](../../plan/NO_KY_THUAT.md) | 10 mục, mỗi mục có lý do còn giữ, kế hoạch xử lý, người phụ trách và hạn | 12/12 |
| CQ-09 | **Lịch sử Git gom theo người:** `.mailmap`; `git shortlog -sne` ra 3 thành viên (Sang 163, Nguyên 140, Thắng 123 commit). Ba cặp tên/email lẫn của hai người được để riêng, chờ thành viên xác nhận | – | 28/11 |

## Còn thiếu / giới hạn

- Không có trình kiểm kiểu tĩnh riêng (mypy). Type hint được review, hợp đồng giữa module dùng Pydantic.
- Gitleaks hiện bỏ qua bốn fingerprint đã xác minh là false positive trong lượt quét working tree ngày 15/12; file `.env` cục bộ vẫn bị `.gitignore` loại khỏi Git. Quét lại toàn working tree trả về 0 finding; xem JSON và `.gitleaksignore` ở mục TC2.4 phía trên.

## Lịch sử (W3, 10/2026)

| Evidence | Phạm vi | Revision/owner |
| --- | --- | --- |
| [W3 Review](../../sdd/features/w3-local-integration/reviews/review-01.md) | Actual diff/tests, transaction/refusal/provenance/auth/privacy và bundled corrections | Codex, 02/10/2026; commits trong record |
| [Speech correction](../../sdd/features/w3-local-integration/evidence/raw-speech-fix-01.md) | Offline pin, deterministic optional-package mocks, safe logs | af5dc8a, gpt-6-luna |
| [Pipeline correction](../../sdd/features/w3-local-integration/evidence/raw-pipeline-fix-01.md) | SQLite atomicity, CAS/recovery, grounded evidence | 5056d05, gpt-6-luna |
| [W3 Evidence Manifest](../../sdd/features/w3-local-integration/evidence/evidence-manifest.md) | Lint/guards và final verification thực tế | Codex final rerun; không là remote CI |

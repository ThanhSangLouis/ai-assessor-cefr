# Lịch sử thiết kế UI — 28–30/11/2026

Tài liệu tham khảo lịch sử, không phải chỉ dẫn thực hiện. Chỉ đọc khi cần đối chiếu quyết định hoặc khôi phục file; dùng UI_DESIGN_RULE.md cho đợt thiết kế mới.

Đây là lịch sử khôi phục từ hồ sơ lưu và hội thoại hiện có, không phải bản chép đầy đủ mọi tin nhắn của session cũ. Các mốc dưới là của đợt đã hoàn thành; không dùng số lượng làm quota cho đợt sau.

| Mốc | Việc đã làm / quyết định và bài học |
| --- | --- |
| Hướng thiết kế cũ | Repo có các hướng A/B/C và mockup trước đó. Những bản đó không còn là chuẩn của sáu nhóm màn cuối. Khi nối phiên phải đọc đúng section/hồ sơ, tránh quay về bản cũ. |
| 28/11 — Kết quả/Lớp | Bộ Kết quả hai tab và Lớp được duyệt; dùng common, sáng/tối, sáu cảnh, banner và atlas thành tựu. Manifest lưu `ownerApproved=true`, ngày 28/11. |
| 28/11 — ảnh luyện tập | Bộ đầu bị bác thẩm mỹ. V2 sửa cú/logo sai, bố cục nhiều hộp, recorder quá lớn, đoạn Retell rời rạc, màu tối, menu mobile và nhãn ghi âm. 28 PNG v2 là đầu vào dựng HTML; riêng concept v2 không có phê duyệt độc lập để làm ảnh cuối bàn giao. |
| 29/11 — HTML luyện tập | Dựng Retell/Drill/Passage có state/theme/cảnh, sau sửa được chủ dự án duyệt cả ba. Ảnh bàn giao cuối là screenshot từ HTML đã chốt. |
| 29/11 — ảnh Account | Inventory 74 trường hợp ngữ nghĩa. Vòng sửa cuối sinh 16 đầu ra, chọn 15, loại một ảnh Data đảo thứ tự warning. Rà common, component, fixture, role/context, palette và cách trình bày board. |
| 29/11 — HTML Account | Dựng ba tab và role/state với 88 lựa chọn preview. Hồ sơ ghi 380 lượt kiểm layout và 58 screenshot cơ sở. Các số này phản ánh phạm vi mockup đã kiểm, không chứng minh API thật. |
| 29/11 — review thao tác | Phát hiện đổi theme/cảnh làm mất draft; thêm/đổi email tự hiện verified; callback lưu lấy giá trị gõ sau submit. Sửa giữ DOM/draft, tách Google/email-code verification và snapshot payload. Bảy kiểm hồi quy sau sửa được ghi nhận đạt. |
| 29/11 — duyệt Account | Người dùng nói “duyệt màn này”, yêu cầu review Git/dọn file và prompt cho dev. Duyệt áp dụng Account mockup sau sửa. |
| Cleanup đầu | Dọn 83 file superseded/trùng/ảnh ghép có thể dựng lại (~99,6 MiB), backup ZIP ngoài repo. Vẫn còn nhiều evidence/history ở working tree. |
| Thu gọn gói FE | Người dùng chốt chỉ ảnh hoàn thiện + HTML mockup + prompt. Allowlist còn 77 file, 49 PNG (36 screenshot + 12 banner + một atlas), 57.659.714 byte. Kiểm được ghi: 14 lượt viewport trên 7 route, 49 ảnh HTTP 200, 24 request tài nguyên thiết kế nằm trong scope. |
| Badge Git còn 1.012 | Allowlist đã rút gọn nhưng file ngoài scope chưa được dọn thật. Người dùng chỉ ra sự lệch này. Cần phân biệt package để push với toàn bộ working tree. |
| Cleanup thực tế, hoàn tất 30/11 | Archive 928 entry: 919 file untracked ngoài scope + bản sửa của 9 markdown; kiểm size/SHA trước xóa. Xóa 919 file, khôi phục 9 markdown. Git còn 84 mục; ghi thêm W12 thành 85: 77 file FE + 8 file log/workbook/Word riêng. |
| Trạng thái khi kết thúc | Không sửa `src/`, chưa stage/commit/push trong lượt cleanup. 77 file không thiếu/trùng; dry-run stage đúng 77; `git diff --check` đạt. Các thay đổi workbook có sẵn được giữ để review riêng. |

Nguồn lịch sử trên máy làm việc:

- `../design-cleanup-backups/fe-handoff-only-20261129-v2/out-of-scope-design.zip` tính từ repo root: chứa `docs/design/student/three-screens-v2-review.md`, `student/practice-mockup/approval.md`, `shared/revision-v4/manifest.json`, `shared/account/approval.md`, `shared/account/final-review.md`, `shared/account/image-review/revision-v4/readiness-review.md` và các hồ sơ khác.
- Cùng thư mục archive: `manifest.json`, `git-review-cleanup.md`, `commit-scope.txt`, `commit-scope-paths.txt`; dùng khôi phục và đối chiếu, không cần đưa lại vào package FE.
- Nhật ký AI W11 và W12 tại `docs/evidence/tc2-3-ai-usage/`; tách khỏi scope bàn giao thiết kế.


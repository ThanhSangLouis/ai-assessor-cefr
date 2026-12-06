# Prompt bàn giao cho dev FE

Copy phần dưới sau khi bộ thiết kế đã được commit và push. Điền commit thiết kế nếu đã có SHA; nếu chưa điền, resolve `origin/fe` một lần sau fetch và ghi lại SHA đó trong báo cáo, rồi đọc thiết kế cố định theo SHA đã chọn.

---

Bạn là dev FE của repo `ai-assessor-cefr`. Hãy triển khai vào ứng dụng thật sáu nhóm màn đã được chủ dự án duyệt: Kết quả (hai tab), Lớp của tôi, Nói lại đề này, Luyện lại từ, Đọc đoạn văn và Tài khoản cá nhân. Hoàn thành implementation và kiểm chứng, không chỉ dừng ở plan hoặc tạo thêm mockup.

**Commit thiết kế tham chiếu:** `<DESIGN_COMMIT_SHA hoặc resolve origin/fe>`.

Task thiết kế theo thứ tự commit: `SCRUM-156` Kết quả, `SCRUM-157` Lớp của tôi, `SCRUM-158` Retell, `SCRUM-159` Drill, `SCRUM-160` Passage, `SCRUM-161` Account. Đây là mã task thiết kế; implementation dùng task được giao riêng. Dùng revision sau cả sáu commit để nhận đủ gói. Common đi cùng Kết quả; Retell/Drill/Passage dùng chung source `practice-mockup`, được thêm ở commit Retell; ảnh cuối của từng màn đi cùng commit màn đó.

## 1. Đọc đúng context trước khi sửa

- Đọc `AGENTS.md` và tài liệu module/API hiện hành trước khi sửa. Gói thiết kế sau push chỉ gồm ảnh cuối, HTML mockup cùng dependency chạy nó, và prompt này. Sáu nhóm màn đã được chủ dự án duyệt; điều đó không duyệt thay đổi API/auth/scoring/billing.
- Theo `docs/GIT_RULES.md`: implementation trên nhánh công việc tách từ `origin/production`; dùng mã Jira đã được giao, không tự bịa mã. Đọc thiết kế từ commit đã push; không merge cả nhánh `fe` hoặc mang các thay đổi nhật ký/báo cáo không liên quan sang nhánh implementation.
- Repo dùng Python/Jinja và JavaScript hiện hành. Tái sử dụng kiến trúc này, không chuyển framework hoặc dựng thêm ứng dụng riêng.
- Xem source và contract/status của đúng module trước khi thay đổi. Nguồn dữ liệu thật/API là chuẩn cho field và điều kiện. Gặp thiếu contract cần quyết định thì nêu đúng điểm thiếu, tiếp tục phần độc lập; không tự thêm endpoint hoặc dựng dữ liệu giả trong app.

## 2. Nguồn thiết kế cuối

| Route sản phẩm | HTML mockup chuẩn | Ảnh cuối tham khảo |
| --- | --- | --- |
| `/my-progress`, `/my-responses` | `docs/design/student/results-spacious/index.html` | `docs/design/shared/revision-v4/handoff/{progress,responses}-{light,dark}-{390,1440}.png` |
| `/my-classes` | `docs/design/student/my-classes/index.html` | `docs/design/shared/revision-v4/handoff/classes-{light,dark}-{390,1440}.png` |
| `/retell/{response_id}`, `/drill/{response_id}`, `/passage` | `docs/design/student/practice-mockup/index.html?screen={retell,drill,passage}` | `docs/design/student/practice-mockup/evidence/{retell,drill,passage}-{light,dark}-{390,1440}-ready.png` |
| `/account` | `docs/design/shared/account/account-preview.html` | `docs/design/shared/account/preview-evidence/{profile,security,data}-{light,dark}-{390,1440}.png` |

Ảnh bàn giao là các screenshot render trực tiếp từ HTML đã được duyệt và các asset dùng chung trong `docs/design/shared/revision-v4/handoff/assets.json`. Concept ImageGen chưa duyệt và ảnh revision/history không nằm trong gói FE. Gói HTML gồm CSS/JS và mọi dependency để mở preview; các file app hiện có dưới `src/` được kế thừa từ repo, không cần chép lại.

Mở bằng `python docs/design/tools/serve_mockups.py --port 9000`. Dùng panel review để xem sáng/tối, mobile, sáu cảnh và state khác nhau. Đọc CSS/JS đi cùng các HTML này. Không dùng mockup A/B/C cũ, concept ImageGen chưa duyệt hoặc board lịch sử làm chuẩn thay HTML hiện hành.

Đối chiếu các template `my_progress.html`, `my_responses.html`, `my_classes.html`, `retell.html`, `drill.html`, `passage.html`, `account.html` trong `src/aicefr/api/templates/`, JS cùng tên trong `src/aicefr/api/static/`, và logic recorder/shadow/controller đang dùng. Giữ comment/docstring hiện hữu.

## 3. Cách triển khai

Làm common và asset trước, sau đó từng nhóm màn, rồi kiểm hồi quy liên màn. Scope là FE: template, CSS, JS browser và asset cần thiết. Kế thừa `base.html`; giữ đúng sidebar/topbar/tabbar/account menu và điều hướng theo role. Không dựng sidebar song song hoặc thay style toàn app chỉ để khớp một màn.

Dùng font WOFF2, SVG icon/logo và theme nguồn. Desktop sidebar256px, nội dung cách22px; mobile/tablet theo common. Card, banner, spacing và ngoại lệ chữ nhỏ ở Account lấy từ HTML/CSS/JS cùng 49 ảnh tham khảo trong gói. Dùng12 banner và atlas17 hình thành tựu trong `docs/design/shared/revision-v4/handoff/assets.json`, kiểm hash; không gen lại mascot và không raster chữ/nút vào tranh. Đưa asset cần dùng sang static theo convention repo, cập nhật đường dẫn/caching phù hợp. Không đưa folder screenshot/evidence vào bundle app.

Không copy fixture renderer/controller, `common-chrome.js`, panel “Xem bản mẫu”, helper JSON/download mẫu hoặc mảng demo sang runtime. Dùng API/controller hiện hành để render đúng mọi trạng thái, không chỉ happy path. Giữ loading/empty/error/expired/disabled/pending, dữ liệu dài và khả năng retry; tránh callback cũ ghi đè trang đã chuyển.

## 4. Những hợp đồng không được mất

- **Kết quả:** giữ mọi bài và sáu trạng thái bài, điểm/band/coverage/xác nhận, báo cáo,17 thành tựu/5 nhóm, năm chỉ số thói quen, phát âm, từ/ngữ cảnh và ghi chú. Band/threshold/xu hướng/movement lấy server. FAILED/REJECTED không có điểm giả; QUEUED/RUNNING mở tiến trình. Giữ luồng in và tải hồ sơ thật, không dùng hành vi mô phỏng trong preview.
- **Lớp:** lời mời, nhập mã, nhận/từ chối, tên/giảng viên/fallback/archived và quyền xem/duyệt; dialog rời lớp focus vào “Ở lại”, Escape khi chưa gửi, khoá khi gửi, lỗi giữ trong dialog. Không thêm lịch, số học viên, mã chia sẻ hoặc màn chi tiết lớp.
- **Retell:** tiến lượt và dữ liệu do API quyết định; baseline không delta, tối đa bốn signal mỗi lượt, numeric/unit/text/null; so sánh dùng strings server. Xong ba lượt ẩn recorder. Upgrade/shadow optional, shadow không chấm điểm. Không hardcode thời lượng60/45/30 nếu server trả khác.
- **Drill/Passage:** đúng từ/cụm được chọn và mẹo theo từ; rõ hai lần liên tiếp mới hoàn tất, lỗi/không đo được không tiến streak. Chip và feedback cùng nguồn. Tạo đoạn theo words/band/quota hiện hành, không gửi audio cho model tạo đoạn. Highlight theo index/teacher override, không suy kết quả bằng regex fixture. Timer ghi bắt đầu00:00; metadata chưa biết hiển thị chưa biết; lỗi HTTP/network giữ take để retry. Cảnh báo file dài không tự biến thành hard-block; limits/giá/quota lấy API/config, không copy số fixture.
- **Account:** student ba tab, staff hai tab và không Push/Data; mật khẩu tạm chỉ warning/form rồi home đúng role. Thêm email lần đầu không hỏi mật khẩu, đổi email đã có mới hỏi. Google-verified và email-code-verified độc lập; email mới không tự verified hoặc bật nhắc học. Theme/cỡ chữ không làm mất form đang nhập. Snapshot payload tại submit. Avatar15 icon/10 màu, preview rồi lưu đồng bộ sidebar, không upload ảnh. Google unlink thành công trở về unlinked; dùng xác nhận theo controller nguồn. Phiên đủ thiết bị/phương thức/current/ngày tạo/hết hạn; legacy recovery chỉ lịch sử. Delete chỉ bật khi email trim+lowercase khớp; giữ đủ cảnh báo mất dữ liệu/lượt mua và không thêm checkbox/mật khẩu/confirm thứ hai.

Không đổi rubric, trọng số, band CEFR, billing, auth, quyền truy cập, schema hoặc migration. Không thêm seed tài khoản, audio người thật, secret hoặc model vào Git. Khi cần chạy app/test, đọc `docs/plan/CHAY_DU_AN_CHO_AI.md`; phân biệt model/ASR fake với kết quả thật.

## 5. Tiêu chí hoàn thành và bàn giao code

- UI đã vào **route sản phẩm thật**, dùng dữ liệu/controller thật; không chỉ sửa `docs/design` hoặc render một preview iframe.
- Chụp và xem screenshot sáng/tối ở390/1440 cho bảy route; kiểm thêm320/768/1024/1920 cho nội dung dài, form/dialog và layout dễ tràn. Kiểm crop12 banner, vùng chữ không đè đầu nhân vật, font/common, chữ/nút/disabled/focus. Kiểm hồi quy Lộ trình/Bài học/Nộp bài và staff khi thay shared CSS.
- Kiểm các chuỗi thao tác quan trọng bằng fixture test phù hợp: vào/rời lớp; ghi→nghe→gửi→retry; tiến lượt/streak; unknown duration; theme giữ draft; email mới→xác minh; avatar→sidebar; Google cancel/unlink; password error/reset; delete email gating; current/other session; hết phiên. Không coi không overflow là đã đúng chức năng.
- Chạy ESLint trên JS thực sự đổi (repo có `npm run lint:js`; có thể dùng `npx eslint <các file>` để kiểm focused). Tìm và mở rộng test hiện có trước khi tạo test mới, chạy đúng phạm vi và contract bị ảnh hưởng. Không bịa lệnh `npm test` hoặc báo PASS khi chưa chạy. Backend tests chỉ chạy thêm khi thay đổi/dependency thực sự cần.
- Xem `git diff`, kiểm không có fixture/panel preview lọt vào app hoặc file ngoài scope. Ghi file đã đổi, source/API đã tái dùng, lệnh và kết quả kiểm thực tế, screenshot và giới hạn chưa kiểm. Nếu một state không có dữ liệu để kiểm, ghi NOT_EVALUATED và lý do.

Không tự commit, push, merge hoặc deploy khi chưa có lệnh riêng. Giao implementation đã kiểm để chủ dự án review.

---

Gói bàn giao cho dev chỉ gồm ba phần: ảnh cuối ở bảng trên, HTML mockup chạy được cùng dependency, và prompt này. Không đưa audit, log AI, Word, ảnh concept chưa duyệt hoặc lịch sử sửa vào scope FE.

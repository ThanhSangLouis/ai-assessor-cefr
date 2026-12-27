# TC2.3 — Làm chủ và kiểm soát AI

**Nguồn tiêu chí:** rubric PDF tại `docs/evidence/Rubric_Do_An_Mon_Hoc_CNPM_sinhvien.docx.pdf`. Trạng thái của folder: PARTIAL

## Tổng hợp W01–W15 (SCRUM-230, cập nhật 26/12/2026)

[Nhật ký tổng hợp W01–W15](Nhom3-DT-TLCN-23110328-23110301-23110272_NhatKySuDungAI.xlsx) có **870 bản ghi** tính đến ngày 26/12/2026, gồm Thắng 325, Nguyên 141 và Sang 404. W15 bổ sung 49 dòng vào 821 dòng của W01–W14. Cột F ghi minh chứng và nguồn đối chiếu. Các prompt W15 đã biên tập được ghi rõ là diễn giải. Ngày 27/12/2026, workbook tuần thêm 6 dòng của Nguyên (W14: 5, W15: 1), nâng tổng các workbook tuần lên **876 dòng**; 6 dòng này chưa có trong bản tổng hợp.

| Nguồn bổ sung | Thành viên | Số dòng mới |
|---|---|---:|
| [Nhật ký kho dự án cũ, mục 13](https://github.com/Nguyneee/ai-assessor-cefr/blob/33730df/docs/ai-usage-log.md) ngày 15/09 | Thắng | 1 |
| [Nhánh FE-Teacher, bản cf95c3e4](https://github.com/ThanhSangLouis/ai-assessor-cefr/commit/cf95c3e4), W10 | Nguyên | 16 |
| Excel W11 trong bản lưu Git cục bộ ae96ea03 | Thắng | 32 |
| Excel W12 trong bản lưu cde556af và 3ef15d87, bỏ dòng 35 của cde556af trùng yêu cầu SCRUM-174 | Thắng | 36 |
| Excel W13 trong bản lưu 1ff015ce | Thắng | 16 |
| Phiên Codex có ngày và mã phiên, W11–W14 | Thắng | 16 |

Mười bốn workbook tuần (W01–W14) đã được đối chiếu từng dòng với bản tổng hợp: mỗi dòng ở bản tổng hợp có đúng một dòng tương ứng ở workbook tuần có ngày của nó, và ngược lại. Tổng 14 workbook là **821 dòng** (Thắng 304, Nguyên 141, Sang 376) tại lần đối chiếu ngày 26/12; nay là 826 dòng sau khi thêm 5 dòng W14 của Nguyên. Cột Minh chứng ở bản tổng hợp có thêm ghi chú nguồn dạng `Nguồn: AI Prompt Log - W02 … / Thắng!6` để truy ngược về workbook tuần; ghi chú này không có trong workbook tuần.

Các thay đổi khi đối chiếu (SCRUM-230):

- Thêm vào workbook tuần các dòng còn thiếu: Thắng W01 (1), W11 (33), W12 (41), W13 (18); Nguyên W10 (16).
- Workbook W14 có 18 dòng của Thắng, lấy nguyên văn từ bản tổng hợp; 38 dòng của Sang thêm ngày 26/12.
- Tám bản ghi của Nguyên ngày 12/10 chuyển từ W04 về W05 theo đúng ngày ghi ở cột A. Sheet Nguyên W04 hiện trống, W05 có 82 dòng.
- Điền ngày và tên cho 92 dòng của Thắng ở bản tổng hợp từng bị mất ngày; đưa 14 dòng của W10 Thắng nằm ở hàng 1001–1014 về ngay sau dòng cuối để công thức đếm tính đủ.
- Chữ trong vùng dữ liệu của cả 14 workbook đặt màu đen, nền xen kẽ kem và trắng.
- Bảng Tool AI ở sheet `Tổng hợp` đếm theo từ khoá: tên công cụ chứa `Claude`, `Codex` hoặc `Antigravity` thì được tính. Một dòng ghi nhiều công cụ được tính ở từng công cụ, nên tổng ba công cụ có thể lớn hơn tổng prompt. Sheet `Tổng hợp` của W14 dùng cùng mẫu với W13.

Chưa có bản ghi ở: Thắng W09; Nguyên W01, W02 và W04. W14 của Thắng tính đến ngày 19/12. Chưa có bản ghi không đồng nghĩa với không dùng AI. Các nguồn Git cục bộ chỉ truy được trên máy lưu bản sao.

Các bảng và ghi chú lịch sử bên dưới mô tả bộ tệp tuần tại từng thời điểm. Số liệu hiện hành lấy từ bảng theo tuần bên dưới (cập nhật 27/12/2026).

## Hồ sơ cần có

AI Usage Log, prompt gốc, mục đích dùng AI, file sinh ra, phần người làm chủ/kiểm tra; log Antigravity theo module.

## Minh chứng hiện có

| Artifact | Vai trò | Tình trạng |
| --- | --- | --- |
| [AI Prompt Log theo tuần](#ai-prompt-log-theo-tuan) | 15 tệp, mỗi tệp có các trang Thắng, Nguyên, Sang và Tổng hợp | Tổng cộng 876 dòng. Chưa có bản ghi của Thắng ở W09 và của Nguyên ở W01, W02, W04. |
| [Kiểm tra task và tạo PR W4 của Nguyên](nguyen/pr-W4-20261012.md) | Ba yêu cầu thực tế ngày 12/10; phạm vi commit và ánh xạ workbook | W05 trong PR: 3 dòng Nguyên/Codex; không khép lịch sử W04 còn thiếu |
| [Chuyển log Nguyên sang W04](nguyen/chuyen-log-sang-W04-20261012.md) | Ánh xạ 7 dòng từ W05 sang W04 và yêu cầu chuyển file | Ngoại lệ nơi lưu theo chỉ dẫn Nguyên; giữ ngày thực tế 12/10/2026. Từ 19/12/2026 các dòng này nằm ở W05 theo đúng ngày |
| [Biên tập prompt của Nguyên](nguyen/prompt-log-bien-tap-20261012.md) | Đối chiếu nội dung gốc và phiên bản diễn đạt chuyên nghiệp của W05, hàng 6–12 | Biên tập theo yêu cầu ngày 12/10; bản gốc được giữ để kiểm tra |
| [Audit AI log W04 của Nguyên](nguyen/W04-audit.md) | Xác nhận thiếu lịch sử; phạm vi tìm nguồn và quy tắc phục hồi | HISTORICAL_EVIDENCE_MISSING; không backfill từ commit |
| [AI Usage Log](ai-usage-log.md) | Bốn bản ghi Codex lúc khởi tạo; prompt mới ghi trong Excel | Lịch sử |
| [AI Usage Log của Sang W1–W3](sang/README.md) ([CSV đầy đủ](sang/ai-usage-log-sang-W1-W3.csv)) | Bản xuất 55 dòng từ ba tab Sang trong Google Sheet, mỗi dòng có PR/commit; kèm 7 lỗi của AI đã phát hiện và sửa, quy trình kiểm soát đầu ra AI | Đủ W1–W3 (04/10/2026) |
| [Prompt Log các module](../../sdd/prompt-log.md) | Log prompt theo module/feature và người thực hiện | Đọc trạng thái từng scope |
| [W3 Prompt Log](../../sdd/features/w3-local-integration/prompts/prompt-log.md) | Prompt gốc/amendment/correction đã lưu trước giao ba Luna; Codex review | Actual delegation 02/10/2026, sheet Thắng |
| [W3 Review](../../sdd/features/w3-local-integration/reviews/review-01.md) | Findings từ actual diff, correction và independent checks | User verdict PENDING |
| [AGENTS.md](../../../AGENTS.md) và [skill SDD chung](../../../.agents/skills/sdd-antigravity-orchestrator/SKILL.md) | Quy tắc/skill nhóm dùng từ bàn giao W2 | Đã lưu trong repo; không thay log prompt hay chứng minh file rule W1 |

## AI Prompt Log theo tuần

Mỗi tuần từ **thứ Hai đến Chủ nhật**. W01 bắt đầu ngày 14/09/2026 theo lịch dự án.
Phân loại theo ngày ghi ở cột A; tên task có W2/W3 không làm thay đổi tuần của bản ghi.

| File | Khoảng ngày | Thắng | Nguyên | Sang | Tổng prompt |
| --- | --- | --- | --- | --- | --- |
| [W01](AI%20Prompt%20Log%20-%20W01%20-%202026-09-14_2026-09-20.xlsx) | 14–20/09/2026 | 1 | 0 | 14 | 15 |
| [W02](AI%20Prompt%20Log%20-%20W02%20-%202026-09-21_2026-09-27.xlsx) | 21–27/09/2026 | 4 | 0 | 17 | 21 |
| [W03](AI%20Prompt%20Log%20-%20W03%20-%202026-09-28_2026-10-04.xlsx) | 28/09–04/10/2026 | 21 | 9 | 24 | 54 |
| [W04](AI%20Prompt%20Log%20-%20W04%20-%202026-10-05_2026-10-11.xlsx) | 05–11/10/2026 | 20 | 0 | 17 | 37 |
| [W05](AI%20Prompt%20Log%20-%20W05%20-%202026-10-12_2026-10-18.xlsx) | 12–18/10/2026 | 28 | 82 | 28 | 138 |
| [W06](AI%20Prompt%20Log%20-%20W06%20-%202026-10-19_2026-10-25.xlsx) | 19–25/10/2026 | 8 | 17 | 20 | 45 |
| [W07](AI%20Prompt%20Log%20-%20W07%20-%202026-10-26_2026-11-01.xlsx) | 26/10–01/11/2026 | 14 | 3 | 21 | 38 |
| [W08](AI%20Prompt%20Log%20-%20W08%20-%202026-11-02_2026-11-08.xlsx) | 02–08/11/2026 | 35 | 7 | 23 | 65 |
| [W09](AI%20Prompt%20Log%20-%20W09%20-%202026-11-09_2026-11-15.xlsx) | 09–15/11/2026 | 0 | 1 | 22 | 23 |
| [W10](AI%20Prompt%20Log%20-%20W10%20-%202026-11-16_2026-11-22.xlsx) | 16–22/11/2026 | 57 | 16 | 23 | 96 |
| [W11](AI%20Prompt%20Log%20-%20W11%20-%202026-11-23_2026-11-29.xlsx) | 23–29/11/2026 | 33 | 1 | 21 | 55 |
| [W12](AI%20Prompt%20Log%20-%20W12%20-%202026-11-30_2026-12-06.xlsx) | 30/11–06/12/2026 | 41 | 3 | 56 | 100 |
| [W13](AI%20Prompt%20Log%20-%20W13%20-%202026-12-07_2026-12-13.xlsx) | 07–13/12/2026 | 24 | 2 | 52 | 78 |
| [W14](AI%20Prompt%20Log%20-%20W14%20-%202026-12-14_2026-12-20.xlsx) | 14–20/12/2026 (Thắng tính đến 19/12) | 18 | 5 | 38 | 61 |
| [W15](AI%20Prompt%20Log%20-%20W15%20-%202026-12-21_2026-12-27.xlsx) | 21–27/12/2026 (Thắng, Sang tính đến 26/12) | 21 | 1 | 28 | 50 |
| **Tổng** | | **325** | **147** | **404** | **876** |

**Cập nhật 26/12/2026 — nhật ký của Sang W15, 21–26/12.** Workbook W15 mới, cùng mẫu với W14. Sheet `Sang` có 28 dòng (hàng 6–33) gom theo đầu việc từ 126 lượt gõ của ba phiên Claude Code (`b4b5c989`, `30793f03`, `cabcd85a`), model `claude-opus-5-5` ngày 21/12 và `claude-opus-5-6` từ 22/12. Cột E là prompt viết lại cho rõ, bám yêu cầu gốc; bản nguyên văn giữ trong bản ghi phiên trên máy của Sang, không đưa lên đây vì có địa chỉ máy chủ, khoá và thông tin cá nhân. Minh chứng chính: [PR #271](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/271), [#274](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/274), [#277](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/277), [#278](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/278), [#279](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/279) và hai đợt phát hành [#273](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/273), [#275](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/275). Việc vận hành máy chủ và báo cáo làm ngoài repo được ghi đúng như vậy ở cột F. Chưa ghi vào workbook, vì không có commit hay PR làm minh chứng: các lượt chỉnh dữ liệu trên production (23:25–23:28 ngày 21/12; 16:58–17:00 ngày 26/12), chia sẻ quyền vào máy chủ (22:34–22:37 ngày 23/12), dọn máy cục bộ và ghi chú học riêng.

**Cập nhật 26/12/2026 — lược bớt nhật ký của Sang.** Theo yêu cầu của Sang, bỏ 5 lượt gõ khỏi bản nguyên văn (W07: 1, W09: 1, W12: 1, W13: 2) và sửa bốn dòng gộp tương ứng ở W09, W12, W13, trong đó một dòng W13 bỏ hẳn. Vì vậy nhật ký của bốn tuần này không còn đủ mọi lượt; số dòng, số lượt và số hàng nêu ở các ghi chú cũ bên dưới là số trước khi lược.

**Cập nhật 26/12/2026 — nhật ký của Sang W14, 14–20/12.** Sheet `Sang` của W14 có 38 dòng (hàng 6–43) gom theo đầu việc từ 262 lượt gõ của hai phiên Claude Code (`b4b5c989`, `30793f03`), model `claude-opus-5-5`; 18 dòng của Thắng giữ nguyên. Bản tổng hợp W01–W14 thêm đúng 38 dòng này ở hàng 344–381. Cột E là prompt viết lại cho rõ, bám yêu cầu gốc; bản nguyên văn giữ trên máy của Sang. Minh chứng chính: [PR #248](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/248), [#253](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/253), [#255](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/255), [#257](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/257), [#268](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/268), [#269](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/269) và ba đợt phát hành [#256](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/256), [#258](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/258), [#267](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/267). Báo cáo cuối kỳ, slide, phiếu khảo sát và phần học được làm ngoài repo, cột F ghi đúng như vậy. Chưa ghi vào workbook: ba lượt 18:21–18:31 ngày 20/12 về dựng dữ liệu theo bảng khảo sát (script chỉ chạy thử trên MongoDB tạm ở máy cục bộ và không commit; AI không hướng dẫn chạy trên production); hướng dẫn liệt kê tài khoản quản trị (22:16–22:19 ngày 18/12); một lượt nhắc ghi nhật ký (11:47 ngày 19/12); hỏi tiến độ, cách dùng công cụ, tài khoản Claude và việc cá nhân không thuộc dự án.

**Rà ngày 19/12/2026 (SCRUM-230):** đếm lại từng dòng của 14 workbook và đối chiếu với bản tổng hợp, không còn dòng lệch. Các ô 0 cần đối chiếu phiên gốc hoặc xác nhận tuần không dùng AI. W14 đang diễn ra; Nguyên và Sang chưa có bản ghi tuần này.

**Cập nhật 12/12/2026 — nhật ký của Sang W13, 07–12/12.** Thêm 50 dòng (hàng 9–58 của sheet `Sang`) gom theo đầu việc từ 236 lượt gõ thật của phiên `b4b5c989` từ 07:24 ngày 07/12 đến 21:36 ngày 12/12/2026; sheet `Sang` của W13 giờ có 53 dòng. Model: `claude-fable-5-2` đến 11:36 ngày 11/12, `claude-opus-5-5` từ 22:51 ngày 11/12; cột D ghi đúng model của từng dòng. Prompt ở cột E của cả 53 dòng được viết lại cho rõ và chuyên nghiệp, bám đúng yêu cầu gốc; nguyên văn từng lượt ở [`sang/ai-usage-log-sang-W13.csv`](sang/ai-usage-log-sang-W13.csv). Minh chứng chính: [PR #208](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/208) (D120), [#211](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/211) (D121), [#212](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/212), [#213](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/213), [#214](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/214), [#217](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/217) (D125–D127), [#218](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/218) (D128), [#219](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/219) (D129), [#221](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/221), [#225](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/225) (D124), [#230](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/230), các đợt phát hành [#209](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/209) và [#215](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/215); bốn PR đang chờ duyệt: [#232](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/232), [#233](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/233), [#234](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/234), [#235](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/235). Các dòng ghi đúng khi không có minh chứng trong repo: hỏi đáp không sửa tệp; tài liệu Mục tiêu, Phạm vi và bản cam kết lưu nội bộ ngoài repo vì có số đo trên Speak & Improve; thử nghiệm hiệu chuẩn D122 và tinh chỉnh lại mô hình không commit; commit SCRUM-184 chỉ ở máy cục bộ. Trong bản nguyên văn, chữ dán vào được thay bằng `[dán chữ, N ký tự]`, đoạn trích dài từ tài liệu nội bộ thay bằng `[trích tài liệu, N ký tự]`; chuỗi kết nối có mật khẩu, địa chỉ IP, tên tệp khoá SSH và email bị che. Tuần 14 (14–20/12/2026) chưa bắt đầu nên chưa có workbook.

**Cập nhật 07/12/2026 — nhật ký của Sang W13, ngày 07/12.** Workbook W13 mới (07–13/12/2026), cùng cấu trúc với W12. Sheet `Sang` có 3 dòng (hàng 6–8) gom từ 12 lượt gõ thật của phiên `b4b5c989` từ 00:04 đến 00:47 ngày 07/12/2026, model `claude-fable-5-2`: hỏi lại khoảng 90 % của điểm, tìm phương án thay quy tắc chuyển giảng viên theo khoảng tin cậy, rồi làm quyết định D119. Cả ba dòng thuộc SCRUM-185, minh chứng là [PR #204](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/204) (đã merge vào `dev`, commit `bbe798d`) kèm đường dẫn tệp; dòng thứ ba ghi thêm đợt phát hành SCRUM-186: [PR #205](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/205) (commit `d0426b7` trên `production`) và PR đồng bộ [#206](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/206). Nguyên văn từng lượt ở [`sang/ai-usage-log-sang-W13.csv`](sang/ai-usage-log-sang-W13.csv). Chưa ghi: các lượt 19:30–23:48 ngày 06/12 (W12) về SCRUM-184 và sổ tay học bài, vì chưa có commit hay PR làm minh chứng.

**Cập nhật 06/12/2026 — nhật ký của Sang W12, ngày 06/12.** Thêm 24 dòng (hàng 38–61 của sheet `Sang`) gom từ 43 lượt gõ thật của phiên `b4b5c989` từ 08:44 đến 18:48 ngày 06/12/2026, model `claude-fable-5-2`; sheet `Sang` của W12 giờ có 56 dòng từ 131 lượt. Hai dòng có PR đã merge: kiểm ảnh hưởng trước đợt phát hành ([PR #192](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/192), [PR #196](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/196)) và đồng bộ `production` về `dev` ([PR #197](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/197)). Mười chín dòng thuộc SCRUM-182, minh chứng là [PR #198](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/198) (đã merge vào `dev`, commit `1118c24`) kèm đường dẫn tệp; tám dòng đầu nằm trong commit `8d82627`, mười dòng sau (ô Email dạng tag, bỏ trang `/teach/insights`, rà trang quản trị và trang giảng viên, xếp lại trang `/account`, xem thống kê từng lớp, bỏ câu ghi chú ở thẻ Đổi mật khẩu, duyệt bài từng lớp, bỏ hai API cộng gộp mọi lớp, dò sơ đồ lớp, bỏ hai API xem và sửa một lượt luyện kèm sửa tài liệu) nằm trong commit SCRUM-182 thứ hai của cùng PR; một dòng ghi việc rà trước khi đưa lên `dev`: gộp `origin/dev` vào nhánh task (merge commit `e714fcf`), chạy lại kiểm thử, commit, push, cập nhật PR và Jira. Một dòng ghi đợt phát hành thứ hai trong ngày (SCRUM-183): merge #198, #200 và #190 vào `dev`, [PR #201](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/201) lên `production` (commit `45fc045`), `Deploy EC2` lần chạy 47645572751 thành công, [PR #202](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/202) đồng bộ `production` về `dev`. Một dòng ghi việc cập nhật nhật ký và tài liệu ôn tập cá nhân (tệp ngoài repo, không có minh chứng trong repo). Một dòng ghi việc soạn bản nháp báo cáo cuối kỳ và cập nhật các tệp nộp projects-fit: tệp lưu nội bộ ngoài repo vì có số đo trên Speak & Improve, trong repo chỉ có một dòng sửa ở `docs/srs/SRS.md`. Lượt 00:22 là tin nhắn 23:55 ngày 05/12 được gửi lại, đã ghi ở hàng 37 nên không tính lần hai. Bản nguyên văn thay chữ dán từ giao diện bằng `[dán chữ trên giao diện, N ký tự]`. Bảng trên đếm lại từ workbook W12: Nguyên 2 dòng, Sang 56 dòng.

**Cập nhật 06/12/2026 — nhật ký của Sang W12, tối 05/12.** Thêm 9 dòng (hàng 29–37 của sheet `Sang`) gom từ 41 lượt gõ thật của phiên `b4b5c989` từ 17:59 đến 23:55 ngày 05/12/2026; sheet `Sang` của W12 giờ có 32 dòng từ 88 lượt. Từ 21:37 phiên chạy model `claude-fable-5-2`, trước đó là `claude-opus-5-5`; cột D ghi đúng model của từng dòng. Bảy dòng thuộc [PR #192](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/192) (SCRUM-172, bốn việc con SCRUM-177…180: AI viết lại chạy tiếp bằng khoá trả phí, các trang giảng viên, trang Tài khoản một trang, trang quản trị); một dòng là lượt merge PR #187 và phát hành [PR #188](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/188); một dòng là câu hỏi về phạm vi B2–C2, trả lời trong phiên và không sửa tệp. Trong bản nguyên văn, chữ chép từ giao diện rồi dán vào được thay bằng `[dán chữ trên giao diện, N ký tự]`, email được thay bằng `[email]`; lượt bị xếp hàng hai lần chỉ tính một. Bảng trên đếm lại từ workbook W12: Nguyên 2 dòng, Sang 32 dòng.

**Cập nhật 05/12/2026 — nhật ký của Sang W12.** 23 dòng gom từ 47 lượt gõ thật của phiên Claude Code `b4b5c989` (30/11–05/12/2026), cùng cách ghi với W06–W11: cột D là đầu việc, model, khung giờ và số lượt gộp; cột E là prompt viết lại cho rõ; cột F là PR hoặc tệp. Minh chứng chính: [PR #180](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/180) (SCRUM-163) và [PR #181](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/181) (SCRUM-164, D115); chiều 05/12 thêm [PR #183](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/183) (SCRUM-165, đường dẫn theo tài nguyên), [PR #184](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/184) (SCRUM-169, dọn repo), [PR #186](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/186) (SCRUM-170, gộp tài liệu) và PR #187 (SCRUM-164, nhật ký này). Hai việc chưa mở PR được ghi đúng như vậy, mỗi việc trên nhánh có mã Jira đã đẩy lên GitHub: SDD mục 4.4 (SCRUM-167, `docs/sang/SCRUM-167-sdd-4-4-features`, commit `dabf0c9`) và bộ kiểm convention (SCRUM-168, `ci/sang/SCRUM-168-convention-checks`, commit `efc9e49`). Bản nguyên văn từng lượt: [`sang/ai-usage-log-sang-W12.csv`](sang/ai-usage-log-sang-W12.csv); link Google Docs của rubric được thay bằng nhãn.

**Cập nhật 28/11/2026 — nhật ký của Sang W06, W08–W11.** Bảng trên đếm lại từ chính các workbook bằng đúng quy tắc của sheet `Tổng hợp` (dòng có ngày ở cột A). Nguồn là **bản ghi phiên gốc của Claude Code** trên máy của Sang (328 lượt gõ), không viết lại theo trí nhớ. Để người đọc dễ theo dõi, workbook ghi theo **đầu việc**: các lượt liên tiếp cùng một việc (hỏi, yêu cầu sửa, “merge khi CI xanh”, “check deploy”) được gộp thành một dòng (109 dòng, khoảng 20 dòng mỗi tuần), và prompt được **viết lại cho rõ, bám đúng yêu cầu gốc**:
- cột D: đầu việc, model (`claude-opus-5-5`), khung giờ (UTC+7) và số lượt gốc đã gộp;
- cột E: prompt đã chuẩn hoá;
- cột F: PR hoặc tệp được sửa trong các lượt đó, kèm mã phiên và khung giờ để đối chiếu với bản nguyên văn.

Bản chuẩn hoá ở [`sang/ai-usage-log-sang-W06-W11-chuan-hoa.csv`](sang/ai-usage-log-sang-W06-W11-chuan-hoa.csv). Bản nguyên văn từng lượt, gồm cả 147 lượt W07 (workbook W07 giữ 21 dòng đã gom theo đầu việc), ở [`sang/ai-usage-log-sang-W06-W11.csv`](sang/ai-usage-log-sang-W06-W11.csv): nội dung người khác viết mà Sang dán vào được thay bằng `[nội dung dán, N ký tự]`; email và mã tài khoản AWS bị che.

Google Sheet chung: tab `Sang(Week6)` đang chứa bản sao dữ liệu W3 (28/09–04/10), không phải W6. Thắng và Nguyên chưa có dòng nào cho W09 và W11.

W07 ghi ba lượt Codex của Nguyên cho SCRUM-103: chuyển giao M15/E2E, mở rộng middleware M16 theo yêu cầu chủ dự án, và chuẩn bị [PR #68 vào main](https://github.com/thanglb2005/ai-assessor-cefr/pull/68). Bộ E2E đạt 79/79 trên MongoDB 7.0.45; xem [checkpoint SCRUM-103](../../sdd/modules/m15-product-web/reviews/implementation-transfer-scrum-103-2026-10-28.md) và [minh chứng M16](../../sdd/modules/m16-monolith-runtime/evidence/scrum-103-middleware-integration.md).

W07, sheet Sang, hàng 6–15: mười lượt Claude ngày 28–29/10/2026, gom theo đầu việc, mỗi dòng có PR hoặc tệp làm minh chứng. Gồm: rà kế hoạch W7 và làm main xanh ([#71](https://github.com/thanglb2005/ai-assessor-cefr/pull/71), [#73](https://github.com/thanglb2005/ai-assessor-cefr/pull/73)); D058, D059; sơ đồ lớp thực thể và D060 ([#77](https://github.com/thanglb2005/ai-assessor-cefr/pull/77)); đưa phần làm lại sau W7 vào main ([#78](https://github.com/thanglb2005/ai-assessor-cefr/pull/78)). Hai yêu cầu dọn máy cá nhân (gỡ bản sao repo gốc) không ghi vì không phải việc của đồ án và không có minh chứng trong repo.

W07, sheet Sang, hàng 16–26: mười một lượt Claude ngày 29–30/10/2026, sau khi repo nộp bài chuyển sang `ThanhSangLouis/ai-assessor-cefr`. Gồm: khôi phục main ([#80](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/80)); D061 và sửa demo.sh ([#81](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/81)); hướng dẫn chạy cho AI agent ([#83](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/83)); D062 ([#84](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/84)); deploy EC2 ([#82](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/82), [#86](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/86)); D063 ([#85](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/85)); D064 ([#87](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/87)); sửa lỗi teammate không chạy được ([#89](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/89)); rà phân quyền admin ([#90](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/90)); D065 đăng ký và quên mật khẩu ([#91](https://github.com/ThanhSangLouis/ai-assessor-cefr/pull/91)); báo cáo tuần. Các thao tác trên máy chủ không có tệp trong repo (tắt 10 tài khoản thừa, đặt lại mật khẩu QT-01) và dọn máy cá nhân không ghi thành dòng riêng.

Khi đồng bộ nhánh SCRUM-73 với main và các workbook SCRUM-74–76 ngày 16/10/2026, các dòng được ghép theo nội dung đầy đủ để tránh trùng: sáu bản ghi SCRUM-71/72 của Sang đã có ở cả hai workbook nên chỉ giữ một bản; thêm 22 bản ghi Sang, một bản ghi tích hợp từ main (Nguyên, hàng 72), lượt tiếp tục sau xác nhận của chủ dự án (Nguyên, hàng 73) và năm bản ghi riêng của các nhánh SCRUM-74–76 (Nguyên, hàng 74–78). Tại thời điểm đồng bộ, W05 có 28 bản ghi Thắng, 73 Nguyên, 28 Sang, tổng 129; không phục hồi hoặc suy đoán bản ghi lịch sử ngoài các workbook nguồn.

Ngày 16/10/2026, lượt hoàn thiện SCRUM-74–76 và chạy browser E2E của Codex được ghi ở W05, sheet Nguyên, hàng 79. W05 hiện có 28 bản ghi Thắng, 74 Nguyên, 28 Sang, tổng 130; xem [AI usage record M15](nguyen/m15-w5-20261016.md) và [browser evidence](../../sdd/modules/m15-product-web/evidence/scrum-74-76/integration-report.md).

W05 của Nguyên đã được [phục hồi sau pull](nguyen/w05-nguyen-log-recovery-20261015.md): 34 dòng từ bản trước pull được giữ lại. [Record M15](nguyen/m15-w5-20261015.md) nối các dòng 33–67 với SDD, gồm bốn lần rà read-only riêng cho SCRUM-73–76, review/rework Phase 07 A2R1/A2R2, scope approval, Phase 05 precheck, bốn brief subagent và quyết định tiếp tục/dừng correction A2R2. Một số tệp minh chứng lịch sử trong cột F vẫn thiếu; số dòng trong workbook không đồng nghĩa evidence đã được xác minh.

Số lượng tại thời điểm tách ngày 08/10/2026: giữ đủ **46 bản ghi gốc**, thêm một
bản ghi cho yêu cầu tách file, tổng cộng **47**. Sheet `Tổng hợp` có công thức và
giá trị hiển thị đã kiểm tra cho từng tuần; số liệu tiếp tục cập nhật khi có log mới.
Sau đó chuẩn bị W05 và W06 trống theo yêu cầu; log cho lượt chuẩn bị được ghi tại
W04, sheet Thắng, hàng 19 với ngày 08/10/2026. Tổng ở thời điểm chuẩn bị là **48 bản ghi**;
hai file tuần 5–6 có đủ sheet, định dạng và công thức, chưa có bản ghi. Lượt rà soát
thư mục ngày 08/10/2026 được ghi tại W04, hàng 20; tổng sau lượt rà soát là **49 bản ghi**.
Lượt xóa tham chiếu cũ và cache pip theo yêu cầu được ghi tại W04, sheet Thắng, hàng 21; tổng sau lượt dọn là **50 bản ghi**. Minh chứng: [dọn thư mục](../archive/cleanup-2026-10-08.md).

Workbook nguồn bắt đầu có log từ 25/09/2026 nên tại thời điểm tách W01 và sheet Sang được giữ trống. Ngày 08/10/2026, theo yêu cầu của Thắng, đã nhập đủ **55 bản ghi** từ [CSV của Sang](sang/ai-usage-log-sang-W1-W3.csv): W01 14, W02 17, W03 24. Phân tuần theo ngày gốc, thứ Hai–Chủ nhật. CSV giữ nguyên; prompt và minh chứng được bảo toàn. Cột F kèm phiên bản/model, nội dung AI tạo và phần Sang sửa/hoàn thiện để giữ đủ thông tin trong mẫu sáu cột. Dòng 28/09 đã được CSV khử trùng, không nhập hai lần.

Bản tổng hợp trước khi tách được sao lưu ngoài Git tại
`../ai-assessor-cefr-runtime/backups/AI Prompt Log-before-week-split-2026-10-08.xlsx`.
Manifest kiểm tra và ánh xạ hàng cũ → file/hàng mới ở
`../ai-assessor-cefr-runtime/evidence/weekly-prompt-logs-2026-10-08.json`.
Từ nay ghi tiếp vào file của tuần tương ứng.

Ngày 11/10/2026 Sang ghi **17 bản ghi** W04 vào sheet Sang, theo cùng mẫu sáu cột (cột F kèm phiên bản/model, nội dung AI tạo và phần Sang sửa/hoàn thiện). Mỗi dòng có minh chứng là PR: repo cá nhân `ThanhSangLouis/ai-assessor-cefr` PR #5–#17 (private, cần cấp quyền đọc cho GVHD) và PR #32 của repo này. Prompt được viết lại cho rõ nhưng bám đúng yêu cầu gốc trong phiên làm việc; không có số liệu suy ra từ S&I.

## Quy ước ghi AI Prompt Log

Mỗi prompt ghi một dòng trong sheet của người thực hiện: Thắng, Sang hoặc Nguyên, trong file của tuần tương ứng. Điền ngày (cột A), tên người tạo (B), công cụ AI (C), công việc (D), prompt (E) và link minh chứng (F). Sheet `Tổng hợp` đếm các dòng có ngày trong phạm vi hàng 6–306 của từng sheet trong cùng file; thống kê công cụ cộng cả ba sheet, tính theo từ khoá trong cột C (Claude, Codex, Antigravity). Không ghi dòng dưới hàng 306 vì công thức không đếm. Chữ dùng màu đen, nền xen kẽ kem và trắng.

Ba dòng mẫu `abc` đã được xóa nội dung ngày 25/09/2026 để không bị tính như prompt thật. Các bản ghi khởi tạo ngày 25/09 được giữ; lượt W3 02/10 ghi thêm user instruction, prompt gốc, amendments/corrections và xác nhận quyền audio vào sheet Thắng, với full text và file evidence. Tool column dùng `Codex` để summary formulas hiện có đếm đúng; executor `gpt-6-luna` và vai trò Codex review ghi trong activity/prompt. Không ghi giờ công hay hoạt động của Sang/Nguyên thay họ. Chỉ dùng số liệu sau khi mỗi dòng có prompt/evidence thật; templates chưa có ngày không được tính như prompt thực.

Ngày 02/10/2026, Thắng xác nhận tám prompt Codex W2 `W2-P01–W2-P08` đã được sử dụng thực tế ngày **28/09/2026**. Các bản ghi đã bỏ nhãn `MẪU`/`CHƯA GỬI`, dùng tool `Codex` và điền ngày 28/09/2026; giữ nguyên nội dung prompt. Sau khi tách, chúng nằm ở sheet Thắng của W03, hàng 6–13; yêu cầu đính chính ngày 02/10/2026 ở hàng 26. Quy ước thứ Hai–Chủ nhật đặt ngày 28/09 vào W03 dù tên task là W2.

## Còn thiếu / cần xác minh

Lượt W3 dùng Luna, không giả mạo prompt Antigravity. Link Jira cho local W3 Task IDs và tệp AI rules có nguồn gốc W1 chưa có để xác minh. Bộ rule/skill trong repo là bản dùng chung cho W2; authority override W3 ghi rõ tại Requirement, không thay log hay user acceptance.

Khi có evidence mới, thêm dòng gồm: Evidence ID, nguồn/path hoặc URL, ngày, owner, Prompt/Task/AC nếu áp dụng, revision/checksum và trạng thái xác minh. Chỉ ghi số liệu và trạng thái PASS khi có phép đo cùng evidence tương ứng.

Lượt khởi chạy repo Sang trên localhost:8002 ngày 08/10/2026 được ghi tại W04, sheet Thắng, hàng 22; tổng sau lượt khởi chạy là **51 bản ghi**. Evidence local ở `../ai-assessor-cefr-runtime/sang/verification.json` và `asr-smoke.json`.

Sau khi nhập CSV Sang, tổng sau lượt nhập là **107 bản ghi** (55 dòng Sang và một log cho lượt nhập tại W04, sheet Thắng, hàng 23). Công thức và giá trị hiển thị của `Tổng hợp` đã được đối chiếu. W05–W06 tiếp tục trống. Bản sao lưu workbook trước khi nhập tại `../ai-assessor-cefr-runtime/backups/before-sang-csv-import-2026-10-08/`; manifest ánh xạ từng dòng CSV → file/hàng Excel tại `../ai-assessor-cefr-runtime/evidence/sang-csv-import-2026-10-08.json`.

Lượt chuẩn bị commit/push ngày 08/10/2026 ghi tại W04, sheet Thắng, hàng 24; tổng sau lượt chuẩn bị **108 bản ghi**. Người dùng đã duyệt tên commit và cho phép commit/push sau lượt chuẩn bị.

Lượt thực hiện commit/push theo xác nhận của Thắng ghi tại W04, sheet Thắng, hàng 25; tổng tại thời điểm đó **109 bản ghi**. Kết quả thực thi và commit remote lưu trong evidence local `pre-push-2026-10-08.json`.

Ngày 12/10/2026, ghi **5 bản ghi thực tế** tại W05, sheet Nguyên, hàng 6–10: đọc plan W4; yêu cầu hoàn thiện task; xác nhận chưa có khảo sát/lịch sử AI W04; chỉ dẫn giả định ba vị trí giám khảo; cho phép fix binary read M08 và nhận thông báo Thắng. Minh chứng dẫn tới [báo cáo cá nhân W4](../../reports/week-04/bao-cao-tuan-04-nguyen.md) và [audit W04](nguyen/W04-audit.md). Công thức Tổng hợp đã tính lại: tổng 5, Nguyên 5, Codex 5; kiểm tra render và không có lỗi công thức. Các sheet/formula/định dạng khác được bảo toàn. Hoạt động ngày 12/10 thuộc W05 dù task là W4. Số 0 trong sheet Nguyên W04 là số bản ghi có nguồn, không chứng minh Nguyên không dùng AI trong tuần đó.

Tiếp theo trong ngày 12/10, Nguyên yêu cầu sửa lời văn prompt theo phong cách chuyên nghiệp. Đã biên tập năm dòng W05 hiện có và ghi thêm hai yêu cầu chỉnh log tại hàng 11–12; **tổng W05 tại thời điểm đó là 7**. Cột E được ghi rõ là lời văn đã biên tập, giữ nguyên ý nghĩa, ngày dùng AI và tool; [hồ sơ đối chiếu](nguyen/prompt-log-bien-tap-20261012.md) giữ nội dung gốc. Cột F dẫn tới minh chứng cụ thể; chiều cao các hàng được điều chỉnh để đọc đủ nội dung. Tổng hợp đếm 7 cho Nguyên/Codex và toàn workbook, các công thức và sheet khác giữ nguyên. Không dùng phiên bản biên tập làm bằng chứng prompt đã được gửi nguyên văn trong quá khứ.

Sau đó Nguyên yêu cầu **chuyển nội dung vào file W04**. Bảy dòng được chuyển sang W04, hàng 6–12; yêu cầu chuyển được ghi ở hàng 13. Tại thời điểm chuyển, W04 có 8 dòng Nguyên, tổng workbook 45; W05 còn 0 dòng. Đây là ngoại lệ nơi lưu theo chỉ dẫn mới nhất của Nguyên. Ngày dùng AI vẫn **12/10/2026**, thuộc W05 theo lịch; phụ đề và minh chứng W04 ghi rõ phần bổ sung sau tuần. Bảng trên đếm nội dung đang lưu trong từng file. Khoảng lịch sử 05–11/10 của Nguyên vẫn thiếu nguồn, không được coi là đã khôi phục từ các dòng ngày 12/10. **Cập nhật 19/12/2026 (SCRUM-230):** tám dòng này đã chuyển lại từ W04 về W05 để khớp ngày ghi ở cột A và bản tổng hợp; sheet Nguyên của W04 hiện trống.

Lượt kiểm tra task/tạo PR ngày 12/10 của Nguyên ghi **3 bản ghi mới** tại W05. [Record PR](nguyen/pr-W4-20261012.md) và [checks](nguyen/pr-W4-20261012-checks.json) giữ prompt gốc, ánh xạ hàng và phạm vi bảo toàn workbook. Bản local đầy đủ có 10 dòng (ba dòng mới ở hàng 13–15); bản đưa vào PR của Nguyên có ba dòng mới ở hàng 6–8, giữ bảy bản ghi ngoài phạm vi trong workspace. Ngày dùng AI thực tế vẫn 12/10, các công thức Tổng hợp và sheet của người khác được bảo toàn.


Ngày 15/10/2026, lượt Codex chuẩn bị Phase 05 Amendment v0.3 của A2R3 được ghi ở W05, sheet Nguyên, hàng 68. Sau đó chủ dự án duyệt amendment; verdict được ghi ở hàng 69 và [Phase 05 review](../../sdd/modules/m15-product-web/reviews/phase-05-001a-final-correction-2026-10-15.md). Hàng 69 không tuyên bố Phase 07/08 đã đạt hoặc task đã xong. Nhật ký chi tiết tại [AI usage record của Nguyên](nguyen/m15-w5-20261015.md).

Ngày 16/10/2026, công việc W5-N01 được ghi ở W05, sheet Nguyên, hàng 70. Nhật ký chi tiết và scope/approval/NOT_RUN state được lưu tại [AI usage record của Nguyên](nguyen/m15-w5-20261016.md). Sau khi giữ các dòng hiện có và thêm bản ghi này, workbook có 65 dòng Nguyên và tổng 93 prompt.
